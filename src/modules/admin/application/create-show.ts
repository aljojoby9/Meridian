import type { ShowFormat } from "@/modules/catalog/domain/show-format";
import type { Clock } from "@/shared/kernel/ports";
import { formatShowtime, zonedLocalToUtc } from "@/shared/lib/time";
import { findClash, requestProblem, seatPrice, showEnd, type NewShowRequest } from "../domain/scheduling";
import type { ShowScheduler } from "./ports";

/** Longest runtime we look back over when checking for clashes. */
const LOOKBACK_MS = 24 * 3600_000;

export type CreateShowResult = { ok: true; showId: string; startsAt: Date } | { ok: false; error: string };

/**
 * Schedule a show and price its seat inventory from the hall's active seats.
 * The start time is read in the hall's cinema timezone. Nothing is written
 * unless the show is valid, in the future, and fits around the hall's other
 * shows (with cleaning time).
 */
export class CreateShow {
  constructor(
    private readonly scheduler: ShowScheduler,
    private readonly clock: Clock,
  ) {}

  async execute(request: NewShowRequest & { format: ShowFormat }): Promise<CreateShowResult> {
    const problem = requestProblem(request);
    if (problem) return { ok: false, error: problem };

    const hall = await this.scheduler.findHall(request.hallId);
    if (!hall) return { ok: false, error: "That hall no longer exists." };

    const startsAt = zonedLocalToUtc(request.startsAtLocal, hall.timeZone);
    if (!startsAt) return { ok: false, error: "Enter a valid start time." };
    if (startsAt <= this.clock.now()) return { ok: false, error: "Choose a start time in the future." };

    const movie = await this.scheduler.findMovie(request.movieId);
    if (!movie) return { ok: false, error: "That movie no longer exists." };

    const seats = await this.scheduler.activeSeats(request.hallId);
    if (!seats.length) return { ok: false, error: "This hall has no bookable seats." };

    const nearby = await this.scheduler.showsInHall(request.hallId, new Date(startsAt.getTime() - LOOKBACK_MS), showEnd(startsAt, movie.durationMin));
    const clash = findClash({ startsAt, durationMin: movie.durationMin }, nearby);
    if (clash) {
      const from = formatShowtime(clash.startsAt, hall.timeZone);
      const until = formatShowtime(showEnd(clash.startsAt, clash.durationMin), hall.timeZone, "time");
      return { ok: false, error: `${hall.name} is busy: ${clash.movieTitle} runs ${from} until ${until}, including cleaning.` };
    }

    const { id } = await this.scheduler.createShow(
      { movieId: request.movieId, hallId: request.hallId, startsAt, format: request.format, basePrice: request.basePrice },
      seats.map((seat) => ({ seatId: seat.id, price: seatPrice(request.basePrice, seat.priceModifier) })),
    );
    return { ok: true, showId: id, startsAt };
  }
}

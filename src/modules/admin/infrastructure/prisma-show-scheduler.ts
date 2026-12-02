import { ShowSeatStatus, type PrismaClient } from "@prisma/client";
import type { ShowFormat } from "@/modules/catalog/domain/show-format";
import type { ScheduledShow } from "../domain/scheduling";
import type { ShowScheduler } from "../application/ports";

export class PrismaShowScheduler implements ShowScheduler {
  constructor(private readonly db: PrismaClient) {}

  async findHall(hallId: string): Promise<{ name: string; timeZone: string } | null> {
    const hall = await this.db.hall.findUnique({ where: { id: hallId }, include: { cinema: { select: { timezone: true } } } });
    return hall ? { name: hall.name, timeZone: hall.cinema.timezone } : null;
  }

  findMovie(movieId: string): Promise<{ durationMin: number } | null> {
    return this.db.movie.findUnique({ where: { id: movieId }, select: { durationMin: true } });
  }

  async showsInHall(hallId: string, from: Date, to: Date): Promise<ScheduledShow[]> {
    const shows = await this.db.show.findMany({
      where: { hallId, startsAt: { gte: from, lt: to } },
      include: { movie: { select: { title: true, durationMin: true } } },
      orderBy: { startsAt: "asc" },
    });
    return shows.map((s) => ({ startsAt: s.startsAt, durationMin: s.movie.durationMin, movieTitle: s.movie.title }));
  }

  activeSeats(hallId: string): Promise<Array<{ id: string; priceModifier: number }>> {
    return this.db.seat.findMany({ where: { hallId, isActive: true }, select: { id: true, priceModifier: true } });
  }

  async createShow(
    show: { movieId: string; hallId: string; startsAt: Date; format: ShowFormat; basePrice: number },
    inventory: Array<{ seatId: string; price: number }>,
  ): Promise<{ id: string }> {
    const { movieId, hallId, startsAt, format, basePrice } = show;
    return this.db.$transaction(async (tx) => {
      const created = await tx.show.create({ data: { movieId, hallId, startsAt, format, basePrice } });
      await tx.showSeat.createMany({
        data: inventory.map((line) => ({ showId: created.id, seatId: line.seatId, status: ShowSeatStatus.AVAILABLE, price: line.price })),
      });
      return { id: created.id };
    });
  }
}

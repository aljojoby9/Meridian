/** Rules for scheduling shows and reporting on them. */

/** A seat's price for a show: the show's base price plus the seat's modifier (cents). */
export function seatPrice(basePrice: number, priceModifier: number): number {
  return basePrice + priceModifier;
}

/** Minutes kept free after each show to empty and clean the hall. */
export const CLEANING_BUFFER_MINUTES = 15;

/** Highest base price an operator can enter, in cents, to catch typos like 18000 for $18. */
export const MAX_BASE_PRICE = 100_000;

export interface NewShowRequest {
  movieId: string;
  hallId: string;
  /** Wall-clock start in the hall's timezone, as typed into a datetime-local input. */
  startsAtLocal: string;
  /** Cents. */
  basePrice: number;
}

/** The first thing missing or wrong in the form itself, before any lookups. */
export function requestProblem(request: NewShowRequest): string | null {
  if (!request.movieId) return "Choose a movie.";
  if (!request.hallId) return "Choose a hall.";
  if (!request.startsAtLocal) return "Enter a start time.";
  if (!Number.isFinite(request.basePrice) || request.basePrice <= 0) return "Enter a base price above zero.";
  if (request.basePrice > MAX_BASE_PRICE) return "That base price looks too high. Enter it in dollars, for example 18.50.";
  return null;
}

/** When the hall is free again: the movie's runtime plus the cleaning buffer. */
export function showEnd(startsAt: Date, durationMin: number): Date {
  return new Date(startsAt.getTime() + (durationMin + CLEANING_BUFFER_MINUTES) * 60_000);
}

export interface ScheduledShow {
  startsAt: Date;
  durationMin: number;
  movieTitle: string;
}

/** The first existing show in the same hall whose run (with cleaning) overlaps the new one, or `null`. */
export function findClash(candidate: { startsAt: Date; durationMin: number }, existing: ScheduledShow[]): ScheduledShow | null {
  const start = candidate.startsAt.getTime();
  const end = showEnd(candidate.startsAt, candidate.durationMin).getTime();
  return (
    existing.find((show) => {
      const otherStart = show.startsAt.getTime();
      const otherEnd = showEnd(show.startsAt, show.durationMin).getTime();
      return start < otherEnd && otherStart < end;
    }) ?? null
  );
}

/** Share of seats booked, as a whole percentage. */
export function occupancyPercent(booked: number, total: number): number {
  return total ? Math.round((booked / total) * 100) : 0;
}

import type { Clock } from "@/shared/kernel/ports";
import type { BookingRepository } from "./ports";

/**
 * Closes bookings whose customer never finished paying: once the payment
 * window has passed, a PENDING_PAYMENT booking becomes EXPIRED. Run it from
 * the scheduled sweep next to seating's `ExpireStaleHolds`.
 */
export class ExpireAbandonedBookings {
  constructor(
    private readonly bookings: Pick<BookingRepository, "expireAbandoned">,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<number> {
    return this.bookings.expireAbandoned(this.clock.now());
  }
}

/** Booking rules that do not depend on storage or payment providers. */

export interface PricedSeat {
  price: number;
  holdExpiresAt: Date | null;
}

/** Sum of seat prices, in cents. */
export function totalPrice(seats: PricedSeat[]): number {
  return seats.reduce((sum, s) => sum + s.price, 0);
}

/** The booking expires with the first of its seat holds. */
export function earliestHoldExpiry(seats: PricedSeat[]): Date | null {
  return seats.reduce<Date | null>((min, s) => {
    if (!s.holdExpiresAt) return min;
    if (!min || s.holdExpiresAt < min) return s.holdExpiresAt;
    return min;
  }, null);
}

/**
 * A booking can be confirmed only while every seat is still held (or already
 * booked). A booking that no longer owns any seat (for example because a later
 * checkout re-attached them) must not be confirmed as an empty, paid booking.
 */
export function canConfirmSeats(seatStatuses: string[]): boolean {
  return seatStatuses.length > 0 && seatStatuses.every((status) => status === "HELD" || status === "BOOKED");
}

export const CONFIRMED = "CONFIRMED";

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  REFUNDED: "Refunded",
};

/** Customer-facing name for a booking status. */
export function bookingStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** Minutes a Stripe Checkout Session stays open (Stripe's minimum is 30). */
export const CHECKOUT_SESSION_MINUTES = 31;

/** Extra minutes the seats stay held after the payment page closes, so a late webhook still finds them. */
export const PAYMENT_GRACE_MINUTES = 5;

/**
 * When a customer is sent to the payment page, their seats must stay held for
 * as long as that page can still take the payment. Otherwise a slow payer
 * could pay after the hold lapsed and end up charged without tickets.
 */
export function paymentWindowEnd(now: Date): Date {
  return new Date(now.getTime() + (CHECKOUT_SESSION_MINUTES + PAYMENT_GRACE_MINUTES) * 60_000);
}

/** A pending booking is abandoned once its payment window (its `expiresAt`) has passed. */
export function isAbandoned(booking: { status: string; expiresAt: Date | null }, now: Date): boolean {
  return booking.status === "PENDING_PAYMENT" && booking.expiresAt !== null && booking.expiresAt < now;
}

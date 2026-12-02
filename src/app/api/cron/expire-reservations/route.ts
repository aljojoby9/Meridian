import { NextResponse } from "next/server";
import { container } from "@/server/container";
import { checkCronRequest } from "@/server/guards";
import { jsonError } from "@/shared/server/http";

/**
 * Scheduled sweep. Releases lapsed seat holds across every show and expires
 * bookings whose payment window has passed. Holds also expire lazily on reads,
 * so this only makes seats come back sooner and keeps booking statuses honest.
 *
 * Call it every few minutes with `Authorization: Bearer $CRON_SECRET`
 * (GET for Vercel Cron, POST for anything else).
 */
async function sweep(req: Request) {
  const access = checkCronRequest(req);
  if (access === "disabled") return jsonError("Set CRON_SECRET to enable this endpoint.", 503);
  if (access === "unauthorized") return jsonError("Unauthorized", 401);

  const { seating, booking } = container();
  const releasedSeats = await seating.expireStaleHolds.execute();
  const expiredBookings = await booking.expireAbandonedBookings.execute();
  return NextResponse.json({ ok: true, releasedSeats, expiredBookings });
}

export const GET = sweep;
export const POST = sweep;

#!/usr/bin/env node
/**
 * Runs the scheduled sweep once against a running app: releases lapsed seat
 * holds and expires bookings whose payment window has passed.
 *
 *   npm run cron:expire
 *
 * Reads CRON_SECRET and NEXT_PUBLIC_APP_URL from the environment or .env.
 * Point any scheduler (cron, a CI schedule, Vercel Cron) at the endpoint, or
 * run this script every few minutes.
 */

try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  /* no .env file: use the process environment only */
}

const secret = process.env.CRON_SECRET;
const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";

if (!secret) {
  console.error("CRON_SECRET is not set. Add it to .env (and restart the app) to enable the sweep.");
  process.exit(1);
}

const url = new URL("/api/cron/expire-reservations", origin);
try {
  const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`Sweep failed (${res.status}): ${body.error ?? res.statusText}`);
    process.exit(1);
  }
  console.log(`Released ${body.releasedSeats} lapsed seat hold(s); expired ${body.expiredBookings} abandoned booking(s).`);
} catch (err) {
  console.error(`Could not reach ${url.origin}. Is the app running? (${err instanceof Error ? err.message : err})`);
  process.exit(1);
}

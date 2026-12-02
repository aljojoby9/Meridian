#!/usr/bin/env node
/**
 * Runs the expiry sweep against a running app: releases lapsed seat holds and
 * expires bookings whose payment window has passed.
 *
 *   npm run cron:expire                  # once
 *   npm run cron:expire -- --every 120   # every 120 seconds until stopped
 *
 * Reads CRON_SECRET and NEXT_PUBLIC_APP_URL from the environment or .env.
 * Docker Compose already runs this sweep in its `sweeper` service.
 */

try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  /* no .env file: use the process environment only */
}

const secret = process.env.CRON_SECRET;
const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";
const url = new URL("/api/cron/expire-reservations", origin);

const everyIndex = process.argv.indexOf("--every");
const everySeconds = everyIndex === -1 ? null : Number(process.argv[everyIndex + 1]);
if (everySeconds !== null && !(everySeconds >= 10)) {
  console.error("--every needs a number of seconds, 10 or more. Example: npm run cron:expire -- --every 120");
  process.exit(1);
}

if (!secret) {
  console.error("CRON_SECRET is not set. Add it to .env (and restart the app) to enable the sweep.");
  process.exit(1);
}

/** One sweep. Returns true on success. */
async function sweep() {
  const stamp = new Date().toISOString();
  try {
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(30_000) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[${stamp}] Sweep failed (${res.status}): ${body.error ?? res.statusText}`);
      return false;
    }
    console.log(`[${stamp}] Released ${body.releasedSeats} lapsed seat hold(s); expired ${body.expiredBookings} abandoned booking(s).`);
    return true;
  } catch (err) {
    console.error(`[${stamp}] Could not reach ${url.origin}. Is the app running? (${err instanceof Error ? err.message : err})`);
    return false;
  }
}

if (everySeconds === null) {
  process.exit((await sweep()) ? 0 : 1);
}

console.log(`Sweeping ${url} every ${everySeconds}s. Press Ctrl+C to stop.`);
await sweep();
setInterval(sweep, everySeconds * 1000);

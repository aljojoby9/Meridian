/**
 * Showtimes belong to the cinema's timezone, not the server's or the
 * browser's. These helpers format and parse wall-clock times in a named IANA
 * zone with the built-in Intl API, so server and client render identically.
 */

const FALLBACK_ZONE = "UTC";

/** `timeZone` if the runtime knows it, otherwise UTC. */
export function resolveTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return FALLBACK_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return FALLBACK_ZONE;
  }
}

export type ShowtimeStyle = "full" | "date" | "time";

const STYLES: Record<ShowtimeStyle, Intl.DateTimeFormatOptions> = {
  full: { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  date: { weekday: "short", month: "short", day: "numeric" },
  time: { hour: "numeric", minute: "2-digit" },
};

/** e.g. "Wed, Jul 1, 7:00 PM PDT" in the cinema's zone. */
export function formatShowtime(date: Date | string, timeZone: string | null | undefined, style: ShowtimeStyle = "full"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", { ...STYLES[style], timeZone: resolveTimeZone(timeZone) }).format(d);
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds (positive east of UTC). */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wall - Math.floor(instant / 1000) * 1000;
}

/**
 * The UTC instant for a wall-clock time in `timeZone`. Accepts the value of an
 * `<input type="datetime-local">` ("YYYY-MM-DDTHH:mm" or with ":ss").
 * Returns `null` for malformed or impossible dates.
 */
export function zonedLocalToUtc(local: string, timeZone: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local.trim());
  if (!m) return null;
  const [year, month, day, hour, minute, second = 0] = m.slice(1).map((v) => (v === undefined ? undefined : Number(v))) as number[];
  if (hour! > 23 || minute! > 59 || second > 59) return null;

  const wall = Date.UTC(year!, month! - 1, day!, hour!, minute!, second);
  const check = new Date(wall);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month! - 1 || check.getUTCDate() !== day) return null;

  const zone = resolveTimeZone(timeZone);
  // Two passes settle the offset on the right side of a DST change.
  let instant = wall - zoneOffsetMs(wall, zone);
  instant = wall - zoneOffsetMs(instant, zone);
  return new Date(instant);
}

/** Short zone label such as "PDT" or "GMT+5:30" at `date`. */
export function timeZoneLabel(timeZone: string | null | undefined, date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: resolveTimeZone(timeZone), timeZoneName: "short" }).formatToParts(date);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "UTC";
}

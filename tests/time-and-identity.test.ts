import { describe, expect, it } from "vitest";
import { formatShowtime, resolveTimeZone, timeZoneLabel, zonedLocalToUtc } from "@/shared/lib/time";
import { safeCallbackUrl } from "@/shared/lib/safe-redirect";
import { RegisterUser, type NewUserRecord } from "@/modules/identity/application/register-user";
import { normalizeEmail } from "@/modules/identity/domain/email";

describe("cinema-local time", () => {
  it("formats an instant in the cinema's zone, whatever the server zone is", () => {
    const instant = new Date("2026-07-02T02:00:00Z");
    expect(formatShowtime(instant, "America/Los_Angeles")).toBe("Wed, Jul 1, 7:00 PM PDT");
    expect(formatShowtime(instant, "Asia/Kolkata", "time")).toBe("7:30 AM");
    expect(formatShowtime(instant.toISOString(), "Europe/London", "date")).toBe("Thu, Jul 2");
  });

  it("reads a datetime-local value as wall-clock time in the zone, across DST", () => {
    expect(zonedLocalToUtc("2026-07-01T19:00", "America/Los_Angeles")).toEqual(new Date("2026-07-02T02:00:00Z"));
    expect(zonedLocalToUtc("2026-01-15T19:00", "America/Los_Angeles")).toEqual(new Date("2026-01-16T03:00:00Z"));
    expect(zonedLocalToUtc("2026-03-01T09:30:00", "Asia/Kolkata")).toEqual(new Date("2026-03-01T04:00:00Z"));
    // The morning after the US spring-forward change.
    expect(zonedLocalToUtc("2026-03-09T10:00", "America/New_York")).toEqual(new Date("2026-03-09T14:00:00Z"));
  });

  it("rejects malformed and impossible dates", () => {
    expect(zonedLocalToUtc("", "UTC")).toBeNull();
    expect(zonedLocalToUtc("2026-02-30T10:00", "UTC")).toBeNull();
    expect(zonedLocalToUtc("2026-01-01T24:00", "UTC")).toBeNull();
    expect(zonedLocalToUtc("tomorrow", "UTC")).toBeNull();
  });

  it("falls back to UTC for unknown zones", () => {
    expect(resolveTimeZone("Mars/Olympus")).toBe("UTC");
    expect(resolveTimeZone(undefined)).toBe("UTC");
    expect(zonedLocalToUtc("2026-01-01T10:00", "Mars/Olympus")).toEqual(new Date("2026-01-01T10:00:00Z"));
    expect(timeZoneLabel("America/Los_Angeles", new Date("2026-01-01T00:00:00Z"))).toBe("PST");
  });
});

describe("post-auth redirects", () => {
  it("allow same-site paths only", () => {
    expect(safeCallbackUrl("/bookings")).toBe("/bookings");
    expect(safeCallbackUrl("https://evil.example")).toBe("/");
    expect(safeCallbackUrl("//evil.example")).toBe("/");
    expect(safeCallbackUrl("/\\evil.example")).toBe("/");
    expect(safeCallbackUrl(undefined)).toBe("/");
  });
});

describe("RegisterUser", () => {
  function setup(existing: string[] = [], raceLost = false) {
    const created: NewUserRecord[] = [];
    const useCase = new RegisterUser(
      {
        findByEmail: async (email) => (existing.includes(email) ? { id: "existing" } : null),
        create: async (user) => (raceLost ? null : (created.push(user), { id: "u-new" })),
      },
      { hash: async (password) => `hashed:${password}` },
    );
    return { useCase, created };
  }

  it("creates a guest account with a normalized email and a hashed password", async () => {
    const { useCase, created } = setup();
    const result = await useCase.execute({ name: "  Ada  ", email: " Ada@Example.TEST ", password: "correct-horse" });
    expect(result).toEqual({ ok: true, userId: "u-new", email: "ada@example.test" });
    expect(created).toEqual([{ email: "ada@example.test", name: "Ada", passwordHash: "hashed:correct-horse", role: "USER" }]);
  });

  it("reports field errors without writing", async () => {
    const { useCase, created } = setup();
    const result = await useCase.execute({ name: "", email: "nope", password: "short" });
    expect(result).toEqual({
      ok: false,
      reason: "INVALID",
      fieldErrors: { name: "Enter your name.", email: "Enter a valid email address.", password: "Use at least 8 characters." },
    });
    expect(created).toEqual([]);
  });

  it("refuses a taken email, including when a concurrent sign-up wins the race", async () => {
    expect(await setup(["ada@example.test"]).useCase.execute({ name: "Ada", email: "ADA@example.test", password: "correct-horse" })).toEqual({
      ok: false,
      reason: "EMAIL_TAKEN",
    });
    expect(await setup([], true).useCase.execute({ name: "Ada", email: "ada@example.test", password: "correct-horse" })).toEqual({
      ok: false,
      reason: "EMAIL_TAKEN",
    });
  });

  it("normalizes emails for case-insensitive sign-in", () => {
    expect(normalizeEmail("  User@Meridian.Local ")).toBe("user@meridian.local");
  });
});

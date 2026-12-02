import { describe, expect, it } from "vitest";
import { ShowFormat as PrismaShowFormat } from "@prisma/client";
import { AuthenticateUser, type UserCredentialsRecord } from "@/modules/identity/application/authenticate-user";
import { isStaffRole } from "@/modules/identity/domain/roles";
import { CreateShow } from "@/modules/admin/application/create-show";
import type { ShowScheduler } from "@/modules/admin/application/ports";
import { occupancyPercent } from "@/modules/admin/domain/scheduling";
import { SHOW_FORMATS } from "@/modules/catalog/domain/show-format";
import { toShowSummary } from "@/modules/catalog/domain/show-summary";

describe("AuthenticateUser", () => {
  const user: UserCredentialsRecord = { id: "u1", email: "guest@example.test", name: "Guest", role: "USER", passwordHash: "hash" };
  const users = { findByEmail: async (email: string) => (email === user.email ? user : null) };
  const passwords = { verify: async (password: string, hash: string) => hash === "hash" && password === "correct-horse" };
  const auth = new AuthenticateUser(users, passwords);

  it("returns the user for valid credentials, without the hash", async () => {
    expect(await auth.execute({ email: user.email, password: "correct-horse" })).toEqual({ id: "u1", email: user.email, name: "Guest", role: "USER" });
  });

  it("returns null for malformed input, unknown users, missing hashes, and wrong passwords", async () => {
    expect(await auth.execute({ email: "not-an-email", password: "correct-horse" })).toBeNull();
    expect(await auth.execute({ email: user.email, password: "short" })).toBeNull();
    expect(await auth.execute({ email: "nobody@example.test", password: "correct-horse" })).toBeNull();
    expect(await auth.execute({ email: user.email, password: "wrong-password" })).toBeNull();
    const noHash = new AuthenticateUser({ findByEmail: async () => ({ ...user, passwordHash: null }) }, passwords);
    expect(await noHash.execute({ email: user.email, password: "correct-horse" })).toBeNull();
  });

  it("treats ADMIN and OPERATOR as staff", () => {
    expect([isStaffRole("ADMIN"), isStaffRole("OPERATOR"), isStaffRole("USER"), isStaffRole(undefined)]).toEqual([true, true, false, false]);
  });
});

describe("CreateShow", () => {
  const NOW = new Date("2026-01-20T12:00:00Z");
  const clock = { now: () => NOW };

  function fakeScheduler(existing: Array<{ startsAt: Date; durationMin: number; movieTitle: string }> = []) {
    const created: Array<{ show: unknown; inventory: unknown }> = [];
    const scheduler: ShowScheduler = {
      findHall: async (id) => (id === "h1" ? { name: "Hall A", timeZone: "America/Los_Angeles" } : null),
      findMovie: async (id) => (id === "m1" ? { durationMin: 120 } : null),
      showsInHall: async () => existing,
      activeSeats: async () => [
        { id: "seat-a", priceModifier: 0 },
        { id: "seat-b", priceModifier: 350 },
      ],
      createShow: async (show, inventory) => (created.push({ show, inventory }), { id: "show-new" }),
    };
    return { scheduler, created };
  }
  // 7 PM in Los Angeles on Feb 1 is 03:00 UTC on Feb 2.
  const valid = { movieId: "m1", hallId: "h1", startsAtLocal: "2026-02-01T19:00", format: "IMAX" as const, basePrice: 1500 };

  it("reads the start time in the hall's timezone and prices each active seat", async () => {
    const { scheduler, created } = fakeScheduler();
    expect(await new CreateShow(scheduler, clock).execute(valid)).toEqual({ ok: true, showId: "show-new", startsAt: new Date("2026-02-02T03:00:00Z") });
    expect(created[0]!.show).toEqual({ movieId: "m1", hallId: "h1", startsAt: new Date("2026-02-02T03:00:00Z"), format: "IMAX", basePrice: 1500 });
    expect(created[0]!.inventory).toEqual([
      { seatId: "seat-a", price: 1500 },
      { seatId: "seat-b", price: 1850 },
    ]);
  });

  it("explains incomplete or invalid requests without writing", async () => {
    const { scheduler, created } = fakeScheduler();
    const useCase = new CreateShow(scheduler, clock);
    const error = async (overrides: Partial<typeof valid>) => {
      const result = await useCase.execute({ ...valid, ...overrides });
      return result.ok ? null : result.error;
    };
    expect(await error({ movieId: "" })).toBe("Choose a movie.");
    expect(await error({ hallId: "" })).toBe("Choose a hall.");
    expect(await error({ startsAtLocal: "" })).toBe("Enter a start time.");
    expect(await error({ basePrice: 0 })).toBe("Enter a base price above zero.");
    expect(await error({ basePrice: 180_000 })).toMatch(/too high/);
    expect(await error({ hallId: "gone" })).toBe("That hall no longer exists.");
    expect(await error({ startsAtLocal: "2026-02-30T19:00" })).toBe("Enter a valid start time.");
    expect(await error({ startsAtLocal: "2026-01-19T19:00" })).toBe("Choose a start time in the future.");
    expect(await error({ movieId: "gone" })).toBe("That movie no longer exists.");
    expect(created).toEqual([]);
  });

  it("refuses to double-book a hall, counting runtime plus cleaning time", async () => {
    // Existing 5 PM show (local), 120 min + 15 min cleaning: busy until 7:15 PM.
    const earlier = { startsAt: new Date("2026-02-02T01:00:00Z"), durationMin: 120, movieTitle: "Matinee" };
    const { scheduler, created } = fakeScheduler([earlier]);
    const result = await new CreateShow(scheduler, clock).execute(valid);
    expect(result).toEqual({ ok: false, error: "Hall A is busy: Matinee runs Sun, Feb 1, 5:00 PM PST until 7:15 PM, including cleaning." });
    expect(created).toEqual([]);

    const later = fakeScheduler([earlier]);
    expect((await new CreateShow(later.scheduler, clock).execute({ ...valid, startsAtLocal: "2026-02-01T19:15" })).ok).toBe(true);
  });

  it("reports occupancy as a whole percentage", () => {
    expect([occupancyPercent(0, 0), occupancyPercent(1, 3), occupancyPercent(2, 3)]).toEqual([0, 33, 67]);
  });
});

describe("catalog domain", () => {
  it("lists the same show formats, in the same order, as the database enum", () => {
    expect([...SHOW_FORMATS]).toEqual(Object.values(PrismaShowFormat));
  });

  it("serialises a show summary for the client", () => {
    const summary = toShowSummary({
      id: "show-1",
      startsAt: new Date("2026-02-01T19:00:00Z"),
      format: "TWO_D",
      basePrice: 1200,
      currency: "usd",
      movie: { id: "m1", title: "Film", posterUrl: null, durationMin: 120, rating: "PG", trailerUrl: null },
      hall: { id: "h1", name: "Hall 1", screenWidthM: 12, screenHeightM: 5, hallDepthM: 18, hallWidthM: 16, cinema: { id: "c1", name: "Meridian", city: "Kochi", slug: "meridian" } },
    });
    expect(summary.startsAt).toBe("2026-02-01T19:00:00.000Z");
    expect(summary.hall).not.toHaveProperty("cinema");
    expect(summary.cinema).toEqual({ id: "c1", name: "Meridian", city: "Kochi", slug: "meridian" });
  });
});

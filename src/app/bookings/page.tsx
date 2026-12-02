import Link from "next/link";
import { bookingStatusLabel } from "@/modules/booking/domain/booking";
import type { UserBookingSummary } from "@/modules/booking/application/read-models";
import { container } from "@/server/container";
import { requireUser } from "@/server/guards";
import { formatMoney } from "@/shared/lib/format";
import { formatShowtime } from "@/shared/lib/time";
import { SiteHeader } from "@/app/_components/SiteHeader";

export const metadata = { title: "My bookings — Meridian" };

const STATUS_TONE: Record<string, string> = {
  CONFIRMED: "border-available/40 text-available",
  PENDING_PAYMENT: "border-gold/40 text-gold",
};

function BookingCard({ b }: { b: UserBookingSummary }) {
  return (
    <Link href={`/checkout/success?bookingId=${b.id}`} className="block rounded-2xl border border-border bg-panel p-4 transition hover:border-gold/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold">{b.show.movie.title}</div>
          <div className="text-sm text-muted">
            {b.show.hall.cinema.name} · {b.show.hall.name} · {formatShowtime(b.show.startsAt, b.show.hall.cinema.timezone)}
          </div>
          <div className="mt-1 text-xs text-muted">
            Seats: {b.tickets.map((t) => t.seatLabel).join(", ") || "—"} · <span className="font-mono">{b.confirmationCode}</span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-medium text-gold">{formatMoney(b.totalAmount, b.currency)}</div>
          <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[11px] ${STATUS_TONE[b.status] ?? "border-border text-muted"}`}>
            {bookingStatusLabel(b.status)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default async function BookingsPage() {
  const session = await requireUser();
  const bookings = await container().booking.queries.listForUser(session.user.id);
  const now = Date.now();
  // Tickets for shows that have not started yet come first, soonest first.
  const upcoming = bookings
    .filter((b) => b.status !== "EXPIRED" && b.status !== "CANCELLED" && new Date(b.show.startsAt).getTime() >= now)
    .sort((a, b) => new Date(a.show.startsAt).getTime() - new Date(b.show.startsAt).getTime());
  const upcomingIds = new Set(upcoming.map((b) => b.id));
  const past = bookings.filter((b) => !upcomingIds.has(b.id));

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-semibold">My bookings</h1>

        {bookings.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-border bg-panel p-6 text-muted">
            No bookings yet. <Link href="/" className="text-gold hover:underline">Find a show</Link>
          </div>
        ) : (
          <>
            <section className="mt-6">
              <h2 className="mb-3 text-sm font-medium uppercase tracking-[0.15em] text-muted">Upcoming</h2>
              <div className="space-y-3">
                {upcoming.map((b) => <BookingCard key={b.id} b={b} />)}
                {upcoming.length === 0 && <p className="rounded-2xl border border-border bg-panel p-4 text-sm text-muted">Nothing coming up.</p>}
              </div>
            </section>
            {past.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-sm font-medium uppercase tracking-[0.15em] text-muted">Past and closed</h2>
                <div className="space-y-3 opacity-80">
                  {past.map((b) => <BookingCard key={b.id} b={b} />)}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}

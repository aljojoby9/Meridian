import Link from "next/link";
import { container } from "@/server/container";
import { formatMoney } from "@/shared/lib/format";
import { formatShowtime } from "@/shared/lib/time";
import { SiteHeader } from "@/app/_components/SiteHeader";

export default async function HomePage() {
  const shows = await container().catalog.queries.listUpcomingShows();

  return (
    <>
      <SiteHeader />
      <main>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] uppercase tracking-[0.25em] text-gold">Seat View Booking</p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-5xl">See the exact view before you book.</h1>
          <p className="mt-3 text-muted">Pick any seat, preview its first-person perspective, compare distance and viewing angle, then hold and checkout securely.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shows.map((show) => (
            <Link key={show.id} href={`/shows/${show.id}`} className="group overflow-hidden rounded-2xl border border-border bg-panel transition hover:border-gold/30 hover:shadow-glow">
              <div className="h-40 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(to top, rgba(7,8,11,.95), rgba(7,8,11,.1)), url(${show.movie.posterUrl ?? ""})` }} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold group-hover:text-gold">{show.movie.title}</h2>
                    <p className="text-sm text-muted">{show.hall.cinema.name} · {show.hall.name}</p>
                  </div>
                  <span className="rounded-full border border-border bg-panel2 px-2 py-0.5 text-[11px] text-muted">{show.format}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-muted">{formatShowtime(show.startsAt, show.hall.cinema.timezone)}</span>
                  <span className="font-medium text-gold">from {formatMoney(show.basePrice, show.currency)}</span>
                </div>
              </div>
            </Link>
          ))}
          {shows.length === 0 && (
            <div className="rounded-2xl border border-border bg-panel p-6 text-muted">No shows found. Run <code>npm run db:seed</code> after setting up the database.</div>
          )}
        </div>
      </section>
      </main>
    </>
  );
}

import Link from "next/link";
import { SHOW_FORMATS } from "@/modules/catalog/domain/show-format";
import { container } from "@/server/container";
import { requireAdmin } from "@/server/guards";
import { formatMoney } from "@/shared/lib/format";
import { formatShowtime, timeZoneLabel } from "@/shared/lib/time";
import { CreateShowForm } from "./CreateShowForm";

export default async function AdminShowsPage() {
  await requireAdmin();
  const { shows, movies, halls } = await container().admin.queries.showsData();

  return (
    <div className="space-y-6">
      <CreateShowForm
        movies={movies}
        halls={halls.map((h) => ({ id: h.id, label: `${h.cinemaName} — ${h.name} (${timeZoneLabel(h.timeZone)})` }))}
        formats={SHOW_FORMATS}
      />
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="min-w-full text-sm">
          <thead className="bg-panel text-left text-muted">
            <tr>
              <th className="px-4 py-3">Time (cinema local)</th><th className="px-4 py-3">Movie</th><th className="px-4 py-3">Hall</th><th className="px-4 py-3">Format</th><th className="px-4 py-3">Base</th><th className="px-4 py-3">Bookings</th>
            </tr>
          </thead>
          <tbody>
            {shows.map((s) => (
              <tr key={s.id} className="border-t border-border bg-[#0b0e14]">
                <td className="px-4 py-3">{formatShowtime(s.startsAt, s.timeZone)}</td>
                <td className="px-4 py-3 font-medium"><Link href={`/shows/${s.id}`} className="hover:text-gold">{s.movieTitle}</Link></td>
                <td className="px-4 py-3 text-muted">{s.cinemaName} / {s.hallName}</td>
                <td className="px-4 py-3">{s.format}</td>
                <td className="px-4 py-3">{formatMoney(s.basePrice, s.currency)}</td>
                <td className="px-4 py-3">{s.bookingCount}</td>
              </tr>
            ))}
            {shows.length === 0 && (
              <tr className="border-t border-border bg-[#0b0e14]"><td colSpan={6} className="px-4 py-6 text-center text-muted">No shows yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

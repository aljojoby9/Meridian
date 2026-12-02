import Link from "next/link";
import { container } from "@/server/container";

export default async function AdminDashboard() {
  const { cinemas, halls, shows, bookings, bookedSeats } = await container().admin.queries.dashboardStats();
  const cards = [
    ["Cinemas", cinemas],
    ["Halls", halls],
    ["Upcoming/recent shows", shows],
    ["Confirmed bookings", bookings],
    ["Booked seats", bookedSeats],
  ] as const;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-2xl border border-border bg-panel p-4">
          <div className="text-sm text-muted">{label}</div>
          <div className="mt-1 text-2xl font-semibold">{value}</div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-border bg-panel p-4 text-sm sm:col-span-2 lg:col-span-5">
        <Link href="/admin/shows" className="rounded-xl bg-gold px-4 py-2 font-medium text-black">Schedule a show</Link>
        <Link href="/admin/bookings" className="rounded-xl border border-border bg-panel2 px-4 py-2 hover:border-gold/30">Bookings and occupancy</Link>
        <Link href="/admin/halls" className="rounded-xl border border-border bg-panel2 px-4 py-2 hover:border-gold/30">Hall geometry</Link>
      </div>
    </div>
  );
}

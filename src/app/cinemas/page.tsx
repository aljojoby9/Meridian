import Link from "next/link";
import { container } from "@/server/container";
import { SiteHeader } from "@/app/_components/SiteHeader";

export const metadata = { title: "Cinemas — Meridian" };

export default async function CinemasPage() {
  const cinemas = await container().catalog.queries.listCinemas();
  return (
    <>
    <SiteHeader />
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Cinemas</h1>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {cinemas.map((c) => (
          <Link key={c.id} href={`/cinemas/${c.id}`} className="rounded-2xl border border-border bg-panel p-5 hover:border-gold/30">
            <h2 className="font-semibold">{c.name}</h2>
            <p className="text-sm text-muted">{c.city}{c.address ? ` · ${c.address}` : ""}</p>
            <p className="mt-2 text-xs text-muted">{c.hallCount} hall(s)</p>
          </Link>
        ))}
        {cinemas.length === 0 && <p className="rounded-2xl border border-border bg-panel p-6 text-muted">No cinemas yet.</p>}
      </div>
    </main>
    </>
  );
}

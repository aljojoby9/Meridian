import Link from "next/link";
import { SiteHeader } from "@/app/_components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-[11px] uppercase tracking-[0.25em] text-gold">404</p>
        <h1 className="mt-2 text-2xl font-semibold">We couldn’t find that page.</h1>
        <p className="mt-2 text-muted">The show may have ended or the link may be mistyped.</p>
        <div className="mt-6 flex justify-center gap-4 text-sm">
          <Link href="/" className="text-gold hover:underline">Upcoming shows</Link>
          <Link href="/cinemas" className="text-muted hover:text-text">Cinemas</Link>
        </div>
      </main>
    </>
  );
}

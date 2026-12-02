"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/shared/ui/button";

/** Shown when a page throws, for example while the database is unreachable. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="text-[11px] uppercase tracking-[0.25em] text-gold">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-semibold">This page didn’t load.</h1>
      <p className="mt-2 text-muted">Try again in a moment. If you were checking out, your seats stay held until the timer runs out.</p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-muted">Reference: {error.digest}</p> : null}
      <div className="mt-6 flex items-center justify-center gap-4">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className="text-sm text-muted hover:text-text">Home</Link>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { createShow, type CreateShowState } from "./actions";

const field = "rounded-xl border border-border bg-panel2 px-3 py-2";

export function CreateShowForm({
  movies,
  halls,
  formats,
}: {
  movies: Array<{ id: string; title: string }>;
  halls: Array<{ id: string; label: string }>;
  formats: readonly string[];
}) {
  const [state, action, pending] = useActionState<CreateShowState, FormData>(createShow, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.createdShowId) form.current?.reset();
  }, [state.createdShowId]);

  return (
    <form ref={form} action={action} className="space-y-3 rounded-2xl border border-border bg-panel p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Schedule a show</h2>
        <p className="text-xs text-muted">Start time is local to the hall’s cinema. Shows in one hall need the runtime plus 15 minutes of cleaning between them.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-5">
        <select name="movieId" required aria-label="Movie" className={field}>
          <option value="">Movie</option>
          {movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
        <select name="hallId" required aria-label="Hall" className={field}>
          <option value="">Hall</option>
          {halls.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
        </select>
        <input name="startsAt" type="datetime-local" required aria-label="Start time (cinema local time)" className={field} />
        <select name="format" aria-label="Format" className={field}>
          {formats.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <div className="flex gap-2">
          <input name="basePrice" type="number" step="0.01" min="0.01" max="1000" placeholder="Base price ($)" aria-label="Base price in dollars" required className={`w-full ${field}`} />
          <button disabled={pending} className="rounded-xl bg-gold px-4 font-medium text-black disabled:opacity-50">{pending ? "Saving…" : "Create"}</button>
        </div>
      </div>
      <div aria-live="polite" className="min-h-5 text-sm">
        {state.error ? <p className="text-[#ffb4a8]">{state.error}</p> : null}
        {state.createdShowId ? (
          <p className="text-available">
            Show created. <Link href={`/shows/${state.createdShowId}`} className="underline">Open its seat view</Link>
          </p>
        ) : null}
      </div>
    </form>
  );
}

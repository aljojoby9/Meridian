"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { signUp, type SignUpState } from "./actions";

const inputClass = "w-full rounded-xl border border-border bg-panel2 px-3 py-2 outline-none focus:ring-2 focus:ring-gold/40";

function FieldError({ message }: { message?: string }) {
  return message ? <span className="mt-1 block text-xs text-[#ffb4a8]">{message}</span> : null;
}

export function SignUpForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState<SignUpState, FormData>(signUp, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="mt-5 space-y-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {state.error ? <p className="text-sm text-[#ffb4a8]" role="alert">{state.error}</p> : null}
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Name</span>
        <input name="name" autoComplete="name" required maxLength={80} defaultValue={state.values?.name} aria-invalid={!!errors.name} className={inputClass} />
        <FieldError message={errors.name} />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={!!errors.email} className={inputClass} />
        <FieldError message={errors.email} />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Password</span>
        <input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} aria-invalid={!!errors.password} className={inputClass} />
        <FieldError message={errors.password} />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Confirm password</span>
        <input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className={inputClass} />
      </label>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Creating account…" : "Create account"}</Button>
    </form>
  );
}

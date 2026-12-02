"use server";

import { headers } from "next/headers";
import { container } from "@/server/container";
import { signIn } from "@/server/auth";
import { rateLimit } from "@/shared/server/rate-limit";
import { safeCallbackUrl } from "@/shared/lib/safe-redirect";
import type { RegistrationField } from "@/modules/identity/application/register-user";

export interface SignUpState {
  error?: string;
  fieldErrors?: Partial<Record<RegistrationField, string>>;
  values?: { name: string; email: string };
}

/** Creates a guest account, then signs it in and continues to `callbackUrl`. */
export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const values = { name, email };

  const forwarded = (await headers()).get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`signup:${ip}`, 5, 10 * 60_000).ok) {
    return { error: "Too many sign-up attempts. Try again in a few minutes.", values };
  }

  if (password !== String(formData.get("confirmPassword") ?? "")) {
    return { fieldErrors: { password: "The passwords do not match." }, values };
  }

  const result = await container().identity.registerUser.execute({ name, email, password });
  if (!result.ok) {
    return result.reason === "EMAIL_TAKEN"
      ? { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values }
      : { fieldErrors: result.fieldErrors, values };
  }

  // On success signIn throws Next's redirect, which must propagate.
  await signIn("credentials", {
    email: result.email,
    password,
    redirectTo: safeCallbackUrl(String(formData.get("callbackUrl") ?? "/")),
  });
  return {};
}

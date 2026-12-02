import { timingSafeEqual } from "crypto";
import { redirect } from "next/navigation";
import { serverEnv } from "@/shared/server/env";
import type { Session } from "next-auth";
import { isStaffRole } from "@/modules/identity/domain/roles";
import { auth } from "./auth";

/** Page guard: the signed-in session, or a redirect to /signin. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  return session;
}

/** Page guard: an ADMIN or OPERATOR session, or a redirect home. */
export async function requireAdmin() {
  const session = await requireUser();
  if (!isStaffRole(session.user.role)) {
    redirect("/");
  }
  return session;
}

export async function getOptionalUser() {
  return auth();
}

/** API guard: the signed-in session, or `null` so the route can answer 401. */
export async function getApiSession(): Promise<Session | null> {
  const session = await auth();
  return session?.user?.id ? session : null;
}

/**
 * Scheduled-job guard: `"disabled"` when CRON_SECRET is unset, otherwise
 * whether the request carries `Authorization: Bearer <CRON_SECRET>`.
 */
export function checkCronRequest(req: Request): "ok" | "unauthorized" | "disabled" {
  const secret = serverEnv.cronSecret();
  if (!secret) return "disabled";
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected) ? "ok" : "unauthorized";
}

"use server";

import { signOut } from "@/server/auth";

/** Ends the session and returns to the home page. */
export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

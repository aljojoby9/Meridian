import NextAuth from "next-auth";
import { authConfig } from "@/server/auth.config";

/** Signed-out visitors to these paths are sent to /signin. Pages still check roles. */
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ["/admin/:path*", "/bookings/:path*"],
};

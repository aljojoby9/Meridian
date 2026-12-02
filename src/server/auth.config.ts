/**
 * Edge-safe Auth.js settings shared by the middleware and ./auth.ts.
 * No database, bcrypt, or Node APIs here: the middleware runs on the Edge
 * runtime and only needs to read the JWT session cookie.
 */
import type { NextAuthConfig } from "next-auth";
import { DEFAULT_ROLE } from "@/modules/identity/domain/roles";

export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  providers: [],
  callbacks: {
    /** Middleware gate: signed-out visitors to protected paths go to /signin with a callbackUrl. Role checks stay in the page guards. */
    authorized({ auth }) {
      return !!auth?.user;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = (user as { role?: string }).role ?? DEFAULT_ROLE;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as string) ?? DEFAULT_ROLE;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

/**
 * Auth.js wiring for Node pages and routes: JWT sessions, the credentials
 * provider, and the role claim. Password checking itself is the identity
 * module's AuthenticateUser use case.
 *
 * The middleware does not import this file (it would pull Prisma and bcrypt
 * into the Edge bundle); it uses the Edge-safe ./auth.config.ts instead.
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/shared/server/db";
import { AuthenticateUser } from "@/modules/identity/application/authenticate-user";
import { PrismaUserRepository } from "@/modules/identity/infrastructure/prisma-user.repository";
import { bcryptPasswordHasher } from "@/modules/identity/infrastructure/bcrypt-password-hasher";
import { authConfig } from "./auth.config";

const authenticateUser = new AuthenticateUser(new PrismaUserRepository(prisma), bcryptPasswordHasher);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: (raw) => authenticateUser.execute(raw),
    }),
  ],
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
  interface User {
    role?: string;
  }
}

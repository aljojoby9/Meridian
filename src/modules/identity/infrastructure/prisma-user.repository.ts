import { Prisma, Role, type PrismaClient } from "@prisma/client";
import type { UserCredentialsRecord, UserRepository } from "../application/authenticate-user";
import type { NewUserRecord, UserRegistry } from "../application/register-user";

export class PrismaUserRepository implements UserRepository, UserRegistry {
  constructor(private readonly db: PrismaClient) {}

  findByEmail(email: string): Promise<UserCredentialsRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  async create(user: NewUserRecord): Promise<{ id: string } | null> {
    try {
      const created = await this.db.user.create({
        data: { email: user.email, name: user.name, passwordHash: user.passwordHash, role: user.role as Role },
        select: { id: true },
      });
      return created;
    } catch (e) {
      // Two sign-ups racing for one email: the unique index decides.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
      throw e;
    }
  }
}

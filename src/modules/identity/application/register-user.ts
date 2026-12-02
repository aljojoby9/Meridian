import { z } from "zod";
import { DEFAULT_ROLE } from "../domain/roles";
import { normalizeEmail } from "../domain/email";

export interface NewUserRecord {
  email: string;
  name: string;
  passwordHash: string;
  role: string;
}

/** Account storage for sign-up. */
export interface UserRegistry {
  findByEmail(email: string): Promise<{ id: string } | null>;
  /** Create the user, or return `null` when the email is already taken (unique constraint). */
  create(user: NewUserRecord): Promise<{ id: string } | null>;
}

export interface PasswordEncoder {
  hash(password: string): Promise<string>;
}

export const registrationSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Use 80 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address."),
  // bcrypt only reads the first 72 bytes.
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
});

export type RegistrationField = keyof z.infer<typeof registrationSchema>;

export type RegisterUserResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: "INVALID"; fieldErrors: Partial<Record<RegistrationField, string>> }
  | { ok: false; reason: "EMAIL_TAKEN" };

/** Self-service sign-up. New accounts always get the default (guest) role. */
export class RegisterUser {
  constructor(
    private readonly users: UserRegistry,
    private readonly passwords: PasswordEncoder,
  ) {}

  async execute(input: unknown): Promise<RegisterUserResult> {
    const parsed = registrationSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<RegistrationField, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as RegistrationField | undefined;
        if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      return { ok: false, reason: "INVALID", fieldErrors };
    }

    const email = normalizeEmail(parsed.data.email);
    if (await this.users.findByEmail(email)) return { ok: false, reason: "EMAIL_TAKEN" };

    const created = await this.users.create({
      email,
      name: parsed.data.name,
      passwordHash: await this.passwords.hash(parsed.data.password),
      role: DEFAULT_ROLE,
    });
    if (!created) return { ok: false, reason: "EMAIL_TAKEN" };
    return { ok: true, userId: created.id, email };
  }
}

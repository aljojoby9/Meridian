import bcrypt from "bcryptjs";
import type { PasswordHasher } from "../application/authenticate-user";
import type { PasswordEncoder } from "../application/register-user";

const COST = 10;

export const bcryptPasswordHasher: PasswordHasher & PasswordEncoder = {
  verify: (password, hash) => bcrypt.compare(password, hash),
  hash: (password) => bcrypt.hash(password, COST),
};

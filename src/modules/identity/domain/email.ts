/** Emails are stored and looked up trimmed and lower-cased, so sign-in is case-insensitive. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

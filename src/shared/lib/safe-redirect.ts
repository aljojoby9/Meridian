/**
 * Only same-site paths are allowed as post-auth redirects: an absolute or
 * protocol-relative URL would be an open redirect.
 */
export function safeCallbackUrl(value: string | null | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/";
}

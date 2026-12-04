// Where to go after signing in (B4a: a QR scan → sign-in → back to that machine) — and, B28,
// after the forced first password change. Only same-app absolute paths; anything that could
// leave the site, or loop back to sign-in / change-password, falls back to /app.
const NO_RETURN = ['/sign-in', '/change-password'];

export function safeReturnUrl(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  if (NO_RETURN.some((p) => raw === p || raw.startsWith(p + '?') || raw.startsWith(p + '/'))) return '/app';
  return raw;
}

// A router url without its query / hash — the guard compares paths (B28: /change-password?returnUrl=…).
export function urlPath(url: string): string {
  return url.split(/[?#]/)[0];
}

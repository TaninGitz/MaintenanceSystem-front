// Where to go after signing in (B4a: a QR scan → sign-in → back to that machine).
// Only same-app absolute paths; anything that could leave the site falls back to /app.
export function safeReturnUrl(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  if (raw === '/sign-in' || raw.startsWith('/sign-in?') || raw.startsWith('/sign-in/')) return '/app';
  return raw;
}

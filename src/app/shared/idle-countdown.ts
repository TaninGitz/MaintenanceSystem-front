// Pure helpers for the idle auto-logout (spec §4.2, B2c). The timeout itself comes from
// the server (login response `idleTimeoutSec`); IdleService owns timers/events.

export type LoginMethod = 'password' | 'card';

const WARN_PASSWORD_MS = 5 * 60_000;
const MAX_EXTEND_INTERVAL_MS = 5 * 60_000;

/** ms left before auto-logout. No recorded activity = already expired. */
export function remainingMs(lastActivityAt: number | null, now: number, timeoutMs: number): number {
  if (lastActivityAt == null) return 0;
  return Math.max(0, lastActivityAt + timeoutMs - now);
}

/** "4:32" under an hour, "7:59:01" above. Seconds round up so 0:00 means really out. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Card logins (shared line PC) always show who is in + time left; password only warns at the end. */
export function shouldShowCountdown(method: LoginMethod, remaining: number): boolean {
  return method === 'card' || remaining <= WARN_PASSWORD_MS;
}

/**
 * Slide the server-side refresh expiry only on REAL user activity, throttled to
 * min(timeout/10, 5 min) — card 30 s, password 5 min. Background polling never calls this
 * with fresh activity, so it can't keep an abandoned session alive.
 */
export function shouldExtendSession(lastActivityAt: number | null, lastExtendedAt: number, timeoutMs: number): boolean {
  if (lastActivityAt == null) return false;
  const interval = Math.min(timeoutMs / 10, MAX_EXTEND_INTERVAL_MS);
  return lastActivityAt - lastExtendedAt >= interval;
}

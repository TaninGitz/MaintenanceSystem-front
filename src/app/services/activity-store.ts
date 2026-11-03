// Last real user activity, shared across tabs via localStorage (B2c idle logout). Any
// tab writing here keeps every tab's countdown in sync. Storage may be blocked (private
// mode/policy) — callers treat null as "unknown", never as an error.
const KEY = 'ms.lastActivityAt';

export function readLastActivity(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function writeLastActivity(at: number): void {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    /* storage blocked — the in-tab timer still works from IdleService's own copy */
  }
}

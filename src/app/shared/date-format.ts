// Date display/entry as DD/MMM/YYYY with English month abbreviations (user 2026-11-20) —
// unambiguous whatever the device locale (a native <input type="date"> follows the OS and
// showed 12/05/2026 for 5 Dec). Values in/out are calendar days 'YYYY-MM-DD' (no timezone).
export const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

function parts(iso: string | null | undefined): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? [y, mo, d] : null;
}

export function formatDMY(iso: string | null | undefined): string {
  const p = parts(iso);
  return p ? `${pad(p[2])}/${MONTHS_EN[p[1] - 1]}/${p[0]}` : '';
}

// "5 Dec" — lists where the year is already in the heading.
export function shortDayMonth(iso: string): string {
  const p = parts(iso);
  return p ? `${p[2]} ${MONTHS_EN[p[1] - 1]}` : iso;
}

// 24-hour "HH:mm" (a native <input type="time"> shows AM/PM on an en-US device).
export function parseHHmm(text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${pad(+m[1])}:${m[2]}`;
}

export function parseDMY(text: string): string | null {
  const m = /^(\d{1,2})\/([A-Za-z]{3})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const mo = MONTHS_EN.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) + 1;
  if (!mo) return null;
  const iso = `${m[3]}-${pad(mo)}-${pad(+m[1])}`;
  return parts(iso) ? iso : null;
}

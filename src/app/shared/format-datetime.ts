import { MONTHS_EN } from './date-format';

// Pure — no `new Date()` inside — takes `now` as a param so it's deterministic to test.
// Handy for a navbar clock: DD/MMM/YYYY HH:mm:ss (system-wide date format, user 2026-11-20).
export function formatDateTime(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(now.getDate());
  const month = MONTHS_EN[now.getMonth()];
  const year = now.getFullYear();
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const seconds = pad(now.getSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

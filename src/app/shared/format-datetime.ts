// Pure — no `new Date()` inside — takes `now` as a param so it's deterministic to test.
// Handy for a navbar clock: DD/MM/YYYY hh:mm:ss.
export function formatDateTime(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(now.getDate());
  const month = pad(now.getMonth() + 1);
  const year = now.getFullYear();
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const seconds = pad(now.getSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

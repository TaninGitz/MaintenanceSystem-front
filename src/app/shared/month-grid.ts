// Month view helpers for the working calendar (B5). Dates are 'YYYY-MM-DD' calendar days
// (Asia/Bangkok) exactly as the API returns them — no Date/timezone maths on the client.
export const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

// Index = JS weekday (0 = Sunday) = API weekdays value.
export const WEEKDAYS = [
  { short: 'อา', long: 'อาทิตย์' },
  { short: 'จ', long: 'จันทร์' },
  { short: 'อ', long: 'อังคาร' },
  { short: 'พ', long: 'พุธ' },
  { short: 'พฤ', long: 'พฤหัสบดี' },
  { short: 'ศ', long: 'ศุกร์' },
  { short: 'ส', long: 'เสาร์' },
];

const pad = (n: number) => String(n).padStart(2, '0');

// Weeks (Sunday first) of the month; null = blank cell before day 1 / after the last day.
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first).fill(null);
  for (let d = 1; d <= last; d++) cells.push(`${year}-${pad(month)}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const i = year * 12 + (month - 1) + delta;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

// [0, 6] → "เสาร์, อาทิตย์" (Mon-first, how people say it) · [] → works every day · null → not set.
export function weekdaysLabel(days: number[] | null): string {
  if (days === null) return 'ยังไม่ได้ตั้ง';
  if (!days.length) return 'ไม่มี (ทำงานทุกวัน)';
  return [...days]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => WEEKDAYS[d].long)
    .join(', ');
}

// Display rules for a calendar day from GET /api/calendar/month (B5/B5b). Which day is off and
// who may edit is decided by the API (utils/workCalendar) — this file only labels and colours.
// B15: a day may be off only for some minutes — offRanges [start, end) in minutes since the day
// starts (B17: 07:00; whole day = [0, 1440)); partial = off for some ranges but not the whole day.
import { WEEKDAYS } from './month-grid';

export type DayReason = 'holiday' | 'weekly' | 'line_off' | 'line_work' | null;
export type ExceptionKind = 'OFF' | 'WORK';
export type MinRange = [number, number];

export interface DayBase {
  off: boolean;
  partial?: boolean;
  offRanges?: MinRange[];
  reason: DayReason;
  name: string | null;
}
export interface CalendarDay extends DayBase {
  date: string;
  base?: DayBase; // present only on a day with a line exception: the day without it
  canEdit?: boolean; // line view only: may this user set the line exception of this day
  exception?: { kind: ExceptionKind; reason: string; startMin: number | null; endMin: number | null }; // B15
}

const isException = (d: DayBase) => d.reason === 'line_off' || d.reason === 'line_work';
const pad = (n: number) => String(n).padStart(2, '0');

// ---- time text (B15) ----
// B17: a calendar day runs 07:00 → 07:00 next day (every line); the API sends ranges as minutes
// since 07:00 (0 … 1440) and takes clock 'HH:mm' text back — this side only turns minutes into text.
const DAY_START_MIN = 7 * 60;
const minToHHmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

// Minutes since 07:00 → clock 'HH:mm'. As an end, midnight reads 24:00 (07:00 stays 07:00).
export function opToHHmm(op: number, isEnd = false): string {
  const clock = (op + DAY_START_MIN) % 1440;
  return isEnd && clock === 0 ? '24:00' : minToHHmm(clock);
}
export function rangeText([s, e]: MinRange): string {
  return `${opToHHmm(s)}–${opToHHmm(e, true)}`;
}

// B17: today's calendar day in Bangkok — before 07:00 it is still yesterday.
export function opToday(nowMs = Date.now()): string {
  return new Date(nowMs + 7 * 3600 * 1000 - DAY_START_MIN * 60000).toISOString().slice(0, 10);
}
const rangesText = (ranges: MinRange[] | undefined) => (ranges ?? []).map(rangeText).join(', ');

// What people type → 'HH:mm' (24:00 allowed = end of day) or null. '13', '930', '1330', '13.30', '8:05'.
export function normalizeHHmm(raw: string): string | null {
  const v = (raw ?? '').trim();
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(v) ?? /^(\d{1,2})(\d{2})$/.exec(v) ?? /^(\d{1,2})()$/.exec(v);
  if (!m) return null;
  const h = +m[1];
  const min = m[2] === '' ? 0 : +m[2];
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) return null;
  return `${pad(h)}:${pad(min)}`;
}

// ---- day cell ----
// 4 colours: working / weekly off / company holiday / line exception (OFF or OT). A half day keeps
// the working colour; partialTint() colours half of the cell by its reason.
const TINT: Record<string, string> = { holiday: 'bg-danger-tint', weekly: 'bg-neutral-tint', line_off: 'bg-hold-tint', line_work: 'bg-hold-tint' };

export function dayTone(d: DayBase): string {
  if (d.partial) return 'bg-soft';
  if (isException(d)) return 'bg-hold-tint text-hold-ink';
  if (d.reason === 'holiday') return 'bg-danger-tint text-danger';
  if (d.reason === 'weekly') return 'bg-neutral-tint text-neutral-ink';
  return 'bg-soft';
}

export function partialTint(d: DayBase): string {
  return d.partial && d.reason ? TINT[d.reason] : '';
}

function reasonTitle(d: DayBase): string {
  switch (d.reason) {
    case 'holiday':
      return `วันหยุดบริษัท: ${d.name}`;
    case 'weekly':
      return 'วันหยุดประจำสัปดาห์';
    case 'line_off':
      return `หยุดเฉพาะไลน์: ${d.name}`;
    case 'line_work':
      return `ทำงานพิเศษ (OT): ${d.name}`;
    default:
      return 'วันทำงาน';
  }
}

export function dayTitle(d: DayBase): string {
  const title = reasonTitle(d);
  return d.partial ? `${title} (หยุด ${rangesText(d.offRanges)})` : title;
}

// Text inside the (small) month cell.
export function dayShort(d: DayBase): string {
  switch (d.reason) {
    case 'holiday':
      return d.name ?? '';
    case 'weekly':
      return 'หยุด';
    case 'line_off':
      return 'หยุดไลน์';
    case 'line_work':
      return 'OT';
    default:
      return '';
  }
}

// Time line of the cell: the line exception's own range (OT 12:00–17:00 / หยุดไลน์ 08:00–10:00),
// else the off ranges of a half day.
export function dayTime(d: CalendarDay): string {
  const ex = d.exception;
  if (ex && ex.startMin != null && ex.endMin != null) return rangeText([ex.startMin, ex.endMin]);
  return d.partial ? rangesText(d.offRanges) : '';
}

export function normalOf(d: CalendarDay): DayBase {
  return d.base ?? { off: d.off, partial: d.partial, offRanges: d.offRanges, reason: d.reason, name: d.name };
}

// The API rejects an exception that changes nothing: a working day → OFF only, a whole day off →
// WORK only, a half day off (B15) → either.
export function exceptionOptions(d: CalendarDay): ExceptionKind[] {
  const n = normalOf(d);
  if (n.partial) return ['OFF', 'WORK'];
  return [n.off ? 'WORK' : 'OFF'];
}

export function deductedLabel(x: { reason: DayReason; name: string | null; ranges?: MinRange[] }): string {
  const label = x.reason === 'weekly' ? 'วันหยุดประจำสัปดาห์' : x.reason === 'line_off' ? `หยุดเฉพาะไลน์: ${x.name}` : (x.name ?? '');
  return x.ranges?.length ? `${label} · ${rangesText(x.ranges)}` : label;
}

// ---- weekly half days (B15): API partial { weekday: [s, e] } ↔ form rows ----
export interface PartialRow {
  day: number | null;
  start: string;
  end: string;
}
export type WeeklyPartial = Record<string, MinRange>;

export function partialRows(p: WeeklyPartial | null | undefined): PartialRow[] {
  return Object.entries(p ?? {})
    .map(([d, [s, e]]) => ({ day: +d, start: opToHHmm(s), end: opToHHmm(e, true) }))
    .sort((a, b) => a.day - b.day);
}

export function partialBody(rows: PartialRow[]): Record<number, { start: string; end: string }> {
  const out: Record<number, { start: string; end: string }> = {};
  for (const r of rows) if (r.day != null) out[r.day] = { start: r.start, end: r.end };
  return out;
}

export function partialLabel(p: WeeklyPartial | null | undefined): string {
  return partialRows(p)
    .map((r) => `${WEEKDAYS[r.day!].short} ${r.start}–${r.end}`)
    .join(', ');
}

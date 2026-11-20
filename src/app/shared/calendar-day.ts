// Display rules for a calendar day from GET /api/calendar/month (B5/B5b). Which day is off and
// who may edit is decided by the API (utils/workCalendar) — this file only labels and colours.
export type DayReason = 'holiday' | 'weekly' | 'line_off' | 'line_work' | null;
export type ExceptionKind = 'OFF' | 'WORK';

export interface DayBase {
  off: boolean;
  reason: DayReason;
  name: string | null;
}
export interface CalendarDay extends DayBase {
  date: string;
  base?: DayBase; // present only on a day with a line exception: the day without it
  canEdit?: boolean; // line view only: may this user set the line exception of this day
}

const isException = (d: DayBase) => d.reason === 'line_off' || d.reason === 'line_work';

// 4 colours: working / weekly off / company holiday / line exception (OFF or OT)
export function dayTone(d: DayBase): string {
  if (isException(d)) return 'bg-hold-tint text-hold-ink';
  if (d.reason === 'holiday') return 'bg-danger-tint text-danger';
  if (d.reason === 'weekly') return 'bg-neutral-tint text-neutral-ink';
  return 'bg-soft';
}

export function dayTitle(d: DayBase): string {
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

export function normalOf(d: CalendarDay): DayBase {
  return d.base ?? { off: d.off, reason: d.reason, name: d.name };
}

// The API rejects an exception that changes nothing, so there is exactly one to offer.
export function exceptionOption(d: CalendarDay): ExceptionKind {
  return normalOf(d).off ? 'WORK' : 'OFF';
}

export function deductedLabel(x: { reason: DayReason; name: string | null }): string {
  if (x.reason === 'weekly') return 'วันหยุดประจำสัปดาห์';
  if (x.reason === 'line_off') return `หยุดเฉพาะไลน์: ${x.name}`;
  return x.name ?? '';
}

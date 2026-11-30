import {
  CalendarDay,
  dayTone,
  dayTitle,
  dayShort,
  dayTime,
  partialTint,
  exceptionOptions,
  normalOf,
  deductedLabel,
  normalizeHHmm,
  opToHHmm,
  opToday,
  rangeText,
  partialRows,
  partialBody,
  partialLabel,
} from './calendar-day';

const work: CalendarDay = { date: '2026-11-23', off: false, reason: null, name: null };
const weekly: CalendarDay = { date: '2026-11-22', off: true, reason: 'weekly', name: null };
const holiday: CalendarDay = { date: '2026-12-05', off: true, reason: 'holiday', name: 'วันพ่อ' };
const lineOff: CalendarDay = { date: '2026-11-23', off: true, reason: 'line_off', name: 'ซ่อมใหญ่', base: { off: false, reason: null, name: null } };
const lineWork: CalendarDay = { date: '2026-12-05', off: false, reason: 'line_work', name: 'OT เร่งงาน', base: { off: true, reason: 'holiday', name: 'วันพ่อ' } };
// B15 half days (API sends partial + offRanges; exception = the line exception row of the day).
// B17: minutes are counted from 07:00 (the day runs 07:00 → 07:00): 12:00 = 300, 17:00 = 600, 07:00 end = 1440.
const satPmBase = { off: false, partial: true, offRanges: [[300, 1440]] as [number, number][], reason: 'weekly' as const, name: null };
const satPm: CalendarDay = { date: '2026-11-28', ...satPmBase };
const halfHoliday: CalendarDay = { date: '2026-12-31', off: false, partial: true, offRanges: [[360, 1440]], reason: 'holiday', name: 'สิ้นปี' };
const otRange: CalendarDay = {
  date: '2026-11-28',
  off: false,
  partial: true,
  offRanges: [[600, 1440]],
  reason: 'line_work',
  name: 'OT บ่าย',
  base: satPmBase,
  exception: { kind: 'WORK', reason: 'OT บ่าย', startMin: 300, endMin: 600 },
};
const offRange: CalendarDay = {
  date: '2026-11-23',
  off: false,
  partial: true,
  offRanges: [[60, 180]],
  reason: 'line_off',
  name: 'ไฟดับ',
  base: { off: false, partial: false, offRanges: [], reason: null, name: null },
  exception: { kind: 'OFF', reason: 'ไฟดับ', startMin: 60, endMin: 180 },
};

describe('dayTone (4 colours — line exceptions share the 4th)', () => {
  it('maps each reason', () => {
    expect(dayTone(work)).toBe('bg-soft');
    expect(dayTone(weekly)).toBe('bg-neutral-tint text-neutral-ink');
    expect(dayTone(holiday)).toBe('bg-danger-tint text-danger');
    expect(dayTone(lineOff)).toBe('bg-hold-tint text-hold-ink');
    expect(dayTone(lineWork)).toBe('bg-hold-tint text-hold-ink');
  });
  it('B15: a half day keeps the working colour and tints half the cell by reason', () => {
    expect(dayTone(satPm)).toBe('bg-soft');
    expect(partialTint(satPm)).toBe('bg-neutral-tint');
    expect(partialTint(halfHoliday)).toBe('bg-danger-tint');
    expect(partialTint(otRange)).toBe('bg-hold-tint');
    expect(partialTint(weekly)).toBe(''); // whole day → no half tint
    expect(partialTint(work)).toBe('');
  });
});

describe('dayTitle / dayShort / dayTime', () => {
  it('titles', () => {
    expect(dayTitle(work)).toBe('วันทำงาน');
    expect(dayTitle(weekly)).toBe('วันหยุดประจำสัปดาห์');
    expect(dayTitle(holiday)).toBe('วันหยุดบริษัท: วันพ่อ');
    expect(dayTitle(lineOff)).toBe('หยุดเฉพาะไลน์: ซ่อมใหญ่');
    expect(dayTitle(lineWork)).toBe('ทำงานพิเศษ (OT): OT เร่งงาน');
  });
  it('short cell text', () => {
    expect(dayShort(work)).toBe('');
    expect(dayShort(weekly)).toBe('หยุด');
    expect(dayShort(holiday)).toBe('วันพ่อ');
    expect(dayShort(lineOff)).toBe('หยุดไลน์');
    expect(dayShort(lineWork)).toBe('OT');
  });
  it('B15: half-day titles show the off time', () => {
    expect(dayTitle(satPm)).toBe('วันหยุดประจำสัปดาห์ (หยุด 12:00–07:00)');
    expect(dayTitle(halfHoliday)).toBe('วันหยุดบริษัท: สิ้นปี (หยุด 13:00–07:00)');
    expect(dayTitle(otRange)).toBe('ทำงานพิเศษ (OT): OT บ่าย (หยุด 17:00–07:00)');
    expect(dayTitle(lineWork)).toBe('ทำงานพิเศษ (OT): OT เร่งงาน'); // whole day — unchanged
  });
  it('B15: dayTime = the exception range, else the off ranges of a half day', () => {
    expect(dayTime(otRange)).toBe('12:00–17:00');
    expect(dayTime(offRange)).toBe('08:00–10:00');
    expect(dayTime(satPm)).toBe('12:00–07:00');
    expect(dayTime(halfHoliday)).toBe('13:00–07:00');
    expect(dayTime(weekly)).toBe('');
    expect(dayTime(lineWork)).toBe('');
  });
});

describe('normalOf (what the day is without the line exception)', () => {
  it('uses base when there is an exception, else the day itself', () => {
    expect(normalOf(lineWork)).toEqual({ off: true, reason: 'holiday', name: 'วันพ่อ' });
    expect(normalOf(weekly)).toEqual({ off: true, partial: undefined, offRanges: undefined, reason: 'weekly', name: null });
  });
});

describe('exceptionOptions (exceptions that change the day)', () => {
  it('normally off → OT; normally working → line-only off', () => {
    expect(exceptionOptions(weekly)).toEqual(['WORK']);
    expect(exceptionOptions(holiday)).toEqual(['WORK']);
    expect(exceptionOptions(lineWork)).toEqual(['WORK']); // base = holiday
    expect(exceptionOptions(work)).toEqual(['OFF']);
    expect(exceptionOptions(lineOff)).toEqual(['OFF']); // base = working
  });
  it('B15: a normally half-off day offers both', () => {
    expect(exceptionOptions(satPm)).toEqual(['OFF', 'WORK']);
    expect(exceptionOptions(otRange)).toEqual(['OFF', 'WORK']); // base = Saturday afternoon off
  });
});

describe('deductedLabel (downtime breakdown on the repair page)', () => {
  it('labels each deducted day', () => {
    expect(deductedLabel({ reason: 'holiday', name: 'วันพ่อ' })).toBe('วันพ่อ');
    expect(deductedLabel({ reason: 'weekly', name: null })).toBe('วันหยุดประจำสัปดาห์');
    expect(deductedLabel({ reason: 'line_off', name: 'ซ่อมใหญ่' })).toBe('หยุดเฉพาะไลน์: ซ่อมใหญ่');
  });
  it('B15: a half day adds its off ranges', () => {
    expect(deductedLabel({ reason: 'weekly', name: null, ranges: [[300, 1020]] })).toBe('วันหยุดประจำสัปดาห์ · 12:00–24:00');
    expect(deductedLabel({ reason: 'line_off', name: 'ไฟดับ', ranges: [[0, 60], [780, 840]] })).toBe('หยุดเฉพาะไลน์: ไฟดับ · 07:00–08:00, 20:00–21:00');
  });
});

describe('B15 time text', () => {
  it('normalizeHHmm accepts common typing, returns HH:mm or null', () => {
    expect(normalizeHHmm('13:00')).toBe('13:00');
    expect(normalizeHHmm(' 8:05 ')).toBe('08:05');
    expect(normalizeHHmm('1330')).toBe('13:30');
    expect(normalizeHHmm('930')).toBe('09:30');
    expect(normalizeHHmm('13.30')).toBe('13:30');
    expect(normalizeHHmm('13')).toBe('13:00');
    expect(normalizeHHmm('24:00')).toBe('24:00');
    expect(normalizeHHmm('24:01')).toBeNull();
    expect(normalizeHHmm('25:00')).toBeNull();
    expect(normalizeHHmm('12:60')).toBeNull();
    expect(normalizeHHmm('ab')).toBeNull();
    expect(normalizeHHmm('')).toBeNull();
  });
  it('B17 opToHHmm: minutes since 07:00 → clock; an end at 07:00 / midnight', () => {
    expect(opToHHmm(0)).toBe('07:00');
    expect(opToHHmm(605)).toBe('17:05');
    expect(opToHHmm(1020)).toBe('00:00');
    expect(opToHHmm(1020, true)).toBe('24:00');
    expect(opToHHmm(1440, true)).toBe('07:00');
    expect(opToHHmm(1439)).toBe('06:59');
  });
  it('rangeText (end-aware)', () => {
    expect(rangeText([300, 1440])).toBe('12:00–07:00');
    expect(rangeText([300, 1020])).toBe('12:00–24:00');
    expect(rangeText([780, 1140])).toBe('20:00–02:00');
  });
  it('B17 opToday: before 07:00 Bangkok is still yesterday', () => {
    expect(opToday(Date.parse('2026-11-22T23:30:00Z'))).toBe('2026-11-22'); // Mon 06:30 Bangkok
    expect(opToday(Date.parse('2026-11-23T00:00:00Z'))).toBe('2026-11-23'); // Mon 07:00
    expect(opToday(Date.parse('2026-11-22T17:30:00Z'))).toBe('2026-11-22'); // Mon 00:30
  });
});

describe('B15 weekly half days (API partial { weekday: [s, e] } ↔ form rows)', () => {
  it('partialRows: saved JSON → rows sorted by weekday', () => {
    expect(partialRows({ '6': [300, 1440], '5': [540, 1020] })).toEqual([
      { day: 5, start: '16:00', end: '24:00' },
      { day: 6, start: '12:00', end: '07:00' },
    ]);
    expect(partialRows(undefined)).toEqual([]);
  });
  it('partialBody: rows → PUT body (rows without a day dropped)', () => {
    expect(partialBody([{ day: 6, start: '12:00', end: '24:00' }, { day: null, start: '', end: '' }])).toEqual({ 6: { start: '12:00', end: '24:00' } });
    expect(partialBody([])).toEqual({});
  });
  it('partialLabel: short text for the panel', () => {
    expect(partialLabel({ '6': [300, 1440], '5': [540, 1020] })).toBe('ศ 16:00–24:00, ส 12:00–07:00');
    expect(partialLabel({})).toBe('');
  });
});

import { CalendarDay, dayTone, dayTitle, dayShort, exceptionOption, normalOf, deductedLabel } from './calendar-day';

const work: CalendarDay = { date: '2026-11-23', off: false, reason: null, name: null };
const weekly: CalendarDay = { date: '2026-11-22', off: true, reason: 'weekly', name: null };
const holiday: CalendarDay = { date: '2026-12-05', off: true, reason: 'holiday', name: 'วันพ่อ' };
const lineOff: CalendarDay = { date: '2026-11-23', off: true, reason: 'line_off', name: 'ซ่อมใหญ่', base: { off: false, reason: null, name: null } };
const lineWork: CalendarDay = { date: '2026-12-05', off: false, reason: 'line_work', name: 'OT เร่งงาน', base: { off: true, reason: 'holiday', name: 'วันพ่อ' } };

describe('dayTone (4 colours — line exceptions share the 4th)', () => {
  it('maps each reason', () => {
    expect(dayTone(work)).toBe('bg-soft');
    expect(dayTone(weekly)).toBe('bg-neutral-tint text-neutral-ink');
    expect(dayTone(holiday)).toBe('bg-danger-tint text-danger');
    expect(dayTone(lineOff)).toBe('bg-hold-tint text-hold-ink');
    expect(dayTone(lineWork)).toBe('bg-hold-tint text-hold-ink');
  });
});

describe('dayTitle / dayShort', () => {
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
});

describe('normalOf (what the day is without the line exception)', () => {
  it('uses base when there is an exception, else the day itself', () => {
    expect(normalOf(lineWork)).toEqual({ off: true, reason: 'holiday', name: 'วันพ่อ' });
    expect(normalOf(weekly)).toEqual({ off: true, reason: 'weekly', name: null });
  });
});

describe('exceptionOption (the only exception that changes the day)', () => {
  it('normally off → OT; normally working → line-only off', () => {
    expect(exceptionOption(weekly)).toBe('WORK');
    expect(exceptionOption(holiday)).toBe('WORK');
    expect(exceptionOption(lineWork)).toBe('WORK'); // base = holiday
    expect(exceptionOption(work)).toBe('OFF');
    expect(exceptionOption(lineOff)).toBe('OFF'); // base = working
  });
});

describe('deductedLabel (downtime breakdown on the repair page)', () => {
  it('labels each deducted day', () => {
    expect(deductedLabel({ reason: 'holiday', name: 'วันพ่อ' })).toBe('วันพ่อ');
    expect(deductedLabel({ reason: 'weekly', name: null })).toBe('วันหยุดประจำสัปดาห์');
    expect(deductedLabel({ reason: 'line_off', name: 'ซ่อมใหญ่' })).toBe('หยุดเฉพาะไลน์: ซ่อมใหญ่');
  });
});

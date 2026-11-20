import { THAI_MONTHS, WEEKDAYS, monthGrid, shiftMonth, weekdaysLabel } from './month-grid';

describe('monthGrid (weeks start on Sunday)', () => {
  it('Nov 2026 starts on a Sunday → no leading blanks, 5 weeks', () => {
    const g = monthGrid(2026, 11);
    expect(g.length).toBe(5);
    expect(g[0]).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']);
    expect(g[4]).toEqual(['2026-11-29', '2026-11-30', null, null, null, null, null]);
  });

  it('Dec 2026 starts on Tuesday → 2 leading blanks', () => {
    const g = monthGrid(2026, 12);
    expect(g[0].slice(0, 3)).toEqual([null, null, '2026-12-01']);
    expect(g.flat().filter(Boolean).length).toBe(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });

  it('February in leap and non-leap years', () => {
    expect(monthGrid(2028, 2).flat().filter(Boolean).length).toBe(29);
    expect(monthGrid(2027, 2).flat().filter(Boolean).length).toBe(28);
    expect(monthGrid(2026, 2).length).toBe(4); // Feb 2026: Sun 1st, 28 days → exactly 4 weeks
  });
});

describe('shiftMonth', () => {
  it('wraps across years', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 6, 0)).toEqual({ year: 2026, month: 6 });
  });
});

describe('labels', () => {
  it('Thai month and weekday names', () => {
    expect(THAI_MONTHS[0]).toBe('มกราคม');
    expect(THAI_MONTHS[11]).toBe('ธันวาคม');
    expect(WEEKDAYS.map((w) => w.short)).toEqual(['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']);
  });

  it('weekdaysLabel: Mon-first reading order, none, not set', () => {
    expect(weekdaysLabel([0, 6])).toBe('เสาร์, อาทิตย์');
    expect(weekdaysLabel([0])).toBe('อาทิตย์');
    expect(weekdaysLabel([1, 3])).toBe('จันทร์, พุธ');
    expect(weekdaysLabel([])).toBe('ไม่มี (ทำงานทุกวัน)');
    expect(weekdaysLabel(null)).toBe('ยังไม่ได้ตั้ง');
  });
});

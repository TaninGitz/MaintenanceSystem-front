import { MONTHS_EN, formatDMY, parseDMY, parseHHmm, shortDayMonth } from './date-format';

describe('parseHHmm (24-hour time field)', () => {
  it('accepts H:mm / HH:mm, pads the hour', () => {
    expect(parseHHmm('9:05')).toBe('09:05');
    expect(parseHHmm(' 23:59 ')).toBe('23:59');
    expect(parseHHmm('00:00')).toBe('00:00');
  });
  it('rejects out-of-range and other formats', () => {
    expect(parseHHmm('24:00')).toBeNull();
    expect(parseHHmm('12:60')).toBeNull();
    expect(parseHHmm('9:5')).toBeNull();
    expect(parseHHmm('9.05')).toBeNull();
    expect(parseHHmm('11:15 AM')).toBeNull();
    expect(parseHHmm('')).toBeNull();
  });
});

describe('date-format (DD/MMM/YYYY, English month abbreviations)', () => {
  it('month abbreviations', () => {
    expect(MONTHS_EN).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  });

  it('formatDMY: ISO date → 05/Dec/2026; empty/invalid → ""', () => {
    expect(formatDMY('2026-12-05')).toBe('05/Dec/2026');
    expect(formatDMY('2027-01-31')).toBe('31/Jan/2027');
    expect(formatDMY('')).toBe('');
    expect(formatDMY(null)).toBe('');
    expect(formatDMY('2026-13-01')).toBe('');
  });

  it('shortDayMonth: list label "5 Dec"', () => {
    expect(shortDayMonth('2026-12-05')).toBe('5 Dec');
    expect(shortDayMonth('2026-04-13')).toBe('13 Apr');
  });

  it('parseDMY: case-insensitive, 1–2 digit day, spaces trimmed', () => {
    expect(parseDMY('05/Dec/2026')).toBe('2026-12-05');
    expect(parseDMY(' 5/dec/2026 ')).toBe('2026-12-05');
    expect(parseDMY('31/JAN/2027')).toBe('2027-01-31');
    expect(parseDMY('29/Feb/2028')).toBe('2028-02-29'); // leap year
  });

  it('parseDMY: rejects impossible dates and other formats', () => {
    expect(parseDMY('29/Feb/2027')).toBeNull();
    expect(parseDMY('31/Apr/2027')).toBeNull();
    expect(parseDMY('05/12/2026')).toBeNull();
    expect(parseDMY('2026-12-05')).toBeNull();
    expect(parseDMY('05/Dez/2026')).toBeNull();
    expect(parseDMY('')).toBeNull();
  });
});

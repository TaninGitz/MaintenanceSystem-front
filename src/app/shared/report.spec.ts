import { describe, expect, it } from 'vitest';
import { activePreset, barPct, DEFAULT_REPORT, groupName, paretoLine, presetRange, reportStateFromQuery, reportStateToQuery } from './report';

// 23 Nov 2026 is a Monday; 06:30 UTC = 13:30 Bangkok
const MON = new Date('2026-11-23T06:30:00Z');

const q = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

describe('presetRange (Bangkok calendar periods)', () => {
  it('week = Monday → Sunday containing today', () => {
    expect(presetRange('week', MON)).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(presetRange('week', new Date('2026-11-29T10:00:00Z'))).toEqual({ from: '2026-11-23', to: '2026-11-29' }); // Sunday
  });

  it('month / year', () => {
    expect(presetRange('month', MON)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(presetRange('month', new Date('2028-02-10T00:00:00Z'))).toEqual({ from: '2028-02-01', to: '2028-02-29' }); // leap year
    expect(presetRange('year', MON)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('uses the Bangkok day, not UTC (31 Dec 18:00 UTC = 1 Jan Bangkok)', () => {
    expect(presetRange('month', new Date('2026-12-31T18:00:00Z'))).toEqual({ from: '2027-01-01', to: '2027-01-31' });
    expect(presetRange('week', new Date('2026-11-22T18:00:00Z'))).toEqual({ from: '2026-11-23', to: '2026-11-29' }); // Sun UTC, Mon Bangkok
  });
});

describe('activePreset', () => {
  it('names the preset the range matches, else null (custom)', () => {
    expect(activePreset('2026-11-01', '2026-11-30', MON)).toBe('month');
    expect(activePreset('2026-11-23', '2026-11-29', MON)).toBe('week');
    expect(activePreset('2026-01-01', '2026-12-31', MON)).toBe('year');
    expect(activePreset('2026-11-02', '2026-11-30', MON)).toBeNull();
    expect(activePreset(null, null, MON)).toBeNull();
  });
});

describe('report state ↔ URL', () => {
  it('this month and defaults stay out of the URL', () => {
    const s = { ...DEFAULT_REPORT, ...presetRange('month', MON) };
    expect(reportStateToQuery(s, MON)).toEqual({ from: null, to: null, impact: null, line: null, machine: null, dept: null, dim: null, pareto: null });
  });

  it('a custom range and filters are written', () => {
    const s = { ...DEFAULT_REPORT, from: '2026-10-01', to: '2026-10-31', impact: 'LINE_STOP', lineId: '5', machineId: '7', departmentId: '2', dim: 'line' as const, pareto: 'CAUSE' as const };
    expect(reportStateToQuery(s, MON)).toEqual({ from: '2026-10-01', to: '2026-10-31', impact: 'LINE_STOP', line: '5', machine: '7', dept: '2', dim: 'line', pareto: 'CAUSE' });
  });

  it('empty URL → this month; bad values fall back', () => {
    expect(reportStateFromQuery(q({}), MON)).toEqual({ ...DEFAULT_REPORT, from: '2026-11-01', to: '2026-11-30' });
    const s = reportStateFromQuery(q({ from: '2026-13-01', to: 'x', impact: 'BOOM', line: 'a', machine: '-1', dim: 'zzz', pareto: 'nope' }), MON);
    expect(s).toEqual({ ...DEFAULT_REPORT, from: '2026-11-01', to: '2026-11-30' });
  });

  it('round trip', () => {
    const s = { ...DEFAULT_REPORT, from: '2026-10-01', to: '2026-10-31', impact: 'QUALITY', lineId: '5', machineId: '', departmentId: '', dim: 'department' as const, pareto: 'ACTION' as const };
    const query = reportStateToQuery(s, MON);
    expect(reportStateFromQuery(q(Object.fromEntries(Object.entries(query).filter(([, v]) => v != null)) as Record<string, string>), MON)).toEqual(s);
  });

  it('only one side of a range is kept as-is (open-ended)', () => {
    expect(reportStateFromQuery(q({ from: '2026-10-01' }), MON)).toMatchObject({ from: '2026-10-01', to: null });
    expect(reportStateToQuery({ ...DEFAULT_REPORT, from: '2026-10-01', to: null }, MON)).toMatchObject({ from: '2026-10-01', to: '' });
  });
});

describe('barPct', () => {
  it('share of the biggest; never NaN; a non-zero value stays visible', () => {
    expect(barPct(50, 200)).toBe(25);
    expect(barPct(0, 0)).toBe(0);
    expect(barPct(1, 10000)).toBe(1);
    expect(barPct(200, 200)).toBe(100);
  });
});

describe('groupName', () => {
  it('labels groups with no master (department / component / typed-in)', () => {
    expect(groupName({ code: 'A1', name: 'Press' }, 'line')).toBe('A1 · Press');
    expect(groupName({ code: null, name: null }, 'department')).toBe('ไม่ระบุแผนก');
    expect(groupName({ name: null }, 'component')).toBe('ไม่ระบุจุดเสีย');
    expect(groupName({ name: 'ชุดซีล' }, 'component')).toBe('ชุดซีล');
    expect(groupName({ code: null, name: null, other: true }, 'pareto')).toBe('อื่นๆ (พิมพ์เอง)');
    expect(groupName({ code: 'S01', name: 'รั่ว' }, 'pareto')).toBe('S01 · รั่ว');
  });
});

describe('paretoLine (SVG polyline in a 0..100 box)', () => {
  it('one point per bar centre, y = 100 − cumulative %', () => {
    expect(paretoLine([{ cumPct: 50 }, { cumPct: 100 }])).toBe('25,50 75,0');
    expect(paretoLine([])).toBe('');
  });
});

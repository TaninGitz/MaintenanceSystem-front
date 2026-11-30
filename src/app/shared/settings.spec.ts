import { describe, expect, it } from 'vitest';
import { changedSettings, groupSettings, SettingRow } from './settings';

const row = (key: string, group: string, value: number, extra: Partial<SettingRow> = {}): SettingRow => ({
  key,
  group,
  label: key,
  unit: 'นาที',
  min: 1,
  max: 60,
  default: value,
  value,
  ...extra,
});

describe('settings page helpers (B12d)', () => {
  const rows = [row('A', 'session', 5), row('B', 'notify', 10), row('C', 'notify', 20)];

  it('groupSettings keeps the API group order and drops empty groups', () => {
    const groups = [
      { key: 'session', label: 'การเข้าใช้งาน' },
      { key: 'repair', label: 'ใบแจ้งซ่อม' },
      { key: 'notify', label: 'แจ้งเตือน' },
    ];
    const g = groupSettings(groups, rows);
    expect(g.map((x) => x.key)).toEqual(['session', 'notify']);
    expect(g[1].items.map((x) => x.key)).toEqual(['B', 'C']);
    expect(g[0].label).toBe('การเข้าใช้งาน');
  });

  it('changedSettings: only keys whose form value differs from the saved value', () => {
    expect(changedSettings(rows, { A: 5, B: 10, C: 20 })).toEqual({});
    expect(changedSettings(rows, { A: 7, B: 10, C: 25 })).toEqual({ A: 7, C: 25 });
  });

  it('changedSettings: number inputs may hand back strings, null or blanks — sent as typed so the API explains', () => {
    expect(changedSettings(rows, { A: '5', B: '12', C: 20 })).toEqual({ B: '12' });
    expect(changedSettings(rows, { A: null, B: 10, C: 20 })).toEqual({ A: '' });
    expect(changedSettings(rows, { A: '  ', B: 10, C: 20 })).toEqual({ A: '' });
  });

  it('changedSettings: a key missing from the form is not a change', () => {
    expect(changedSettings(rows, { A: 6 })).toEqual({ A: 6 });
  });
});

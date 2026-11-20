import { FAILURE_GROUPS, boundTypesLabel, groupLabel } from './failure-code';

describe('failure code groups (spec §5.2)', () => {
  it('3 groups in fixed order with Thai labels', () => {
    expect(FAILURE_GROUPS.map((g) => g.key)).toEqual(['SYMPTOM', 'CAUSE', 'ACTION']);
    expect(groupLabel('SYMPTOM')).toBe('อาการ');
    expect(groupLabel('CAUSE')).toBe('สาเหตุ');
    expect(groupLabel('ACTION')).toBe('การแก้ไข');
  });

  it('unknown group falls back to the raw key', () => {
    expect(groupLabel('OTHER')).toBe('OTHER');
  });
});

describe('boundTypesLabel', () => {
  it('no links = general code', () => {
    expect(boundTypesLabel([])).toBe('ทั่วไป');
  });

  it('names sorted Thai/English-aware, deleted marked', () => {
    expect(
      boundTypesLabel([
        { id: 2, name: 'Valve', status: 'use' },
        { id: 1, name: 'Pump', status: 'use' },
        { id: 3, name: 'Old', status: 'delete' },
      ]),
    ).toBe('Old (ลบแล้ว), Pump, Valve');
  });
});

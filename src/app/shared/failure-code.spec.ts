import { FAILURE_GROUPS, boundTypesLabel, fcChangesText, fcImportNote, groupLabel } from './failure-code';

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

describe('fcChangesText (B38 import preview)', () => {
  it('none → empty', () => {
    expect(fcChangesText(null)).toBe('');
  });

  it('name and component types, from → to', () => {
    expect(
      fcChangesText({ name: { from: 'รั่ว', to: 'รั่วซึม' }, types: { from: 'Pump, Seal', to: 'ทั่วไป' } }),
    ).toBe('ชื่อ: รั่ว → รั่วซึม · ประเภท: Pump, Seal → ทั่วไป');
    expect(fcChangesText({ types: { from: 'ทั่วไป', to: 'Valve' } })).toBe('ประเภท: ทั่วไป → Valve');
  });
});

describe('fcImportNote (B38 new component types)', () => {
  it('nothing new → empty', () => {
    expect(fcImportNote([], false)).toBe('');
  });

  it('preview says what will be created, the result what was', () => {
    expect(fcImportNote(['Gear box', 'Hose'], false)).toBe('จะสร้างประเภท Component ใหม่ 2 ประเภท: Gear box, Hose');
    expect(fcImportNote(['Gear box'], true)).toBe('สร้างประเภท Component ใหม่แล้ว 1 ประเภท: Gear box');
  });
});

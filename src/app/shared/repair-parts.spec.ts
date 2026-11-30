import { describe, expect, it } from 'vitest';
import { blankRow, partLineText, partsSummary, rowsFromPrefill, rowsToBody } from './repair-parts';

describe('repair parts helpers (B13b)', () => {
  it('partLineText: master part vs "อื่นๆ", qty without trailing zeros', () => {
    expect(partLineText({ sparePart: { code: 'BRG', name: 'ลูกปืน', unit: 'ตัว' }, partOther: null, unitOther: null, qty: 2 })).toBe('BRG ลูกปืน ×2 ตัว');
    expect(partLineText({ sparePart: null, partOther: 'โอริง', unitOther: 'ชิ้น', qty: 1.5 })).toBe('โอริง (อื่นๆ) ×1.5 ชิ้น');
  });

  it('partsSummary joins lines (board / job page)', () => {
    expect(partsSummary([])).toBe('');
    expect(partsSummary([{ sparePart: { code: 'A', name: 'a', unit: 'ตัว' }, partOther: null, unitOther: null, qty: 1 }, { sparePart: null, partOther: 'x', unitOther: 'ชิ้น', qty: 2 }])).toBe('A a ×1 ตัว, x (อื่นๆ) ×2 ชิ้น');
  });

  it('rowsFromPrefill → editable rows (qty as text)', () => {
    expect(rowsFromPrefill([{ sparePartId: 5, partOther: null, unitOther: null, qty: 3 }, { sparePartId: null, partOther: 'โอริง', unitOther: 'ชิ้น', qty: 0.5 }])).toEqual([
      { sparePartId: 5, other: false, partOther: '', unitOther: '', qty: '3' },
      { sparePartId: null, other: true, partOther: 'โอริง', unitOther: 'ชิ้น', qty: '0.5' },
    ]);
    expect(rowsFromPrefill(undefined)).toEqual([]);
  });

  it('rowsToBody: untouched blank rows are dropped; anything typed goes to the API (it explains errors)', () => {
    expect(rowsToBody([blankRow(), { ...blankRow(), qty: ' ' }])).toEqual([]);
    expect(
      rowsToBody([
        { sparePartId: 5, other: false, partOther: 'ignored', unitOther: 'x', qty: ' 2 ' },
        { sparePartId: null, other: true, partOther: ' โอริง ', unitOther: 'ชิ้น', qty: '1' },
        { sparePartId: null, other: false, partOther: '', unitOther: '', qty: '4' },
      ])
    ).toEqual([
      { sparePartId: 5, qty: '2' },
      { partOther: 'โอริง', unitOther: 'ชิ้น', qty: '1' },
      { qty: '4' },
    ]);
  });
});

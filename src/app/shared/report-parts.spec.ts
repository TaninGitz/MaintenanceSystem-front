import { describe, expect, it } from 'vitest';
import { partTitle, splitParts, qtyLabel } from './report-parts';

describe('report parts helpers (B13c)', () => {
  it('partTitle: code + name, or name marked อื่นๆ', () => {
    expect(partTitle({ code: 'BRG', name: 'ลูกปืน', other: false })).toBe('BRG ลูกปืน');
    expect(partTitle({ code: null, name: 'โอริง', other: true })).toBe('โอริง (อื่นๆ)');
  });

  it('splitParts keeps the API order inside each group', () => {
    const list = [
      { code: 'A', name: 'a', other: false },
      { code: null, name: 'x', other: true },
      { code: 'B', name: 'b', other: false },
    ];
    expect(splitParts(list)).toEqual({ master: [list[0], list[2]], other: [list[1]] });
  });

  it('qtyLabel: number + unit, no trailing zeros', () => {
    expect(qtyLabel(3, 'ตัว')).toBe('3 ตัว');
    expect(qtyLabel(1.5, 'เมตร')).toBe('1.5 เมตร');
  });
});

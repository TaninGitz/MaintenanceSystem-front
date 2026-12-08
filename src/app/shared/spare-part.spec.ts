import { describe, expect, it } from 'vitest';
import { partChangesText } from './spare-part';

describe('spare part import helpers (B13a)', () => {
  it('partChangesText: Thai field names, from → to, none → empty', () => {
    expect(partChangesText({ name: { from: 'ก', to: 'ข' }, unit: { from: 'ตัว', to: 'กล่อง' } })).toBe('ชื่อ: ก → ข · หน่วย: ตัว → กล่อง');
    expect(partChangesText({ unit: { from: 'ตัว', to: 'ชิ้น' } })).toBe('หน่วย: ตัว → ชิ้น');
    expect(partChangesText(null)).toBe('');
  });
});

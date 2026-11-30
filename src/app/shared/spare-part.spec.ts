import { describe, expect, it } from 'vitest';
import { partChangesText, partImportBadge } from './spare-part';

describe('spare part import helpers (B13a)', () => {
  it('partImportBadge: preview vs after import', () => {
    expect(partImportBadge('new', false)).toEqual({ label: 'ใหม่', cls: 'bg-success-tint text-success-ink' });
    expect(partImportBadge('update', false)).toEqual({ label: 'อัปเดต', cls: 'bg-primary-tint text-primary' });
    expect(partImportBadge('same', false)).toEqual({ label: 'เหมือนเดิม', cls: 'bg-neutral-tint text-neutral-ink' });
    expect(partImportBadge('error', false)).toEqual({ label: 'ผิด', cls: 'bg-danger-tint text-danger' });
    expect(partImportBadge('new', true).label).toBe('เพิ่มแล้ว');
    expect(partImportBadge('update', true).label).toBe('อัปเดตแล้ว');
    expect(partImportBadge('error', true).label).toBe('ไม่ได้นำเข้า');
  });

  it('partChangesText: Thai field names, from → to, none → empty', () => {
    expect(partChangesText({ name: { from: 'ก', to: 'ข' }, unit: { from: 'ตัว', to: 'กล่อง' } })).toBe('ชื่อ: ก → ข · หน่วย: ตัว → กล่อง');
    expect(partChangesText({ unit: { from: 'ตัว', to: 'ชิ้น' } })).toBe('หน่วย: ตัว → ชิ้น');
    expect(partChangesText(null)).toBe('');
  });
});

import { cellParts, importBadge, importCount } from './import-view';

describe('importBadge (all Excel imports)', () => {
  it('preview vs after import', () => {
    expect(importBadge('new', false)).toEqual({ label: 'ใหม่', cls: 'bg-success-tint text-success-ink' });
    expect(importBadge('update', false)).toEqual({ label: 'อัปเดต', cls: 'bg-primary-tint text-primary' });
    expect(importBadge('same', false)).toEqual({ label: 'เหมือนเดิม', cls: 'bg-neutral-tint text-neutral-ink' });
    expect(importBadge('error', false)).toEqual({ label: 'ผิด', cls: 'bg-danger-tint text-danger' });
    expect(importBadge('new', true).label).toBe('เพิ่มแล้ว');
    expect(importBadge('update', true).label).toBe('อัปเดตแล้ว');
    expect(importBadge('same', true).label).toBe('เหมือนเดิม');
    expect(importBadge('error', true).label).toBe('ไม่ได้นำเข้า');
  });
});

describe('importCount', () => {
  it('rows the import button writes = new + update', () => {
    expect(importCount({ total: 5, new: 2, update: 1, same: 1, error: 1 })).toBe(3);
    expect(importCount({ total: 1, new: 0, update: 0, same: 1, error: 0 })).toBe(0);
  });
});

describe('cellParts', () => {
  it('text → one part; blank / null → none; parts pass through', () => {
    expect(cellParts('Pump')).toEqual([{ text: 'Pump' }]);
    expect(cellParts('')).toEqual([]);
    expect(cellParts(null)).toEqual([]);
    expect(cellParts([{ text: 'Pump' }, { text: 'Gear', isNew: true }])).toEqual([{ text: 'Pump' }, { text: 'Gear', isNew: true }]);
  });
});

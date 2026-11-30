import { describe, expect, it } from 'vitest';
import { base64ToBlob, importRowBadge } from './user-import';

describe('user import helpers (B12c)', () => {
  it('importRowBadge: preview labels', () => {
    expect(importRowBadge('new', false)).toEqual({ label: 'ใหม่', cls: 'bg-success-tint text-success-ink' });
    expect(importRowBadge('skip', false)).toEqual({ label: 'ข้าม', cls: 'bg-neutral-tint text-neutral-ink' });
    expect(importRowBadge('error', false)).toEqual({ label: 'ผิด', cls: 'bg-danger-tint text-danger' });
  });

  it('importRowBadge: after import "new" means created; an error is "ไม่ได้นำเข้า"', () => {
    expect(importRowBadge('new', true).label).toBe('นำเข้าแล้ว');
    expect(importRowBadge('error', true).label).toBe('ไม่ได้นำเข้า');
    expect(importRowBadge('skip', true).label).toBe('ข้าม');
  });

  it('base64ToBlob decodes the bytes with the xlsx type', async () => {
    const blob = base64ToBlob(btoa('PK\u0003\u0004hello'));
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 3, 4]);
    expect(bytes.length).toBe(9);
  });
});

// อะไหล่ (B13a, spec §5.3) — display helpers. Rules live in the API (utils/sparePart).
import { TypeRef } from './failure-code';

export interface SparePart {
  id: number;
  code: string;
  name: string;
  unit: string;
  status: string; // use | inactive
  updatedAt: string;
  componentTypes: TypeRef[];
}

export type PartImportStatus = 'new' | 'update' | 'same' | 'error';
export interface PartChange {
  from: string;
  to: string;
}
export interface PartImportRow {
  row: number;
  code: string;
  name: string;
  unit: string;
  status: PartImportStatus;
  changes: { name?: PartChange; unit?: PartChange } | null;
  message: string;
}
export interface PartImportSummary {
  total: number;
  new: number;
  update: number;
  same: number;
  error: number;
}

// done = after the real import (new rows were added, error rows were left out)
export function partImportBadge(status: PartImportStatus, done: boolean): { label: string; cls: string } {
  switch (status) {
    case 'new':
      return { label: done ? 'เพิ่มแล้ว' : 'ใหม่', cls: 'bg-success-tint text-success-ink' };
    case 'update':
      return { label: done ? 'อัปเดตแล้ว' : 'อัปเดต', cls: 'bg-primary-tint text-primary' };
    case 'same':
      return { label: 'เหมือนเดิม', cls: 'bg-neutral-tint text-neutral-ink' };
    default:
      return { label: done ? 'ไม่ได้นำเข้า' : 'ผิด', cls: 'bg-danger-tint text-danger' };
  }
}

const FIELD_TH: Record<string, string> = { name: 'ชื่อ', unit: 'หน่วย' };

export function partChangesText(changes: PartImportRow['changes']): string {
  if (!changes) return '';
  return (['name', 'unit'] as const)
    .filter((k) => changes[k])
    .map((k) => `${FIELD_TH[k]}: ${changes[k]!.from} → ${changes[k]!.to}`)
    .join(' · ');
}

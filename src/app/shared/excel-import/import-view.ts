// Excel import dialog (shared by อะไหล่ B13a, Failure code B38, เครื่องจักร B39, แม่แบบ Component B40) — display helpers.
// Every import API answers { summary, rows } with the same row statuses; the rules live in the API.
export type ImportStatus = 'new' | 'update' | 'same' | 'error';

export interface ImportRowBase {
  row: number | null; // null = a row the API adds (B40: a parent created, a node turned off)
  status: ImportStatus;
  message: string;
}
export interface ImportSummaryBase {
  total: number;
  new: number;
  update: number;
  same: number;
  error: number;
}

// One preview cell: plain text, or parts where some are flagged new (a type / model the import creates).
export interface CellPart {
  text: string;
  isNew?: boolean;
}
export type Cell = string | CellPart[] | null | undefined;

export interface ImportColumn<R = any> {
  label: string;
  cell: (r: R) => Cell;
  cls?: string; // e.g. 'font-mono whitespace-nowrap'
  empty?: (r: R) => string; // shown when the cell is blank (default —)
}

// done = after the real import (new rows were added, error rows were left out)
export function importBadge(status: ImportStatus, done: boolean): { label: string; cls: string } {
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

export const importCount = (s: ImportSummaryBase) => s.new + s.update;

export function cellParts(v: Cell): CellPart[] {
  if (Array.isArray(v)) return v;
  return v ? [{ text: v }] : [];
}

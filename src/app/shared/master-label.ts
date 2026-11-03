// Display text for แผนก / ไลน์ everywhere (B3) — one place so every screen says
// "Line A1 · Press" the same way (mockup). Deleting is allowed while in use, so old
// rows may still point at a deleted one: show it, marked.

export interface MasterRef {
  code: string;
  name: string;
  status?: string; // 'use' | 'delete'
}

const DELETED = ' (ลบแล้ว)';

export function lineLabel(line: MasterRef | null | undefined): string {
  if (!line) return '—';
  const name = line.name?.trim();
  return `Line ${line.code}${name ? ` · ${name}` : ''}${line.status === 'delete' ? DELETED : ''}`;
}

export function departmentLabel(dept: MasterRef | null | undefined): string {
  if (!dept) return '—';
  return `${dept.name?.trim() || dept.code}${dept.status === 'delete' ? DELETED : ''}`;
}

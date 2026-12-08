// Failure code display (B4c, spec §5.2). Group keys = API utils/failureCode.GROUPS.
export type FailureGroup = 'SYMPTOM' | 'CAUSE' | 'ACTION';

export const FAILURE_GROUPS: { key: FailureGroup; label: string; hint: string }[] = [
  { key: 'SYMPTOM', label: 'อาการ', hint: 'ผู้แจ้งเลือก' },
  { key: 'CAUSE', label: 'สาเหตุ', hint: 'ช่างเลือก' },
  { key: 'ACTION', label: 'การแก้ไข', hint: 'ช่างเลือก' },
];

export function groupLabel(key: string): string {
  return FAILURE_GROUPS.find((g) => g.key === key)?.label ?? key;
}

export interface TypeRef {
  id: number;
  name: string;
  status: string; // 'use' | 'delete'
}

// No links = general code (offered for every component). Links to a deleted type stay
// (the code must not turn general) — shown marked.
export function boundTypesLabel(types: TypeRef[]): string {
  if (!types.length) return 'ทั่วไป';
  return [...types]
    .sort((a, b) => a.name.localeCompare(b.name, 'th'))
    .map((t) => (t.status === 'delete' ? `${t.name} (ลบแล้ว)` : t.name))
    .join(', ');
}

// ---- B38 Import from Excel — rules live in the API (utils/failureCodeImport); this shows its rows.
export interface FcChange {
  from: string;
  to: string;
}
export interface FcImportRow {
  row: number;
  group: string;
  code: string;
  name: string;
  typeNames: string[];
  newTypes: string[];
  status: 'new' | 'update' | 'same' | 'error';
  changes: { name?: FcChange; types?: FcChange } | null;
  message: string;
}
export interface FcImportSummary {
  total: number;
  new: number;
  update: number;
  same: number;
  error: number;
  newTypes: string[];
}

export function fcChangesText(changes: FcImportRow['changes']): string {
  if (!changes) return '';
  const parts: string[] = [];
  if (changes.name) parts.push(`ชื่อ: ${changes.name.from} → ${changes.name.to}`);
  if (changes.types) parts.push(`ประเภท: ${changes.types.from} → ${changes.types.to}`);
  return parts.join(' · ');
}

// Component types the import creates (user 2026-12-08: unknown names → new types) — said up front
// so a typo is caught in the preview.
export function fcImportNote(newTypes: string[], done: boolean): string {
  if (!newTypes.length) return '';
  return `${done ? 'สร้างประเภท Component ใหม่แล้ว' : 'จะสร้างประเภท Component ใหม่'} ${newTypes.length} ประเภท: ${newTypes.join(', ')}`;
}

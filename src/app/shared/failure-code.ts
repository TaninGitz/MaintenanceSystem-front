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

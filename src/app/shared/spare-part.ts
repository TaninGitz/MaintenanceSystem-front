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

const FIELD_TH: Record<string, string> = { name: 'ชื่อ', unit: 'หน่วย' };

export function partChangesText(changes: PartImportRow['changes']): string {
  if (!changes) return '';
  return (['name', 'unit'] as const)
    .filter((k) => changes[k])
    .map((k) => `${FIELD_TH[k]}: ${changes[k]!.from} → ${changes[k]!.to}`)
    .join(' · ');
}

// Model template Export / Import (B40) — display helpers for the shared import dialog.
// The rules live in the API (utils/templateImport): the file is the truth per model.
type Change = { from: string; to: string };

export interface TemplateImportRow {
  row: number | null; // null = an extra row: a parent created / reactivated, or a node turned off
  modelName: string;
  newModel: string | null;
  path: string[];
  typeName: string;
  newType: string | null;
  status: 'new' | 'update' | 'same' | 'error';
  changes: { name?: Change; type?: Change; status?: Change } | null;
  message: string;
}

export const templatePathText = (path: string[]) => path.join(' > ');

const orNone = (s: string) => s || 'ไม่ระบุ';

// Turning off is said by the row's message ("ไม่มีในไฟล์ — ปิดใช้งาน"), so only turning back on here.
export function templateChangesText(changes: TemplateImportRow['changes']): string {
  if (!changes) return '';
  const out: string[] = [];
  if (changes.name) out.push(`ชื่อ: ${changes.name.from} → ${changes.name.to}`);
  if (changes.type) out.push(`ประเภท: ${orNone(changes.type.from)} → ${orNone(changes.type.to)}`);
  if (changes.status?.to === 'use') out.push('เปิดใช้งานกลับ');
  return out.join(' · ');
}

export function templateImportNote(s: { deactivate: number; newModels: string[]; newTypes: string[] }, done: boolean): string {
  const out: string[] = [];
  if (s.deactivate) out.push(`${done ? 'ปิดใช้งานแล้ว' : 'จะปิดใช้งาน'} ${s.deactivate} จุดที่ไม่มีในไฟล์`);
  if (s.newModels.length) out.push(`${done ? 'สร้างรุ่นใหม่แล้ว' : 'จะสร้างรุ่นใหม่'} ${s.newModels.length} รุ่น: ${s.newModels.join(', ')}`);
  if (s.newTypes.length) out.push(`${done ? 'สร้างประเภทใหม่แล้ว' : 'จะสร้างประเภทใหม่'} ${s.newTypes.length} ประเภท: ${s.newTypes.join(', ')}`);
  return out.join(' · ');
}

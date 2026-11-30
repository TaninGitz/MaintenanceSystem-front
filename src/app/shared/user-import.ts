// Import users from Excel (B12c) — display helpers for the import modal. Every rule is the API's
// (utils/userImport); rows come back with status new / skip / error and a Thai message.
export type ImportStatus = 'new' | 'skip' | 'error';
export interface ImportRow {
  row: number;
  employeeCode: string;
  name: string;
  departmentCode: string | null;
  roles: string[];
  cardNo: string | null;
  cardPadded: boolean;
  status: ImportStatus;
  message: string;
}
export interface ImportSummary {
  total: number;
  new: number;
  skip: number;
  error: number;
}

// done = after the real import: 'new' rows were created, 'error' rows were left out.
export function importRowBadge(status: ImportStatus, done: boolean): { label: string; cls: string } {
  if (status === 'new') return { label: done ? 'นำเข้าแล้ว' : 'ใหม่', cls: 'bg-success-tint text-success-ink' };
  if (status === 'skip') return { label: 'ข้าม', cls: 'bg-neutral-tint text-neutral-ink' };
  return { label: done ? 'ไม่ได้นำเข้า' : 'ผิด', cls: 'bg-danger-tint text-danger' };
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// The one-time password file rides in the JSON response as base64 (never stored on the server).
export function base64ToBlob(b64: string, type = XLSX): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

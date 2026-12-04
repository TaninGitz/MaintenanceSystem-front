// Machine helpers (B4a). The QR printed on a machine is a plain URL so a phone's own
// camera opens the request form for that machine (user decision). `origin` is where the
// app is served when the label is printed (window.location.origin + base href).

export function machineQrUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/r/${encodeURIComponent(code)}`;
}

interface LineRef {
  id: number;
  code: string;
  name: string;
}

const byCode = new Intl.Collator('en', { numeric: true }).compare;

/** Machines grouped under their line — lines and machines in natural code order (A2 < A10). */
export function groupByLine<M extends { code: string; line: LineRef }>(machines: M[]): { line: LineRef; machines: M[] }[] {
  const groups = new Map<number, { line: LineRef; machines: M[] }>();
  for (const m of machines) {
    const g = groups.get(m.line.id) ?? { line: m.line, machines: [] };
    g.machines.push(m);
    groups.set(m.line.id, g);
  }
  return [...groups.values()]
    .sort((a, b) => byCode(a.line.code, b.line.code))
    .map((g) => ({ ...g, machines: [...g.machines].sort((a, b) => byCode(a.code, b.code)) }));
}

// รุ่นเครื่อง (B14a) — the machine form's dropdown: active models, plus the machine's own model
// when it was deactivated since (the API lets a machine keep it).
export interface ModelRef {
  id: number;
  name: string;
  status: string;
}
export function modelOptions(active: ModelRef[], current: ModelRef | null): { id: number; label: string }[] {
  const opts = active.map((m) => ({ id: m.id, label: m.name }));
  if (current && !active.some((m) => m.id === current.id)) opts.unshift({ id: current.id, label: `${current.name} (ปิดใช้งาน)` });
  return opts;
}

// B32 (user 2026-12-04) เหตุผลปิดใช้งาน — same codes/labels as API utils/machineStatus (the API validates).
export const DEACTIVATE_REASONS: { code: string; label: string }[] = [
  { code: 'RETIRED', label: 'ปลดระวาง / ขาย / ทิ้ง' },
  { code: 'MAJOR_REPAIR', label: 'ชำรุด รอซ่อมใหญ่' },
  { code: 'RELOCATED', label: 'ย้ายออก / โอนไปที่อื่น' },
  { code: 'IDLE', label: 'หยุดใช้ชั่วคราว' },
  { code: 'OTHER', label: 'อื่นๆ' },
];
export const REASON_TEXT_MAX = 200;

export function deactivateReasonLabel(code: string | null | undefined): string {
  return DEACTIVATE_REASONS.find((r) => r.code === code)?.label ?? '';
}

export interface InactiveReason {
  reasonCode: string | null;
  reasonText: string | null;
}

/** "หมวด · รายละเอียด"; no row (deactivated before B32) → "ไม่ระบุเหตุผล". */
export function inactiveReasonText(r: InactiveReason | null | undefined): string {
  if (!r) return 'ไม่ระบุเหตุผล';
  return [deactivateReasonLabel(r.reasonCode), r.reasonText].filter(Boolean).join(' · ') || 'ไม่ระบุเหตุผล';
}

/** Message for what's missing in the deactivate form, or null when it can be sent. */
export function deactivateReasonMissing(code: string, text: string): string | null {
  if (!code) return 'กรุณาเลือกเหตุผลที่ปิดใช้งาน';
  const t = text.trim();
  if (t.length > REASON_TEXT_MAX) return `รายละเอียดยาวเกิน ${REASON_TEXT_MAX} ตัวอักษร`;
  if (code === 'OTHER' && !t) return 'เลือก "อื่นๆ" ต้องใส่รายละเอียด';
  return null;
}

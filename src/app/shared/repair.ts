// Repair request display helpers (B6b). Rules (who may do what) come from the API's
// allowedActions — this file only labels and formats. Times shown/entered in Asia/Bangkok.
import { TreeNode, treeRows } from './component-tree';
import { formatDMY } from './date-format';
import { repairStatusBadge } from './status-badge';

export const IMPACTS = [
  { key: 'LINE_STOP', label: 'เครื่องหยุด (Line stop)', hint: 'ไลน์หยุดผลิต — นับเป็น Downtime' },
  { key: 'ABNORMAL', label: 'เดินได้แต่ผิดปกติ', hint: 'ยังผลิตได้' },
  { key: 'QUALITY', label: 'กระทบคุณภาพ', hint: 'ชิ้นงานเสีย / ไม่ได้สเปก' },
  { key: 'MODIFY', label: 'Job modify (ติดตั้ง/ดัดแปลง)', hint: 'ให้ MM ติดตั้งอุปกรณ์เสริม — ไม่คิด Breakdown' },
] as const;

export function impactLabel(key: string): string {
  return IMPACTS.find((i) => i.key === key)?.label ?? key;
}

// New request form: the first missing field's message ('' = ready). The API checks again
// (utils/repairFlow.validateReport). A Job modify (B30) has no stop time / symptom but needs the detail.
export function reportMissing(f: { hasMachine: boolean; impact: string | null; stoppedAt: string | null; hasSymptom: boolean; detail: string }): string {
  if (!f.hasMachine) return 'กรุณาเลือกเครื่องจักร';
  if (!f.impact) return 'กรุณาเลือกผลกระทบ';
  if (f.impact === 'MODIFY') return f.detail.trim() ? '' : 'กรุณาระบุรายละเอียดงานที่ต้องการให้ทำ';
  if (!f.stoppedAt) return 'กรุณาระบุวันที่ (DD/MMM/YYYY) และเวลาเครื่องหยุด (HH:mm แบบ 24 ชม.)';
  if (!f.hasSymptom) return 'กรุณาเลือกอาการ หรือพิมพ์ในช่องอื่นๆ';
  return '';
}

// Done form values → API fields (utils/repairFlow.validateDone). -1 = "อื่นๆ" (typed text).
// A Job modify (B30) sends only the component (optional) and "สิ่งที่ทำ" (kept in actionOther).
export function doneFieldsOf(
  v: { actualComponentId: number | null; causeCodeId: number | null; causeOther: string; actionCodeId: number | null; actionOther: string; prevention: string },
  impact: string,
) {
  if (impact === 'MODIFY') return { actualComponentId: v.actualComponentId, causeCodeId: null, causeOther: null, actionCodeId: null, actionOther: v.actionOther, prevention: '' };
  const other = -1;
  return {
    actualComponentId: v.actualComponentId,
    causeCodeId: v.causeCodeId === other ? null : v.causeCodeId,
    causeOther: v.causeCodeId === other ? v.causeOther : null,
    actionCodeId: v.actionCodeId === other ? null : v.actionCodeId,
    actionOther: v.actionCodeId === other ? v.actionOther : null,
    prevention: v.prevention,
  };
}

// What the request is about, for lists / cards: the symptom, or for a Job modify (B30, no symptom)
// its detail.
export function symptomText(r: { impact: string; symptomCode?: { name: string } | null; symptomOther?: string | null; detail?: string | null }): string {
  if (r.symptomCode?.name || r.symptomOther) return r.symptomCode?.name || r.symptomOther || '';
  if (r.impact !== 'MODIFY') return '';
  return r.detail ? `Job modify: ${r.detail}` : 'Job modify';
}

export const PRIORITY_OPTIONS = [
  { key: 'URGENT', label: 'ด่วน' },
  { key: 'HIGH', label: 'สูง' },
  { key: 'NORMAL', label: 'ปกติ' },
];

export const ACTION_LABELS: Record<string, string> = {
  claim: 'รับงาน',
  assign: 'มอบหมายช่าง',
  start: 'เริ่มซ่อม',
  hold: 'รออะไหล่ / ผู้รับเหมา',
  resume: 'ซ่อมต่อ',
  done: 'ซ่อมเสร็จ',
  confirm: 'ยืนยันรับเครื่อง',
  rework: 'ตีกลับ',
  cancel: 'ยกเลิกใบแจ้ง',
  editDone: 'แก้ข้อมูลซ่อม',
  priority: 'ปรับ Priority',
  join: 'เข้าร่วมงาน',
  addHelper: 'เพิ่มผู้ช่วย',
  removeHelper: 'เอาผู้ช่วยออก',
  leave: 'ออกจากงาน',
  startWork: 'เริ่มทำ (จับเวลา)',
  stopWork: 'หยุดทำ',
};

// B7 team / time actions — shown in the "ช่างในงาน" card, not the top action bar.
export const TEAM_ACTIONS = ['join', 'addHelper', 'removeHelper', 'leave', 'startWork', 'stopWork'] as const;

export interface TeamMember {
  user: { id: number; name: string; employeeCode?: string };
  role: 'PRIMARY' | 'HELPER' | null; // null = left the job
  active: boolean;
  working: boolean;
  manMin: number;
}

export function memberRole(m: Pick<TeamMember, 'role' | 'active'>): { label: string; cls: string } {
  if (!m.active) return { label: 'ออกจากงานแล้ว', cls: 'bg-neutral-tint text-neutral-ink' };
  return m.role === 'PRIMARY' ? { label: 'ช่างหลัก', cls: 'bg-primary-tint text-primary' } : { label: 'ผู้ช่วย', cls: 'bg-soft text-ink' };
}

// Actions that open my WorkLog stop my work on another request (spec §7) — warn first.
const OPENS_WORK = ['start', 'resume', 'startWork'];
export function switchWarning(action: string, myActiveWork: { requestId: number; code: string } | null, requestId: number): string | null {
  if (!OPENS_WORK.includes(action) || !myActiveWork || myActiveWork.requestId === requestId) return null;
  return `คุณกำลังทำ ${myActiveWork.code} อยู่ — ระบบจะหยุดเวลาของงานนั้นแล้วเริ่มนับงานนี้`;
}

// Photo viewer (user 2026-11-30): ‹ › wrap around; n = number of photos.
export function stepIndex(i: number, delta: number, n: number): number {
  return n > 0 ? (((i + delta) % n) + n) % n : 0;
}
export function photoStageLabel(stage: string): string {
  return stage === 'DONE' ? 'หลังซ่อม' : 'ตอนแจ้ง';
}

// I'm on the team of a job that still needs work — read from the API's allowedActions (a
// member always has one of these; a leader who is not in the job has none). B8a job page.
const MEMBER_ACTIONS = ['start', 'startWork', 'stopWork', 'resume', 'leave', 'hold', 'done'];
export function isOnJob(status: string, allowedActions: string[]): boolean {
  return ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'REWORK'].includes(status) && allowedActions.some((a) => MEMBER_ACTIONS.includes(a));
}

// Queue card: how long the request has been waiting (spec §7 queue).
export function waitLabel(reportedAt: string, now: number): string {
  return `รอ ${minutesLabel(Math.max(0, Math.floor((now - Date.parse(reportedAt)) / 60000)))}`;
}

// ---- Detail page timing + history (B9b). The API computes them (utils/repairTimeline); these
// only label, colour and size them. ----
const SEGMENT: Record<string, { label: string; cls: string }> = {
  before_report: { label: 'หยุด→แจ้ง', cls: 'bg-seg-report' },
  waiting: { label: 'รอช่าง', cls: 'bg-seg-wait' },
  repair: { label: 'ซ่อม', cls: 'bg-seg-repair' },
  hold: { label: 'รออะไหล่', cls: 'bg-seg-hold' },
  returned: { label: 'รอยืนยัน / ตีกลับ', cls: 'bg-seg-returned' },
};
export function segmentStyle(kind: string): { label: string; cls: string } {
  return SEGMENT[kind] ?? { label: kind, cls: 'bg-line' };
}

// Bar widths in % of the whole span (real time), rounded to 0.1 — the last one takes the rest.
export function segmentWidths(segments: { from: string; to: string }[]): number[] {
  const span = segments.reduce((a, s) => a + (Date.parse(s.to) - Date.parse(s.from)), 0);
  if (!span) return segments.map(() => 0);
  const w = segments.map((s) => Math.round(((Date.parse(s.to) - Date.parse(s.from)) / span) * 1000) / 10);
  if (w.length) w[w.length - 1] = Math.round((100 - w.slice(0, -1).reduce((a, b) => a + b, 0)) * 10) / 10;
  return w;
}

// Legend: one row per kind (first-appearance order), minutes summed — the bar stays sequential.
export function segmentTotals(segments: { kind: string; minutes: number }[]): { kind: string; minutes: number }[] {
  const out: { kind: string; minutes: number }[] = [];
  for (const s of segments) {
    const row = out.find((o) => o.kind === s.kind);
    if (row) row.minutes += s.minutes;
    else out.push({ kind: s.kind, minutes: s.minutes });
  }
  return out;
}

type Person = { id: number; name: string } | null | undefined;
export interface TimelineEvent {
  kind: string;
  at: string;
  backdatedMin?: number;
  toStatus?: string;
  actor?: Person;
  note?: string | null;
  downtimeEnd?: boolean;
  user?: Person;
  by?: Person;
  from?: Person;
  keptAsHelper?: boolean;
}
export function timelineText(e: TimelineEvent): { title: string; detail: string } {
  switch (e.kind) {
    case 'stopped':
      return { title: 'เครื่องหยุด', detail: e.backdatedMin ? `ผู้แจ้งแก้ย้อนหลัง ${e.backdatedMin} นาที` : '' };
    case 'status':
      return { title: repairStatusBadge(e.toStatus).label, detail: e.actor?.name ?? 'ระบบ' };
    case 'helper':
      return { title: 'เพิ่มผู้ช่วย', detail: e.by ? `${e.user?.name} · เพิ่มโดย ${e.by.name}` : `${e.user?.name} เข้าร่วมเอง` };
    case 'primary':
      return { title: 'เปลี่ยนช่างหลัก', detail: `${e.from?.name ?? '—'} → ${e.user?.name}${e.keptAsHelper ? ' (คนเดิมอยู่ต่อเป็นผู้ช่วย)' : ''} · โดย ${e.by?.name ?? '—'}` };
    case 'left':
      return { title: 'ออกจากงาน', detail: e.user?.name ?? '' };
    default:
      return { title: e.kind, detail: '' };
  }
}

// Board card time line (B9): what a leader needs at a glance per column.
const PRIORITY_TH: Record<string, string> = { URGENT: 'ด่วน', HIGH: 'สูง', NORMAL: 'ปกติ' };
const hhmmBkk = (iso: string) => new Date(Date.parse(iso) + BKK_MS).toISOString().slice(11, 16);
export function boardCardMeta(
  c: { status: string; impact: string; priority: string; reportedAt: string; stoppedAt: string; lastDoneAt: string | null; reworkCount: number },
  now: number,
): string {
  if (c.status === 'DONE') return `เสร็จ ${c.lastDoneAt ? hhmmBkk(c.lastDoneAt) : '—'}${c.reworkCount ? ` · ตีกลับ ${c.reworkCount} ครั้ง` : ''}`;
  if (c.impact === 'LINE_STOP') return `เครื่องหยุด · ${minutesLabel(Math.max(0, Math.floor((now - Date.parse(c.stoppedAt)) / 60000)))}`;
  const p = PRIORITY_TH[c.priority] ?? c.priority;
  return c.status === 'OPEN' ? `${p} · ${waitLabel(c.reportedAt, now)}` : `${p} · แจ้ง ${hhmmBkk(c.reportedAt)}`;
}

// Line screen machine tile (B8b) — status comes from the API (utils/lineBoard.machineStatus);
// this only labels and colours it. Line stop is always red (spec §10).
const TILE: Record<string, { label: string; cls: string }> = {
  STOPPED: { label: 'หยุด', cls: 'bg-danger text-white' },
  ABNORMAL: { label: 'ผิดปกติ', cls: 'bg-warn-tint text-warn-ink' },
  MODIFY: { label: 'Job modify', cls: 'bg-soft text-ink' }, // B30 — installing accessories, machine is fine
  WAIT_CONFIRM: { label: 'รอยืนยัน', cls: 'bg-primary-tint text-primary' },
  RUNNING: { label: 'เดินปกติ', cls: 'bg-success-tint text-success-ink' },
};
export function machineTile(status: string, onHold: boolean): { label: string; cls: string } {
  const t = TILE[status] ?? { label: status, cls: 'bg-soft text-ink' };
  return onHold ? { ...t, label: `${t.label} · รออะไหล่` } : t;
}

// Technicians who can be added as a helper = not currently in the job.
export function helperChoices<T extends { id: number }>(technicians: T[], team: { user: { id: number }; active: boolean }[]): T[] {
  const inJob = new Set(team.filter((m) => m.active).map((m) => m.user.id));
  return technicians.filter((t) => !inJob.has(t.id));
}

export function minutesLabel(min: number | null | undefined): string {
  if (min == null) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} นาที`;
  return m ? `${h} ชม. ${m} นาที` : `${h} ชม.`;
}

const BKK_MS = 7 * 3600 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

// <input type="datetime-local"> value in Bangkok time, independent of the device timezone.
export function toLocalInput(d: Date): string {
  return new Date(d.getTime() + BKK_MS).toISOString().slice(0, 16);
}

export function fromLocalInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const t = Date.parse(`${v}:00+07:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

// DD/MMM/YYYY HH:mm in Bangkok time (user 2026-11-20).
export function showDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const l = new Date(new Date(iso).getTime() + BKK_MS).toISOString();
  return `${formatDMY(l.slice(0, 10))} ${l.slice(11, 16)}`;
}

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export interface ComponentNode extends TreeNode {
  componentTypeId: number | null;
}

// Active components as "parent › child" labels, depth-first (same order as the tree view).
export function componentPaths(nodes: ComponentNode[]): { id: number; label: string; componentTypeId: number | null }[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const path = (n: ComponentNode): string => {
    const p = n.parentId != null ? byId.get(n.parentId) : undefined;
    return p ? `${path(p)} › ${n.name}` : n.name;
  };
  return treeRows(nodes, { collapsed: new Set(), showInactive: false }).map((r) => ({
    id: r.node.id,
    label: path(r.node),
    componentTypeId: r.node.componentTypeId,
  }));
}

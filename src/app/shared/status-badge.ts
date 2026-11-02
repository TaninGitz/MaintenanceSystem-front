// Single source of truth for status / priority badge label + colour, so every page shows
// the same colours (spec §10 "แยกสีสถานะให้ชัดและใช้เหมือนกันทุกหน้า"). Colours are the
// mockup tokens declared in styles.css @theme — see ARCHITECTURE §5.1.
// Spec: shared/status-badge.spec.ts

export interface Badge {
  label: string;
  cls: string;
}

// spec §6.1 — String codes, not a Prisma enum (GUIDE §5).
export const REPAIR_STATUSES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'DONE',
  'REWORK',
  'CLOSED',
  'CANCELLED',
] as const;
export type RepairStatus = (typeof REPAIR_STATUSES)[number];

const NEUTRAL = 'bg-neutral-tint text-neutral-ink';

const STATUS_BADGES: Record<RepairStatus, Badge> = {
  OPEN: { label: 'รอรับเรื่อง', cls: 'bg-primary-tint text-primary' },
  // not in the mockup — same family as OPEN but solid, to read as "picked up"
  ASSIGNED: { label: 'รับเรื่องแล้ว', cls: 'bg-primary text-white' },
  IN_PROGRESS: { label: 'กำลังซ่อม', cls: 'bg-warn-tint text-warn-ink' },
  ON_HOLD: { label: 'รออะไหล่', cls: 'bg-hold-tint text-hold-ink' },
  DONE: { label: 'รอยืนยัน', cls: 'bg-success-tint text-success-ink' },
  REWORK: { label: 'ตีกลับ', cls: 'bg-danger-tint text-danger' },
  CLOSED: { label: 'ปิดงาน', cls: NEUTRAL },
  CANCELLED: { label: 'ยกเลิก', cls: `${NEUTRAL} line-through` },
};

export function repairStatusBadge(status: string | null | undefined): Badge {
  if (!status) return { label: '-', cls: NEUTRAL };
  return STATUS_BADGES[status as RepairStatus] ?? { label: status, cls: NEUTRAL };
}

// Priority levels are the spec §15 #5 proposal (ปกติ / สูง / ด่วน) — still open.
// A line-stop job is always shown as "หยุด" in red (spec §10: งานเครื่องหยุดใช้สีแดงเสมอ).
const PRIORITY_BADGES: Record<string, Badge> = {
  URGENT: { label: 'ด่วน', cls: 'bg-danger-tint text-danger' },
  HIGH: { label: 'สูง', cls: 'bg-warn-tint text-warn-ink' },
  NORMAL: { label: 'ปกติ', cls: NEUTRAL },
};

export function priorityBadge(priority: string | null | undefined, lineStop: boolean): Badge {
  if (lineStop) return { label: 'หยุด', cls: 'bg-danger-tint text-danger' };
  return PRIORITY_BADGES[priority ?? ''] ?? PRIORITY_BADGES['NORMAL'];
}

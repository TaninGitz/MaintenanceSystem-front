// Board technician panel (user 2026-12-04): a coloured dot on each technician + a legend.
// Only from what the board API already sends — `working` (a timer running now) and `holding` (jobs in hand).
export type TechStatusKey = 'working' | 'holding' | 'free';

export interface TechStatus {
  key: TechStatusKey;
  label: string; // short — the legend stays on one row in the narrow panel (user)
  hint: string; // full meaning — tooltip
  dot: string; // Tailwind bg class (token colours, styles.css)
}

// Legend order = most busy first
export const TECH_STATUSES: readonly TechStatus[] = [
  { key: 'working', label: 'กำลังทำ', hint: 'กำลังทำ — จับเวลาอยู่', dot: 'bg-success-dot' },
  { key: 'holding', label: 'ถืองาน', hint: 'ถืองาน — ยังไม่จับเวลา / พักอยู่', dot: 'bg-seg-wait' },
  { key: 'free', label: 'ว่าง', hint: 'ว่าง — รับงานได้', dot: 'bg-muted/50' }, // line-strong vanished on the grey avatar
];

const BY_KEY = Object.fromEntries(TECH_STATUSES.map((s) => [s.key, s])) as Record<TechStatusKey, TechStatus>;

export function techStatus(t: { holding: number; working: unknown }): TechStatus {
  if (t.working) return BY_KEY.working; // a helper's timer counts too, whatever `holding` says
  return t.holding > 0 ? BY_KEY.holding : BY_KEY.free;
}

// Tap a legend status → only those technicians (user 2026-12-04). null = everyone (ล้าง).
export function filterByTechStatus<T extends { holding: number; working: unknown }>(list: T[], key: TechStatusKey | null): T[] {
  return key ? list.filter((t) => techStatus(t).key === key) : list;
}

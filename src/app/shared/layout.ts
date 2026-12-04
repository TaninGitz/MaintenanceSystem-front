// B34 (user 2026-12-04) ผังโรงงาน — grid math for the layout page. Positions/sizes are whole cells
// on a fixed 96×54 (16:9) grid, stored by the API (utils/layout, which validates the same limits);
// the page scales the grid to the screen with percentages.
export const GRID = { W: 96, H: 54 };
export type ItemType = 'MACHINE' | 'ZONE' | 'TEXT';
export const MIN: Record<ItemType, { w: number; h: number }> = { MACHINE: { w: 3, h: 2 }, ZONE: { w: 2, h: 2 }, TEXT: { w: 2, h: 1 } };
const DEFAULT: Record<ItemType, { w: number; h: number }> = { MACHINE: { w: 6, h: 4 }, ZONE: { w: 20, h: 12 }, TEXT: { w: 10, h: 2 } };
export const LABEL_MAX = 50;

// same keys as API utils/layout.ZONE_COLORS
export const ZONE_COLORS = [
  { key: 'blue', label: 'ฟ้า', cls: 'bg-primary-tint border-primary/30 text-primary' },
  { key: 'green', label: 'เขียว', cls: 'bg-success-tint border-success/30 text-success-ink' },
  { key: 'amber', label: 'เหลือง', cls: 'bg-warn-tint border-warn-ink/30 text-warn-ink' },
  { key: 'red', label: 'แดง', cls: 'bg-danger-tint border-danger/30 text-danger' },
  { key: 'gray', label: 'เทา', cls: 'bg-neutral-tint border-line text-neutral-ink' },
];
export const zoneColor = (key: string) => ZONE_COLORS.find((c) => c.key === key) ?? ZONE_COLORS[ZONE_COLORS.length - 1];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const fmt = (v: number) => `${+v.toFixed(4)}%`;

export function pct(b: Box) {
  return { left: fmt((b.x / GRID.W) * 100), top: fmt((b.y / GRID.H) * 100), width: fmt((b.w / GRID.W) * 100), height: fmt((b.h / GRID.H) * 100) };
}

/** Pointer distance in px → whole cells (canvas `sizePx` wide/high spans `cells`). */
export function cellsFromPx(px: number, sizePx: number, cells: number): number {
  return sizePx > 0 ? Math.round((px / sizePx) * cells) || 0 : 0;
}

export function moveTo(b: Box, x: number, y: number): Box {
  return { x: clamp(x, 0, GRID.W - b.w), y: clamp(y, 0, GRID.H - b.h), w: b.w, h: b.h };
}

export function resizeTo(b: Box, w: number, h: number, type: ItemType): Box {
  return { x: b.x, y: b.y, w: clamp(w, MIN[type].w, GRID.W - b.x), h: clamp(h, MIN[type].h, GRID.H - b.y) };
}

export function defaultBox(type: ItemType, x: number, y: number): Box {
  return moveTo({ x: 0, y: 0, ...DEFAULT[type] }, x, y);
}

export function unplacedMachines<M extends { id: number }>(machines: M[], items: { type: string; machineId?: number }[]): M[] {
  const placed = new Set(items.filter((i) => i.type === 'MACHINE').map((i) => i.machineId));
  return machines.filter((m) => !placed.has(m.id));
}

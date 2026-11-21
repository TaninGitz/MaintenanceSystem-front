// In-app notification helpers (B10, spec §9). Pure — the polling lives in NotificationService.

export interface Note {
  id: number;
  requestId: number | null;
  type: string;
  title: string;
  body: string | null;
  sound: boolean;
  readAt: string | null;
  createdAt: string;
}

// Bell list: newly polled ones on top (newest first), no duplicates, at most `max`.
export function mergeNotifications(list: Note[], fresh: Note[], max: number): Note[] {
  const seen = new Set(list.map((n) => n.id));
  const added = fresh.filter((n) => !seen.has(n.id)).sort((a, b) => b.id - a.id);
  return [...added, ...list].slice(0, max);
}

// One toast per poll, however many arrived.
export function toastFor(fresh: Note[]): { title: string; text: string } | null {
  if (!fresh.length) return null;
  if (fresh.length === 1) return { title: fresh[0].title, text: fresh[0].body ?? '' };
  const newest = fresh.reduce((a, b) => (b.id > a.id ? b : a));
  return { title: `แจ้งเตือนใหม่ ${fresh.length} รายการ`, text: newest.title };
}

export const needsBeep = (fresh: Note[], soundOn: boolean) => soundOn && fresh.some((n) => n.sound);

// Bell list time, DD/MMM HH:mm Bangkok — kept here (not shared/repair) so the app shell stays small.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function noteTime(iso: string): string {
  const l = new Date(Date.parse(iso) + 7 * 3600 * 1000).toISOString();
  return `${l.slice(8, 10)}/${MONTHS[Number(l.slice(5, 7)) - 1]} ${l.slice(11, 16)}`;
}

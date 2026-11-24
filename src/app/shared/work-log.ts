import { parseHHmm } from './date-format';
import { fromLocalInput, toLocalInput } from './repair';

// B7c time blocks of a repair (forgotten "stop" → auto-cut / shortened by a leader). Display only —
// what may be edited and how (shorten only) is decided by the API (utils/workLogEdit).
export interface WorkLog {
  id: number;
  userId: number;
  startedAt: string;
  endedAt: string | null;
  autoCut: boolean;
  editedAt: string | null;
  editNote: string | null;
  editedByName: string | null;
}

export interface WorkLogRow extends WorkLog {
  name: string;
  minutes: number;
  open: boolean;
  badges: { label: string; cls: string }[];
  editInfo: string | null;
}

export function workLogRows(logs: WorkLog[], team: { user: { id: number; name: string } }[], now: number): WorkLogRow[] {
  const names = new Map(team.map((m) => [m.user.id, m.user.name]));
  return [...logs]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .map((l) => {
      const end = l.endedAt ? Date.parse(l.endedAt) : now;
      const badges = [];
      if (l.autoCut) badges.push({ label: 'ตัดอัตโนมัติ', cls: 'bg-hold-tint text-hold-ink' });
      if (l.editedAt) badges.push({ label: 'แก้ไขแล้ว', cls: 'bg-soft text-muted' });
      return {
        ...l,
        name: names.get(l.userId) ?? `#${l.userId}`,
        minutes: Math.max(0, Math.floor((end - Date.parse(l.startedAt)) / 60000)),
        open: !l.endedAt,
        badges,
        editInfo: l.editedAt ? `แก้โดย ${l.editedByName ?? '—'}${l.editNote ? ' · ' + l.editNote : ''}` : null,
      };
    });
}

// Edit form prefill: current end (or now for an open log), Bangkok date + HH:mm.
export function endEditDefault(log: Pick<WorkLog, 'endedAt'>, now: Date): { date: string; time: string } {
  const v = toLocalInput(log.endedAt ? new Date(log.endedAt) : now);
  return { date: v.slice(0, 10), time: v.slice(11, 16) };
}

export function endEditIso(date: string | null, time: string): string | null {
  const t = parseHHmm(time);
  return date && t ? fromLocalInput(`${date}T${t}`) : null;
}

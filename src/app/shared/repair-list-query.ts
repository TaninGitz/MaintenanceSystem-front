// Repair list filters ↔ URL query (user 2026-11-21: Back from a request returns to the tab and
// filters you were on). Defaults are left out of the URL so plain /app/repairs stays clean.

export interface ListState {
  filter: string; // status tab key
  q: string;
  mine: boolean;
  from: string | null; // YYYY-MM-DD
  to: string | null;
  impact: string;
  lineId: string;
  departmentId: string;
}

// Status tabs of the list page (also used by the home page's summary tiles, B16).
export const LIST_TABS = [
  { key: 'active', label: 'ยังไม่ปิด', statuses: 'OPEN,ASSIGNED,IN_PROGRESS,ON_HOLD,DONE,REWORK' },
  { key: 'open', label: 'รอรับเรื่อง', statuses: 'OPEN' },
  { key: 'working', label: 'กำลังซ่อม', statuses: 'ASSIGNED,IN_PROGRESS,ON_HOLD,REWORK' },
  { key: 'done', label: 'รอยืนยัน', statuses: 'DONE' },
  { key: 'closed', label: 'ปิด / ยกเลิก', statuses: 'CLOSED,CANCELLED' },
  { key: 'all', label: 'ทั้งหมด', statuses: '' },
];

export const DEFAULT_LIST: ListState = { filter: 'active', q: '', mine: false, from: null, to: null, impact: '', lineId: '', departmentId: '' };

// null = remove the key (Router merges/removes with queryParamsHandling: '' + replaceUrl)
export function listStateToQuery(s: ListState): Record<string, string | null> {
  const v = (x: string | null | undefined) => (x && x.trim() ? x.trim() : null);
  return {
    tab: s.filter !== DEFAULT_LIST.filter ? s.filter : null,
    q: v(s.q),
    mine: s.mine ? '1' : null,
    from: v(s.from),
    to: v(s.to),
    impact: v(s.impact),
    line: v(s.lineId),
    dept: v(s.departmentId),
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function listStateFromQuery(p: { get(key: string): string | null }, tabs: string[]): ListState {
  const tab = p.get('tab');
  const day = (k: string) => (DAY.test(p.get(k) ?? '') ? p.get(k) : null);
  const id = (k: string) => (/^\d+$/.test(p.get(k) ?? '') ? p.get(k)! : '');
  return {
    filter: tab && tabs.includes(tab) ? tab : DEFAULT_LIST.filter,
    q: p.get('q') ?? '',
    mine: p.get('mine') === '1',
    from: day('from'),
    to: day('to'),
    impact: p.get('impact') ?? '',
    lineId: id('line'),
    departmentId: id('dept'),
  };
}

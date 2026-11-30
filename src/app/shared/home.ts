// Home page (B16): summary tiles + "my open requests" are list-page filters, so a tile's count
// (GET /api/repair/list, scoped by the API to what the user may see) and its link (/app/repairs
// with the same filters) always agree with what the list shows.
import { DEFAULT_LIST, LIST_TABS, ListState, listStateToQuery } from './repair-list-query';
import { NavLink } from './nav-links';

export interface HomeTile {
  key: string;
  label: string;
  hint: string;
  tone: string; // number colour
  state: Partial<ListState>;
}

export const HOME_TILES: HomeTile[] = [
  { key: 'stopped', label: 'เครื่องหยุดตอนนี้', hint: 'Line stop ที่ยังไม่ปิด', tone: 'text-danger', state: { filter: 'active', impact: 'LINE_STOP' } },
  { key: 'active', label: 'งานค้าง', hint: 'ใบที่ยังไม่ปิดทั้งหมด', tone: 'text-ink', state: { filter: 'active' } },
  { key: 'done', label: 'รอยืนยันรับเครื่อง', hint: 'ช่างซ่อมเสร็จ รอผู้แจ้งยืนยัน', tone: 'text-primary', state: { filter: 'done' } },
];

export const MY_OPEN: Partial<ListState> = { filter: 'active', mine: true };

// API query params for GET /api/repair/list.
export function listParams(s: Partial<ListState>): Record<string, string> {
  const st = { ...DEFAULT_LIST, ...s };
  const out: Record<string, string> = {};
  const statuses = LIST_TABS.find((t) => t.key === st.filter)?.statuses ?? '';
  if (statuses) out['status'] = statuses;
  if (st.impact) out['impact'] = st.impact;
  if (st.mine) out['mine'] = '1';
  return out;
}

// Query params for the list page link (the list page's own URL format, defaults left out).
export function listQuery(s: Partial<ListState>): Record<string, string> {
  const q = listStateToQuery({ ...DEFAULT_LIST, ...s });
  return Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => e[1] != null));
}

// Quick links to the day-to-day screens (nav links marked showOnHome), not home itself.
export function homeShortcuts(links: NavLink[]): NavLink[] {
  return links.filter((l) => l.showOnHome && l.path !== '/app/home');
}

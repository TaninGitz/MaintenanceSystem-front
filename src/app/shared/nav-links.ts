import { IconName } from './icon/icon.component';

export interface NavLink {
  path: string;
  label: string;
  labelTh?: string;
  // undefined/'' = visible to any authenticated user. Otherwise the link only shows when
  // auth.hasPermission(permission) is true.
  permission?: string;
  icon: IconName;
  // Mark day-to-day "operational" links (things you do: dashboards, queues) so a Home page
  // can surface them as quick-link tiles while master-data setup screens stay nav-only.
  showOnHome?: boolean;
}
export interface NavGroup {
  key: string;
  label: string;
  links: NavLink[];
}

// Single source of truth for the app's module list — consume it from the layout nav (and,
// if you add one, a Home page's quick-link tiles) so a feature is declared once and both
// places pick it up. Replace the Example entry with your real features.
export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'main',
    label: 'เมนู',
    links: [
      { path: '/app/example', label: 'Examples', labelTh: 'ตัวอย่าง', icon: 'folder', showOnHome: true },
      { path: '/app/audit-log', label: 'Audit Log', labelTh: 'ประวัติการเปลี่ยนแปลง', permission: 'audit.view', icon: 'history' },
    ],
  },
];

// Flatten to just the links the given actor may see (permission-gated). `auth` is anything
// with hasPermission(code): boolean — pass your AuthService.
export function visibleNavLinks(auth: { hasPermission(code: string): boolean }): NavLink[] {
  return NAV_GROUPS.flatMap((g) => g.links).filter((l) => !l.permission || auth.hasPermission(l.permission));
}

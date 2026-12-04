import { IconName } from './icon/icon.component';

export interface NavLink {
  path: string;
  label: string;
  labelTh?: string;
  // undefined/'' = visible to any authenticated user. Otherwise the link only shows when
  // auth.hasPermission(permission) is true — for an array, when ANY of them is held.
  permission?: string | string[];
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
// places pick it up.
export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'main',
    label: 'เมนู',
    links: [
      { path: '/app/home', label: 'Home', labelTh: 'หน้าหลัก', icon: 'home' },
      { path: '/app/board', label: 'Board', labelTh: 'บอร์ดงานซ่อม', permission: 'repair.assign', icon: 'folder', showOnHome: true },
      { path: '/app/line', label: 'Line', labelTh: 'หน้าไลน์', permission: 'repair.view.dept', icon: 'dashboard', showOnHome: true },
      // B34 — every signed-in user (machine statuses only; request details keep their own scope)
      { path: '/app/layout', label: 'Layout', labelTh: 'ผังโรงงาน', icon: 'map', showOnHome: true },
      { path: '/app/queue', label: 'Queue', labelTh: 'คิวงานช่าง', permission: 'repair.work', icon: 'play', showOnHome: true },
      // B6b list / form / detail
      { path: '/app/repairs', label: 'Repairs', labelTh: 'ใบแจ้งซ่อม', permission: ['repair.create', 'repair.view.dept', 'repair.view.all'], icon: 'wrench', showOnHome: true },
      // B11 — REQ / REQ_LEAD see their department's (report.view.dept), maintenance + ADMIN everything
      { path: '/app/report', label: 'Report', labelTh: 'รายงาน / KPI', permission: ['report.view.dept', 'report.view.all'], icon: 'chart', showOnHome: true },
      // แผนก = user.manage (ADMIN), ไลน์ = master.manage (SUP+ADMIN) — either opens the page (B3).
      { path: '/app/master', label: 'Master data', permission: ['user.manage', 'master.manage'], icon: 'building' },
      // B12a — ADMIN only (user.manage)
      { path: '/app/users', label: 'Users', labelTh: 'ผู้ใช้', permission: 'user.manage', icon: 'users' },
      { path: '/app/login-log', label: 'Login log', labelTh: 'ประวัติ login', permission: 'user.manage', icon: 'key' },
      // edit = calendar.company (ADMIN); SUP (calendar.line) views it — line exceptions are P2 (B5).
      { path: '/app/calendar', label: 'Calendar', labelTh: 'ปฏิทินวันทำงาน', permission: ['calendar.company', 'calendar.line'], icon: 'calendar' },
      // B12d — ADMIN only (setting.manage)
      { path: '/app/settings', label: 'Settings', labelTh: 'ค่าระบบ', permission: 'setting.manage', icon: 'cog' },
      { path: '/app/audit-log', label: 'Audit Log', labelTh: 'ประวัติการเปลี่ยนแปลง', permission: 'audit.view', icon: 'history' },
    ],
  },
];

// Flatten to just the links the given actor may see (permission-gated). `auth` is anything
// with hasPermission(code): boolean — pass your AuthService.
export function visibleNavLinks(auth: { hasPermission(code: string): boolean }): NavLink[] {
  return NAV_GROUPS.flatMap((g) => g.links).filter((l) => {
    if (!l.permission) return true;
    const codes = Array.isArray(l.permission) ? l.permission : [l.permission];
    return codes.some((c) => auth.hasPermission(c));
  });
}

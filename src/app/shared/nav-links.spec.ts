import { visibleNavLinks } from './nav-links';

const as = (...perms: string[]) => ({ hasPermission: (c: string) => perms.includes(c) });
const paths = (perms: string[]) => visibleNavLinks(as(...perms)).map((l) => l.path);

describe('visibleNavLinks', () => {
  it('everyone signed in sees the home page', () => {
    expect(paths([])).toContain('/app/home');
  });

  it('Master data shows for EITHER user.manage (ADMIN) or master.manage (SUPERVISOR)', () => {
    expect(paths(['user.manage'])).toContain('/app/master');
    expect(paths(['master.manage'])).toContain('/app/master');
    expect(paths(['repair.create'])).not.toContain('/app/master');
  });

  it('single-permission links still work (audit log)', () => {
    expect(paths(['audit.view'])).toContain('/app/audit-log');
    expect(paths([])).not.toContain('/app/audit-log');
  });

  it('the template Example page is gone', () => {
    expect(paths(['user.manage', 'master.manage', 'audit.view'])).not.toContain('/app/example');
  });
});

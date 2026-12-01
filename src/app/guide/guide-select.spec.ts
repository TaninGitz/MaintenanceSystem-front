import { guideForUrl, navPermissions, visibleGuides } from './guide-select';
import { Guide } from './guide.types';
import { NAV_GROUPS } from '../shared/nav-links';

const g = (id: string, over: Partial<Guide> = {}): Guide => ({ id, title: id, steps: [], ...over });
const GUIDES: Guide[] = [
  g('sign-in', { public: true, routes: ['/sign-in'] }),
  g('home', { routes: ['/app/home'] }),
  g('repair-new', { permission: 'repair.create', routes: ['/app/repairs/new', '/app/m/:code'] }),
  g('repair-track', { permission: ['repair.create', 'repair.view.dept'], routes: ['/app/repairs', '/app/repairs/:id'] }),
  g('job', { permission: 'repair.work', routes: ['/app/queue', '/app/job/:id'] }),
];
const as = (...perms: string[]) => ({ hasPermission: (c: string) => perms.includes(c) });
const ids = (list: Guide[]) => list.map((x) => x.id);

describe('visibleGuides', () => {
  it('signed out → only public topics', () => {
    expect(ids(visibleGuides(GUIDES, null))).toEqual(['sign-in']);
  });

  it('signed in → public + no-permission + topics whose permission (any-of) is held', () => {
    expect(ids(visibleGuides(GUIDES, as('repair.create')))).toEqual(['sign-in', 'home', 'repair-new', 'repair-track']);
    expect(ids(visibleGuides(GUIDES, as('repair.view.dept')))).toEqual(['sign-in', 'home', 'repair-track']);
    expect(ids(visibleGuides(GUIDES, as('repair.work')))).toEqual(['sign-in', 'home', 'job']);
  });
});

describe('guideForUrl', () => {
  it('matches exact and :param segments', () => {
    expect(guideForUrl(GUIDES, '/app/home')).toBe('home');
    expect(guideForUrl(GUIDES, '/app/job/42')).toBe('job');
    expect(guideForUrl(GUIDES, '/app/m/M-X-01')).toBe('repair-new');
  });

  it('ignores query string, hash and trailing slash', () => {
    expect(guideForUrl(GUIDES, '/app/repairs?status=OPEN#top')).toBe('repair-track');
    expect(guideForUrl(GUIDES, '/app/home/')).toBe('home');
  });

  it('a literal segment beats a :param (repairs/new is not repairs/:id)', () => {
    expect(guideForUrl(GUIDES, '/app/repairs/new')).toBe('repair-new');
    expect(guideForUrl(GUIDES, '/app/repairs/7')).toBe('repair-track');
  });

  it('no match / different segment count → null', () => {
    expect(guideForUrl(GUIDES, '/app/report')).toBeNull();
    expect(guideForUrl(GUIDES, '/app/job')).toBeNull();
    expect(guideForUrl(GUIDES, '/app/job/1/extra')).toBeNull();
  });
});

describe('navPermissions', () => {
  it('collects every permission the menu uses, flattened and unique', () => {
    const perms = navPermissions(NAV_GROUPS);
    expect(perms).toContain('repair.create');
    expect(perms).toContain('repair.work');
    expect(perms).toContain('user.manage');
    expect(new Set(perms).size).toBe(perms.length);
  });
});

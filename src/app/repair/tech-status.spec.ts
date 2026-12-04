import { TECH_STATUSES, filterByTechStatus, techStatus } from './tech-status';

describe('filterByTechStatus (tap a legend status → only those technicians)', () => {
  const run = { requestId: 1, code: 'MR-1' };
  const list = [
    { id: 1, holding: 2, working: null },
    { id: 2, holding: 1, working: run },
    { id: 3, holding: 0, working: null },
    { id: 4, holding: 1, working: null },
  ];
  const ids = (xs: { id: number }[]) => xs.map((x) => x.id);

  it('null = no filter, same list', () => {
    expect(filterByTechStatus(list, null)).toBe(list);
  });

  it('keeps only that status, in the original order', () => {
    expect(ids(filterByTechStatus(list, 'holding'))).toEqual([1, 4]);
    expect(ids(filterByTechStatus(list, 'working'))).toEqual([2]);
    expect(ids(filterByTechStatus(list, 'free'))).toEqual([3]);
  });

  it('nobody in that status = empty', () => {
    expect(filterByTechStatus([list[2]], 'working')).toEqual([]);
  });
});

describe('techStatus (board technician panel dot + legend)', () => {
  it('timer running = working, even if the count says 0 (helper only)', () => {
    expect(techStatus({ holding: 2, working: { requestId: 1, code: 'MR-1' } }).key).toBe('working');
    expect(techStatus({ holding: 0, working: { requestId: 1, code: 'MR-1' } }).key).toBe('working');
  });

  it('jobs in hand but no timer = holding', () => {
    expect(techStatus({ holding: 1, working: null }).key).toBe('holding');
    expect(techStatus({ holding: 3, working: null }).key).toBe('holding');
  });

  it('nothing in hand = free', () => {
    expect(techStatus({ holding: 0, working: null }).key).toBe('free');
  });

  it('every status has a label, a dot class and is in the legend once', () => {
    const keys = TECH_STATUSES.map((s) => s.key);
    expect(keys).toEqual(['working', 'holding', 'free']);
    for (const s of TECH_STATUSES) {
      expect(s.label).toBeTruthy();
      expect(s.hint.startsWith(s.label)).toBe(true); // tooltip expands the short legend word
      expect(s.dot).toMatch(/^bg-/);
    }
  });
});

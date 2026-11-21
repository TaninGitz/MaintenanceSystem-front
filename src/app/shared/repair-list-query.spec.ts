import { DEFAULT_LIST, listStateFromQuery, listStateToQuery } from './repair-list-query';

const params = (o: Record<string, string>) => ({ get: (k: string) => (k in o ? o[k] : null) });
const TABS = ['active', 'open', 'working', 'done', 'closed', 'all'];

describe('repair list ↔ URL (Back returns to the same tab + filters)', () => {
  it('defaults write nothing (clean /app/repairs)', () => {
    expect(listStateToQuery(DEFAULT_LIST)).toEqual({ tab: null, q: null, mine: null, from: null, to: null, impact: null, line: null, dept: null });
  });

  it('round-trip of every filter', () => {
    const s = { filter: 'closed', q: 'M-PRESS', mine: true, from: '2026-11-01', to: '2026-11-21', impact: 'LINE_STOP', lineId: '3', departmentId: '2' };
    const q = listStateToQuery(s);
    expect(q).toEqual({ tab: 'closed', q: 'M-PRESS', mine: '1', from: '2026-11-01', to: '2026-11-21', impact: 'LINE_STOP', line: '3', dept: '2' });
    expect(listStateFromQuery(params(q as Record<string, string>), TABS)).toEqual(s);
  });

  it('unknown tab / garbage falls back to the defaults', () => {
    expect(listStateFromQuery(params({ tab: 'nope', mine: 'x' }), TABS)).toEqual(DEFAULT_LIST);
    expect(listStateFromQuery(params({}), TABS)).toEqual(DEFAULT_LIST);
  });

  it('a blank search box is not written', () => {
    expect(listStateToQuery({ ...DEFAULT_LIST, q: '   ' })['q']).toBeNull();
  });
});

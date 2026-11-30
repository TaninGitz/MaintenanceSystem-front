import { HOME_TILES, MY_OPEN, homeShortcuts, listParams, listQuery } from './home';
import { NavLink } from './nav-links';

const tile = (key: string) => HOME_TILES.find((t) => t.key === key)!.state;

describe('home tiles → API params (same statuses as the list tabs)', () => {
  it('stopped machines = not closed + line stop', () => {
    expect(listParams(tile('stopped'))).toEqual({ status: 'OPEN,ASSIGNED,IN_PROGRESS,ON_HOLD,DONE,REWORK', impact: 'LINE_STOP' });
  });
  it('open work = not closed', () => {
    expect(listParams(tile('active'))).toEqual({ status: 'OPEN,ASSIGNED,IN_PROGRESS,ON_HOLD,DONE,REWORK' });
  });
  it('awaiting confirmation = DONE', () => {
    expect(listParams(tile('done'))).toEqual({ status: 'DONE' });
  });
  it('my open requests add mine=1', () => {
    expect(listParams(MY_OPEN)).toEqual({ status: 'OPEN,ASSIGNED,IN_PROGRESS,ON_HOLD,DONE,REWORK', mine: '1' });
  });
});

describe('home tiles → list page query (defaults left out, as the list page writes them)', () => {
  it('drops defaults and empty keys', () => {
    expect(listQuery(tile('stopped'))).toEqual({ impact: 'LINE_STOP' });
    expect(listQuery(tile('active'))).toEqual({});
    expect(listQuery(tile('done'))).toEqual({ tab: 'done' });
    expect(listQuery(MY_OPEN)).toEqual({ mine: '1' });
  });
});

describe('homeShortcuts', () => {
  it('keeps only showOnHome links, never home itself', () => {
    const links: NavLink[] = [
      { path: '/app/home', label: 'Home', icon: 'home', showOnHome: true },
      { path: '/app/queue', label: 'Queue', icon: 'play', showOnHome: true },
      { path: '/app/master', label: 'Master', icon: 'folder' },
    ];
    expect(homeShortcuts(links).map((l) => l.path)).toEqual(['/app/queue']);
  });
});

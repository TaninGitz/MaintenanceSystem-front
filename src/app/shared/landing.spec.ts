import { homeRouteFor } from './landing';

describe('homeRouteFor (B8: land on the screen each role works in)', () => {
  it('technician / leader → technician queue', () => {
    expect(homeRouteFor(['TECHNICIAN'])).toBe('/app/queue');
    expect(homeRouteFor(['LEADER'])).toBe('/app/queue');
  });
  it('B16: requester / requester lead → home (report button there; line screen in the menu)', () => {
    expect(homeRouteFor(['REQUESTER'])).toBeNull();
    expect(homeRouteFor(['REQUESTER_LEAD'])).toBeNull();
  });
  it('a requester who is also a technician still lands on the queue', () => {
    expect(homeRouteFor(['REQUESTER', 'TECHNICIAN'])).toBe('/app/queue');
  });
  it('supervisor → board (B9)', () => {
    expect(homeRouteFor(['SUPERVISOR'])).toBe('/app/board');
  });
  it('everyone else stays on home', () => {
    expect(homeRouteFor(['ADMIN'])).toBeNull();
    expect(homeRouteFor([])).toBeNull();
  });
});

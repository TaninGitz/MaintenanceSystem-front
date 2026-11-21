import { homeRouteFor } from './landing';

describe('homeRouteFor (B8: land on the screen each role works in)', () => {
  it('technician / leader → technician queue', () => {
    expect(homeRouteFor(['TECHNICIAN'])).toBe('/app/queue');
    expect(homeRouteFor(['LEADER'])).toBe('/app/queue');
  });
  it('requester / requester lead → line screen (B8b)', () => {
    expect(homeRouteFor(['REQUESTER'])).toBe('/app/line');
    expect(homeRouteFor(['REQUESTER_LEAD'])).toBe('/app/line');
  });
  it('supervisor → board (B9)', () => {
    expect(homeRouteFor(['SUPERVISOR'])).toBe('/app/board');
  });
  it('everyone else stays on home', () => {
    expect(homeRouteFor(['ADMIN'])).toBeNull();
    expect(homeRouteFor([])).toBeNull();
  });
});

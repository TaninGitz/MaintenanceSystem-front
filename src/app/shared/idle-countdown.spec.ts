import {
  formatCountdown,
  remainingMs,
  shouldExtendSession,
  shouldShowCountdown,
} from './idle-countdown';

const MIN = 60_000;
const HOUR = 60 * MIN;
const T0 = 1_700_000_000_000;

describe('remainingMs', () => {
  it('counts down from the last activity', () => {
    expect(remainingMs(T0, T0 + 2 * MIN, 5 * MIN)).toBe(3 * MIN);
  });

  it('is 0 (not negative) once the idle limit has passed', () => {
    expect(remainingMs(T0, T0 + 5 * MIN, 5 * MIN)).toBe(0);
    expect(remainingMs(T0, T0 + 9 * MIN, 5 * MIN)).toBe(0);
  });

  it('treats a missing last-activity as already expired (stale reload)', () => {
    expect(remainingMs(null, T0, 5 * MIN)).toBe(0);
  });
});

describe('formatCountdown', () => {
  it('m:ss under an hour', () => {
    expect(formatCountdown(5 * MIN)).toBe('5:00');
    expect(formatCountdown(4 * MIN + 32_000)).toBe('4:32');
    expect(formatCountdown(9_000)).toBe('0:09');
  });

  it('rounds partial seconds UP so it never shows 0:00 while time is left', () => {
    expect(formatCountdown(200)).toBe('0:01');
    expect(formatCountdown(0)).toBe('0:00');
  });

  it('h:mm:ss from an hour up', () => {
    expect(formatCountdown(8 * HOUR)).toBe('8:00:00');
    expect(formatCountdown(HOUR + 2 * MIN + 3_000)).toBe('1:02:03');
  });
});

describe('shouldShowCountdown (spec §4.2)', () => {
  it('card sessions always show who is in + the countdown', () => {
    expect(shouldShowCountdown('card', 5 * MIN)).toBe(true);
  });

  it('password sessions only warn in the last 5 minutes', () => {
    expect(shouldShowCountdown('password', 6 * MIN)).toBe(false);
    expect(shouldShowCountdown('password', 5 * MIN)).toBe(true);
    expect(shouldShowCountdown('password', 10_000)).toBe(true);
  });
});

describe('shouldExtendSession', () => {
  it('extends when there was activity a throttle-interval after the last extension', () => {
    // card (5 min) → every 30 s at most
    expect(shouldExtendSession(T0 + 30_000, T0, 5 * MIN)).toBe(true);
    expect(shouldExtendSession(T0 + 29_000, T0, 5 * MIN)).toBe(false);
  });

  it('caps the throttle at 5 minutes for long (password) sessions', () => {
    expect(shouldExtendSession(T0 + 5 * MIN, T0, 8 * HOUR)).toBe(true);
    expect(shouldExtendSession(T0 + 4 * MIN, T0, 8 * HOUR)).toBe(false);
  });

  it('never extends without activity since the last extension (polling must not keep a session alive)', () => {
    expect(shouldExtendSession(T0, T0 + 10 * MIN, 5 * MIN)).toBe(false);
    expect(shouldExtendSession(null, T0, 5 * MIN)).toBe(false);
  });
});

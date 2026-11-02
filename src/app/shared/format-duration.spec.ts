import { describe, expect, it } from 'vitest';
import { formatDuration } from './format-duration';

describe('formatDuration', () => {
  it('formats under an hour as mm:ss', () => {
    expect(formatDuration(5 * 60 * 1000 + 9 * 1000)).toBe('05:09');
  });

  it('formats an hour or more as h:mm:ss', () => {
    expect(formatDuration(90 * 60 * 1000 + 5 * 1000)).toBe('1:30:05');
  });

  it('clamps negative values to 00:00 (timer already expired)', () => {
    expect(formatDuration(-500)).toBe('00:00');
  });

  it('formats exactly zero as 00:00', () => {
    expect(formatDuration(0)).toBe('00:00');
  });

  it('rounds down partial seconds rather than rounding up', () => {
    expect(formatDuration(1999)).toBe('00:01');
  });
});

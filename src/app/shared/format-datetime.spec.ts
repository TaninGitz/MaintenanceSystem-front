import { describe, expect, it } from 'vitest';
import { formatDateTime } from './format-datetime';

describe('formatDateTime', () => {
  it('pads single-digit day/month/hour/minute/second with a leading zero', () => {
    expect(formatDateTime(new Date(2026, 0, 5, 3, 7, 9))).toBe('05/01/2026 03:07:09');
  });

  it('formats double-digit values without extra padding', () => {
    expect(formatDateTime(new Date(2026, 11, 25, 23, 59, 58))).toBe('25/12/2026 23:59:58');
  });

  it('handles midnight (all-zero time)', () => {
    expect(formatDateTime(new Date(2026, 6, 1, 0, 0, 0))).toBe('01/07/2026 00:00:00');
  });
});

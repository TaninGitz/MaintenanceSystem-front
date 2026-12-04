import { filterOptions, moveActive } from './searchable-filter';

const opts = [
  { id: 1, label: 'MC-01 · Spot gun', sublabel: 'SG · Spot gun line' },
  { id: 2, label: 'MC-02 · Press 200T', sublabel: 'SS · Stamping' },
  { id: 3, label: 'MC-03 · Welder' },
];

describe('filterOptions', () => {
  it('returns everything for an empty / blank query', () => {
    expect(filterOptions(opts, '')).toHaveLength(3);
    expect(filterOptions(opts, '   ')).toHaveLength(3);
  });

  it('matches case-insensitively in label or sublabel', () => {
    expect(filterOptions(opts, 'mc-02').map((o) => o.id)).toEqual([2]);
    expect(filterOptions(opts, 'stamping').map((o) => o.id)).toEqual([2]);
  });

  it('requires every whitespace-separated term to match', () => {
    expect(filterOptions(opts, 'sg 01').map((o) => o.id)).toEqual([1]);
    expect(filterOptions(opts, 'sg 02')).toEqual([]);
  });

  it('handles options without a sublabel', () => {
    expect(filterOptions(opts, 'welder').map((o) => o.id)).toEqual([3]);
  });

  it('caps the result at the limit', () => {
    expect(filterOptions(opts, 'mc', 2)).toHaveLength(2);
  });
});

describe('moveActive', () => {
  it('returns -1 for an empty list', () => {
    expect(moveActive(0, 1, 0)).toBe(-1);
  });

  it('starts at first (down) or last (up) when nothing is highlighted', () => {
    expect(moveActive(-1, 1, 3)).toBe(0);
    expect(moveActive(-1, -1, 3)).toBe(2);
  });

  it('wraps around both ends', () => {
    expect(moveActive(2, 1, 3)).toBe(0);
    expect(moveActive(0, -1, 3)).toBe(2);
    expect(moveActive(1, 1, 3)).toBe(2);
  });
});

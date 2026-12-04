import { GRID, ZONE_COLORS, cellsFromPx, defaultBox, moveTo, pct, resizeTo, unplacedMachines, zoneColor } from './layout';

// B34 (user 2026-12-04) ผังโรงงาน — grid math mirrors API utils/layout (96×54, min sizes).
describe('GRID / ZONE_COLORS', () => {
  it('96×54 like the API', () => {
    expect(GRID).toEqual({ W: 96, H: 54 });
  });
  it('same five colour keys as the API', () => {
    expect(ZONE_COLORS.map((c) => c.key)).toEqual(['blue', 'green', 'amber', 'red', 'gray']);
  });
  it('zoneColor: unknown key → gray', () => {
    expect(zoneColor('green').key).toBe('green');
    expect(zoneColor('pink').key).toBe('gray');
  });
});

describe('pct — grid cells → CSS percentages', () => {
  it('maps a box', () => {
    expect(pct({ x: 48, y: 27, w: 24, h: 27 })).toEqual({ left: '50%', top: '50%', width: '25%', height: '50%' });
  });
  it('origin and full size', () => {
    expect(pct({ x: 0, y: 0, w: 96, h: 54 })).toEqual({ left: '0%', top: '0%', width: '100%', height: '100%' });
  });
});

describe('cellsFromPx — pointer distance → whole cells', () => {
  it('rounds to the nearest cell', () => {
    expect(cellsFromPx(100, 960, 96)).toBe(10);
    expect(cellsFromPx(14, 960, 96)).toBe(1); // 1.4
    expect(cellsFromPx(16, 960, 96)).toBe(2); // 1.6
    expect(cellsFromPx(-16, 960, 96)).toBe(-2);
  });
  it('zero-sized canvas → 0 (no NaN)', () => {
    expect(cellsFromPx(50, 0, 96)).toBe(0);
  });
});

describe('moveTo — keeps the size, stays inside the grid', () => {
  const b = { x: 10, y: 10, w: 6, h: 4 };
  it('moves', () => {
    expect(moveTo(b, 20, 5)).toEqual({ x: 20, y: 5, w: 6, h: 4 });
  });
  it('clamps at every edge', () => {
    expect(moveTo(b, -3, -1)).toEqual({ x: 0, y: 0, w: 6, h: 4 });
    expect(moveTo(b, 95, 53)).toEqual({ x: 90, y: 50, w: 6, h: 4 });
  });
});

describe('resizeTo — keeps the corner, min size, stays inside', () => {
  const b = { x: 90, y: 50, w: 4, h: 3 };
  it('grows up to the edge only', () => {
    expect(resizeTo(b, 20, 20, 'MACHINE')).toEqual({ x: 90, y: 50, w: 6, h: 4 });
  });
  it('never below the minimum of its type', () => {
    expect(resizeTo({ x: 0, y: 0, w: 6, h: 6 }, 1, 1, 'MACHINE')).toEqual({ x: 0, y: 0, w: 3, h: 2 });
    expect(resizeTo({ x: 0, y: 0, w: 6, h: 6 }, 1, 0, 'TEXT')).toEqual({ x: 0, y: 0, w: 2, h: 1 });
    expect(resizeTo({ x: 0, y: 0, w: 6, h: 6 }, 0, 0, 'ZONE')).toEqual({ x: 0, y: 0, w: 2, h: 2 });
  });
});

describe('defaultBox — a new item dropped at a cell', () => {
  it('machine 6×4 at the drop point', () => {
    expect(defaultBox('MACHINE', 10, 10)).toEqual({ x: 10, y: 10, w: 6, h: 4 });
  });
  it('pulled back inside near the edge', () => {
    expect(defaultBox('MACHINE', 95, 53)).toEqual({ x: 90, y: 50, w: 6, h: 4 });
    expect(defaultBox('ZONE', 90, 50)).toEqual({ x: 76, y: 42, w: 20, h: 12 });
  });
});

describe('unplacedMachines — the edit tray', () => {
  const ms = [{ id: 1 }, { id: 2 }, { id: 3 }];
  it('machines without a MACHINE item', () => {
    expect(unplacedMachines(ms, [{ type: 'MACHINE', machineId: 2 }, { type: 'ZONE' }]).map((m) => m.id)).toEqual([1, 3]);
  });
  it('all placed → []', () => {
    expect(unplacedMachines(ms, ms.map((m) => ({ type: 'MACHINE', machineId: m.id })))).toEqual([]);
  });
});

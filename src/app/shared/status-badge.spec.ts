import { REPAIR_STATUSES, priorityBadge, repairStatusBadge } from './status-badge';

describe('repairStatusBadge', () => {
  it('maps every spec status (§6.1) to a Thai label + class', () => {
    for (const s of REPAIR_STATUSES) {
      const b = repairStatusBadge(s);
      expect(b.label).not.toBe(s); // has a real Thai label, not the raw code
      expect(b.cls).toMatch(/\bbg-/);
      expect(b.cls).toMatch(/\btext-/);
    }
  });

  it('uses the mockup colours for the statuses the mockup shows', () => {
    expect(repairStatusBadge('OPEN')).toEqual({ label: 'รอรับเรื่อง', cls: 'bg-primary-tint text-primary' });
    expect(repairStatusBadge('IN_PROGRESS').cls).toBe('bg-warn-tint text-warn-ink');
    expect(repairStatusBadge('ON_HOLD').cls).toBe('bg-hold-tint text-hold-ink');
    expect(repairStatusBadge('DONE').cls).toBe('bg-success-tint text-success-ink');
    expect(repairStatusBadge('CLOSED').cls).toBe('bg-neutral-tint text-neutral-ink');
  });

  it('REWORK reads as danger, CANCELLED is struck through', () => {
    expect(repairStatusBadge('REWORK').cls).toContain('text-danger');
    expect(repairStatusBadge('CANCELLED').cls).toContain('line-through');
  });

  it('unknown / empty status → neutral badge showing the raw value', () => {
    expect(repairStatusBadge('WEIRD')).toEqual({ label: 'WEIRD', cls: 'bg-neutral-tint text-neutral-ink' });
    expect(repairStatusBadge('')).toEqual({ label: '-', cls: 'bg-neutral-tint text-neutral-ink' });
    expect(repairStatusBadge(null)).toEqual({ label: '-', cls: 'bg-neutral-tint text-neutral-ink' });
  });
});

describe('priorityBadge', () => {
  it('line stop always wins and is red, regardless of priority', () => {
    expect(priorityBadge('NORMAL', true)).toEqual({ label: 'หยุด', cls: 'bg-danger-tint text-danger' });
    expect(priorityBadge('HIGH', true).label).toBe('หยุด');
  });

  it('maps the 3 proposed priority levels (spec §15 #5)', () => {
    expect(priorityBadge('URGENT', false)).toEqual({ label: 'ด่วน', cls: 'bg-danger-tint text-danger' });
    expect(priorityBadge('HIGH', false)).toEqual({ label: 'สูง', cls: 'bg-warn-tint text-warn-ink' });
    expect(priorityBadge('NORMAL', false)).toEqual({ label: 'ปกติ', cls: 'bg-neutral-tint text-neutral-ink' });
  });

  it('unknown / missing priority falls back to ปกติ', () => {
    expect(priorityBadge(undefined, false).label).toBe('ปกติ');
    expect(priorityBadge('X', false).label).toBe('ปกติ');
  });
});

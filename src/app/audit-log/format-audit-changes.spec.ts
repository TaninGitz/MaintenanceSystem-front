import { describe, expect, it } from 'vitest';
import { formatAuditChanges } from './format-audit-changes';

describe('formatAuditChanges', () => {
  it('returns an empty array for null/undefined/empty changes', () => {
    expect(formatAuditChanges(null)).toEqual([]);
    expect(formatAuditChanges(undefined)).toEqual([]);
    expect(formatAuditChanges({})).toEqual([]);
  });

  it('formats a single changed field as "field: from → to"', () => {
    expect(formatAuditChanges({ name: { from: 'A', to: 'B' } })).toEqual(['name: A → B']);
  });

  it('formats null/undefined from or to as an em-dash placeholder', () => {
    expect(formatAuditChanges({ note: { from: null, to: '/foo.pdf' } })).toEqual(['note: — → /foo.pdf']);
    expect(formatAuditChanges({ note: { from: '/foo.pdf', to: null } })).toEqual(['note: /foo.pdf → —']);
  });

  it('formats array values (e.g. roleIds/permissionIds) as a bracketed list, not [object Object]', () => {
    expect(formatAuditChanges({ roleIds: { from: [1, 2], to: [3] } })).toEqual(['roleIds: [1, 2] → [3]']);
  });

  it('formats an empty array as [] rather than an em-dash', () => {
    expect(formatAuditChanges({ roleIds: { from: [], to: [1] } })).toEqual(['roleIds: [] → [1]']);
  });

  it('preserves field order and formats multiple fields', () => {
    expect(
      formatAuditChanges({
        name: { from: 'A', to: 'B' },
        points: { from: 1, to: 2 },
      })
    ).toEqual(['name: A → B', 'points: 1 → 2']);
  });

  // Regression: logAudit({ after }) on create stores a plain snapshot { field: value }, not a
  // diff — it used to render every field as "field: — → —".
  it('formats a create snapshot (plain values) as "field: value"', () => {
    expect(formatAuditChanges({ id: 3, code: 'P0-TEST', status: 'use', note: null })).toEqual([
      'id: 3',
      'code: P0-TEST',
      'status: use',
      'note: —',
    ]);
  });

  it('mixed diff + snapshot entries each use their own format', () => {
    expect(formatAuditChanges({ name: { from: 'A', to: 'B' }, tags: [1, 2] })).toEqual([
      'name: A → B',
      'tags: [1, 2]',
    ]);
  });
});

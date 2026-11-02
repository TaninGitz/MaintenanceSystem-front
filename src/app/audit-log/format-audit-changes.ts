// Values are { from, to } diffs, or plain values for a create snapshot (see below).
export type AuditChanges = Record<string, unknown> | null | undefined;

const isDiff = (v: unknown): v is { from: unknown; to: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && 'from' in v && 'to' in v;

// Pure — turns the backend's { field: { from, to } } diff shape into "field: from → to" display
// lines. Arrays (e.g. roleIds/permissionIds) render as [a, b] rather than [object Object].
// A create logged via logAudit({ after }) stores a plain snapshot { field: value } instead of a
// diff — those entries render as "field: value".
export function formatAuditChanges(changes: AuditChanges): string[] {
  if (!changes) return [];
  const fmt = (v: unknown) => (v === null || v === undefined ? '—' : Array.isArray(v) ? `[${v.join(', ')}]` : String(v));
  return Object.entries(changes).map(([field, v]) =>
    isDiff(v) ? `${field}: ${fmt(v.from)} → ${fmt(v.to)}` : `${field}: ${fmt(v)}`
  );
}

export type AuditChanges = Record<string, { from: unknown; to: unknown }> | null | undefined;

// Pure — turns the backend's { field: { from, to } } diff shape into "field: from → to" display
// lines. Arrays (e.g. roleIds/permissionIds) render as [a, b] rather than [object Object].
export function formatAuditChanges(changes: AuditChanges): string[] {
  if (!changes) return [];
  const fmt = (v: unknown) => (v === null || v === undefined ? '—' : Array.isArray(v) ? `[${v.join(', ')}]` : String(v));
  return Object.entries(changes).map(([field, { from, to }]) => `${field}: ${fmt(from)} → ${fmt(to)}`);
}

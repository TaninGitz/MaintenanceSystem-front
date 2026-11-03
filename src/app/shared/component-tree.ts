// Component tree display helpers (B4b). The API returns a machine's components flat; these
// turn them into rows for the tree view and the "อยู่ภายใต้" picker. Placement rules mirror
// the API's utils/componentTree (≤ 3 levels; the API has the final say).

export interface TreeNode {
  id: number;
  parentId: number | null;
  name: string;
  status: string; // use | inactive
}
export interface TreeRow<N extends TreeNode> {
  node: N;
  depth: number; // 1 = top level
  childCount: number; // visible children
}

export const MAX_DEPTH = 3;
const byName = new Intl.Collator('th', { numeric: true }).compare;

function childrenMap<N extends TreeNode>(nodes: N[]): Map<number | null, N[]> {
  const ids = new Set(nodes.map((n) => n.id));
  const map = new Map<number | null, N[]>();
  for (const n of nodes) {
    const key = n.parentId != null && ids.has(n.parentId) ? n.parentId : null; // orphan → top level
    map.set(key, [...(map.get(key) ?? []), n]);
  }
  for (const list of map.values()) list.sort((a, b) => byName(a.name, b.name));
  return map;
}

/** Depth-first rows; collapsed nodes hide their subtree; inactive subtrees hidden unless asked. */
export function treeRows<N extends TreeNode>(nodes: N[], opts: { collapsed: Set<number>; showInactive: boolean }): TreeRow<N>[] {
  const visible = (n: N) => opts.showInactive || n.status === 'use';
  const kids = childrenMap(nodes);
  const rows: TreeRow<N>[] = [];
  const walk = (parentId: number | null, depth: number) => {
    for (const n of (kids.get(parentId) ?? []).filter(visible)) {
      rows.push({ node: n, depth, childCount: (kids.get(n.id) ?? []).filter(visible).length });
      if (!opts.collapsed.has(n.id)) walk(n.id, depth + 1);
    }
  };
  walk(null, 1);
  return rows;
}

function subtreeIds<N extends TreeNode>(kids: Map<number | null, N[]>, id: number): number[] {
  return (kids.get(id) ?? []).flatMap((k) => [k.id, ...subtreeIds(kids, k.id)]);
}

function height<N extends TreeNode>(kids: Map<number | null, N[]>, id: number): number {
  const list = kids.get(id) ?? [];
  return 1 + (list.length ? Math.max(...list.map((k) => height(kids, k.id))) : 0);
}

/**
 * Valid parents for a new node (editingId null) or for moving `editingId`: active nodes whose
 * depth + the moved subtree's height stays ≤ 3, never the node itself or its descendants.
 * "Top level" is not in the list — the picker offers it separately.
 */
export function parentOptions<N extends TreeNode>(nodes: N[], editingId: number | null): TreeRow<N>[] {
  const kids = childrenMap(nodes);
  const moving = editingId == null ? 1 : height(kids, editingId);
  const excluded = new Set(editingId == null ? [] : [editingId, ...subtreeIds(kids, editingId)]);
  return treeRows(nodes, { collapsed: new Set(), showInactive: false }).filter(
    (r) => !excluded.has(r.node.id) && r.depth + moving <= MAX_DEPTH
  );
}

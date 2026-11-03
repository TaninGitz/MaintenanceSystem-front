import { treeRows, parentOptions } from './component-tree';

const c = (id: number, parentId: number | null, name: string, status = 'use') => ({ id, parentId, name, status });
// 1 ระบบไฮดรอลิก ─ 2 ปั๊ม ─ 3 ซีล
//                └ 4 กระบอก (inactive) ─ 5 ซีลกระบอก (inactive)
// 6 ระบบไฟฟ้า
const FLAT = [c(3, 2, 'ซีล'), c(6, null, 'ระบบไฟฟ้า'), c(2, 1, 'ปั๊ม'), c(1, null, 'ระบบไฮดรอลิก'), c(5, 4, 'ซีลกระบอก', 'inactive'), c(4, 1, 'กระบอก', 'inactive')];

describe('treeRows (display order + depth + expand/collapse)', () => {
  it('depth-first, children right under their parent, siblings by name (Thai collation)', () => {
    const rows = treeRows(FLAT, { collapsed: new Set(), showInactive: true });
    expect(rows.map((r) => `${r.depth}:${r.node.name}`)).toEqual(['1:ระบบไฟฟ้า', '1:ระบบไฮดรอลิก', '2:กระบอก', '3:ซีลกระบอก', '2:ปั๊ม', '3:ซีล']);
  });

  it('marks nodes that have children (for the ▸/▾ toggle) and counts them', () => {
    const rows = treeRows(FLAT, { collapsed: new Set(), showInactive: true });
    const byName = (n: string) => rows.find((r) => r.node.name === n)!;
    expect(byName('ระบบไฮดรอลิก').childCount).toBe(2);
    expect(byName('ซีล').childCount).toBe(0);
  });

  it('collapsed nodes hide their whole subtree', () => {
    const rows = treeRows(FLAT, { collapsed: new Set([1]), showInactive: true });
    expect(rows.map((r) => r.node.name)).toEqual(['ระบบไฟฟ้า', 'ระบบไฮดรอลิก']);
  });

  it('hides inactive nodes (and anything under them) unless asked', () => {
    const rows = treeRows(FLAT, { collapsed: new Set(), showInactive: false });
    expect(rows.map((r) => r.node.name)).toEqual(['ระบบไฟฟ้า', 'ระบบไฮดรอลิก', 'ปั๊ม', 'ซีล']);
    expect(rows.find((r) => r.node.name === 'ระบบไฮดรอลิก')!.childCount).toBe(1);
  });

  it('orphans (parent missing from the list) show at top level instead of vanishing', () => {
    const rows = treeRows([c(9, 777, 'หลงทาง')], { collapsed: new Set(), showInactive: true });
    expect(rows.map((r) => `${r.depth}:${r.node.name}`)).toEqual(['1:หลงทาง']);
  });
});

describe('parentOptions (the "อยู่ภายใต้" dropdown)', () => {
  it('active nodes at depth 1–2 only (a 3rd-level node cannot take children)', () => {
    expect(parentOptions(FLAT, null).map((o) => o.node.name)).toEqual(['ระบบไฟฟ้า', 'ระบบไฮดรอลิก', 'ปั๊ม']);
  });

  it('when editing, excludes the node itself and its descendants', () => {
    expect(parentOptions(FLAT, 2).map((o) => o.node.name)).toEqual(['ระบบไฟฟ้า', 'ระบบไฮดรอลิก']);
  });

  it('when editing, respects the moved subtree height (same rule as the API, inactive nodes count)', () => {
    // 1 → 4 → 5 is already 3 levels deep: it can only stay at top level
    expect(parentOptions(FLAT, 1)).toEqual([]);
    // a leaf may go under any level-1/2 node
    expect(parentOptions(FLAT, 3).map((o) => o.node.name)).toEqual(['ระบบไฟฟ้า', 'ระบบไฮดรอลิก', 'ปั๊ม']);
  });
});

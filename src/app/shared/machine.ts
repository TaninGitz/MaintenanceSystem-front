// Machine helpers (B4a). The QR printed on a machine is a plain URL so a phone's own
// camera opens the request form for that machine (user decision). `origin` is where the
// app is served when the label is printed (window.location.origin + base href).

export function machineQrUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/r/${encodeURIComponent(code)}`;
}

interface LineRef {
  id: number;
  code: string;
  name: string;
}

const byCode = new Intl.Collator('en', { numeric: true }).compare;

/** Machines grouped under their line — lines and machines in natural code order (A2 < A10). */
export function groupByLine<M extends { code: string; line: LineRef }>(machines: M[]): { line: LineRef; machines: M[] }[] {
  const groups = new Map<number, { line: LineRef; machines: M[] }>();
  for (const m of machines) {
    const g = groups.get(m.line.id) ?? { line: m.line, machines: [] };
    g.machines.push(m);
    groups.set(m.line.id, g);
  }
  return [...groups.values()]
    .sort((a, b) => byCode(a.line.code, b.line.code))
    .map((g) => ({ ...g, machines: [...g.machines].sort((a, b) => byCode(a.code, b.code)) }));
}

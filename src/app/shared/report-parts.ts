// Parts report (B13c) — shapes from /api/report/summary `parts` + small display helpers.
// Every number is the API's (utils/partsReport).
export interface ReportPartBase {
  code: string | null;
  name: string;
  unit: string;
  other: boolean;
  qty: number;
  requests: number;
  machines: number;
}
export interface ReportPartUsed extends ReportPartBase {
  byMachine: { machine: { id: number; code: string; name: string }; qty: number; requests: number }[];
}
export interface ReportPartWaiting extends ReportPartBase {
  rounds: number;
  waitMin: number;
}
export interface ReportParts {
  used: ReportPartUsed[];
  waiting: ReportPartWaiting[];
}

export function partTitle(p: { code: string | null; name: string; other: boolean }): string {
  return p.other ? `${p.name} (อื่นๆ)` : `${p.code} ${p.name}`;
}

export function splitParts<T extends { other: boolean }>(list: T[]): { master: T[]; other: T[] } {
  return { master: list.filter((p) => !p.other), other: list.filter((p) => p.other) };
}

export function qtyLabel(qty: number, unit: string): string {
  return `${Number(qty)} ${unit}`;
}

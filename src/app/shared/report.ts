// รายงาน / KPI page helpers (B11). The numbers are counted by the API (utils/repairReport);
// this file only works out periods, the URL state and chart geometry. Days are Asia/Bangkok.

export type Preset = 'week' | 'month' | 'year';
export type Dim = 'machine' | 'line' | 'department';
export type ParetoGroup = 'SYMPTOM' | 'CAUSE' | 'ACTION';

export interface ReportState {
  from: string | null; // YYYY-MM-DD; null = open-ended
  to: string | null;
  impact: string;
  lineId: string;
  machineId: string;
  departmentId: string;
  dim: Dim;
  pareto: ParetoGroup;
}

export const DEFAULT_REPORT: ReportState = { from: null, to: null, impact: '', lineId: '', machineId: '', departmentId: '', dim: 'machine', pareto: 'SYMPTOM' };

export const PRESETS: { key: Preset; label: string }[] = [
  { key: 'week', label: 'สัปดาห์' },
  { key: 'month', label: 'เดือน' },
  { key: 'year', label: 'ปี' },
];
export const DIMS: { key: Dim; label: string }[] = [
  { key: 'machine', label: 'เครื่อง' },
  { key: 'line', label: 'ไลน์' },
  { key: 'department', label: 'แผนก' },
];
export const PARETO_GROUPS: { key: ParetoGroup; label: string }[] = [
  { key: 'SYMPTOM', label: 'อาการ' },
  { key: 'CAUSE', label: 'สาเหตุ' },
  { key: 'ACTION', label: 'การแก้ไข' },
];
const IMPACT_KEYS = ['LINE_STOP', 'ABNORMAL', 'QUALITY'];

const BKK_MS = 7 * 3600 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

// This week (Mon–Sun) / month / year around `now`, as Bangkok calendar days.
export function presetRange(kind: Preset, now: Date): { from: string; to: string } {
  const l = new Date(now.getTime() + BKK_MS); // read with getUTC* = Bangkok wall clock
  const y = l.getUTCFullYear();
  const m = l.getUTCMonth();
  if (kind === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  if (kind === 'month') return { from: iso(new Date(Date.UTC(y, m, 1))), to: iso(new Date(Date.UTC(y, m + 1, 0))) };
  const sinceMonday = (l.getUTCDay() + 6) % 7;
  const mon = Date.UTC(y, m, l.getUTCDate() - sinceMonday);
  return { from: iso(new Date(mon)), to: iso(new Date(mon + 6 * 86400000)) };
}

export function activePreset(from: string | null, to: string | null, now: Date): Preset | null {
  return PRESETS.map((p) => p.key).find((k) => {
    const r = presetRange(k, now);
    return r.from === from && r.to === to;
  }) ?? null;
}

// URL ↔ state. This month + defaults stay out of the URL; '' = that side of the range left open.
export function reportStateToQuery(s: ReportState, now: Date): Record<string, string | null> {
  const v = (x: string) => (x ? x : null);
  const month = presetRange('month', now);
  const isMonth = s.from === month.from && s.to === month.to;
  return {
    from: isMonth ? null : (s.from ?? ''),
    to: isMonth ? null : (s.to ?? ''),
    impact: v(s.impact),
    line: v(s.lineId),
    machine: v(s.machineId),
    dept: v(s.departmentId),
    dim: s.dim !== DEFAULT_REPORT.dim ? s.dim : null,
    pareto: s.pareto !== DEFAULT_REPORT.pareto ? s.pareto : null,
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (x: string | null): string | null => {
  if (!x || !DAY.test(x)) return null;
  const d = new Date(`${x}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && iso(d) === x ? x : null;
};

export function reportStateFromQuery(p: { get(key: string): string | null }, now: Date): ReportState {
  const id = (k: string) => (/^\d+$/.test(p.get(k) ?? '') && Number(p.get(k)) > 0 ? p.get(k)! : '');
  const f = validDay(p.get('from'));
  const t = validDay(p.get('to'));
  const explicit = f || t || p.get('from') === '' || p.get('to') === '';
  const range = explicit ? { from: f, to: t } : presetRange('month', now);
  const dim = DIMS.find((d) => d.key === p.get('dim'))?.key ?? DEFAULT_REPORT.dim;
  const pareto = PARETO_GROUPS.find((g) => g.key === p.get('pareto'))?.key ?? DEFAULT_REPORT.pareto;
  return {
    ...range,
    impact: IMPACT_KEYS.includes(p.get('impact') ?? '') ? p.get('impact')! : '',
    lineId: id('line'),
    machineId: id('machine'),
    departmentId: id('dept'),
    dim,
    pareto,
  };
}

// Bar width in % of the biggest bar; a non-zero value keeps at least 1% so it stays visible.
export function barPct(value: number, max: number): number {
  if (!max || !value) return 0;
  return Math.max(1, Math.round((value / max) * 100));
}

export function groupName(g: { code?: string | null; name: string | null; other?: boolean }, kind: Dim | 'component' | 'pareto'): string {
  if (g.other) return 'อื่นๆ (พิมพ์เอง)';
  if (!g.name) return kind === 'component' ? 'ไม่ระบุจุดเสีย' : kind === 'department' ? 'ไม่ระบุแผนก' : '—';
  return g.code ? `${g.code} · ${g.name}` : g.name;
}

// Cumulative-% line over n equal bars, in a viewBox="0 0 100 100" (preserveAspectRatio="none").
export function paretoLine(items: { cumPct: number }[]): string {
  const n = items.length;
  return items.map((x, i) => `${Math.round(((i + 0.5) / n) * 1000) / 10},${Math.round((100 - x.cumPct) * 10) / 10}`).join(' ');
}

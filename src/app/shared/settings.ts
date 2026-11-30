// ค่าระบบ (B12d) — shapes from GET /api/setting + small pure helpers for the settings page.
// Ranges, defaults and every rule live in the API (utils/settingDefs); the page never validates.
export interface SettingRow {
  key: string;
  group: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  default: number;
  value: number;
}
export interface SettingGroup {
  key: string;
  label: string;
}
export type SettingForm = Record<string, number | string | null | undefined>;

export function groupSettings(groups: SettingGroup[], rows: SettingRow[]) {
  return groups.map((g) => ({ ...g, items: rows.filter((r) => r.group === g.key) })).filter((g) => g.items.length);
}

// What to PUT: the keys whose form value differs from the saved one. A number input yields a number,
// a string, or null when cleared — blanks go as '' so the API answers "ต้องเป็นจำนวนเต็ม".
export function changedSettings(rows: SettingRow[], form: SettingForm): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  for (const r of rows) {
    if (!(r.key in form)) continue;
    const raw = form[r.key];
    const v = raw === null || raw === undefined || String(raw).trim() === '' ? '' : raw;
    if (String(v).trim() !== String(r.value)) out[r.key] = v;
  }
  return out;
}

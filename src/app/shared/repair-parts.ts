// อะไหล่ในใบซ่อม (B13b) — shapes from GET /api/repair/:id (parts / waitingParts) + form-row helpers.
// Every rule (qty > 0, ≤ 2 decimals, duplicates, active parts) is the API's (utils/repairParts).
export interface PartLineView {
  sparePart: { code: string; name: string; unit: string } | null;
  partOther: string | null;
  unitOther: string | null;
  qty: number;
}
export interface PartPrefill {
  sparePartId: number | null;
  partOther: string | null;
  unitOther: string | null;
  qty: number;
}
export interface RepairParts {
  used: (PartLineView & { id: number; sparePartId: number | null })[];
  waitingRounds: { statusLogId: number; at: string; note: string | null; lines: PartLineView[] }[];
  prefill: PartPrefill[];
}
// one editable row: a master part, or "อื่นๆ" (other = true) with name + unit
export interface PartRow {
  sparePartId: number | null;
  other: boolean;
  partOther: string;
  unitOther: string;
  qty: string;
}

export const blankRow = (): PartRow => ({ sparePartId: null, other: false, partOther: '', unitOther: '', qty: '' });

const qtyText = (q: number) => String(Number(q));

export function partLineText(l: PartLineView): string {
  return l.sparePart ? `${l.sparePart.code} ${l.sparePart.name} ×${qtyText(l.qty)} ${l.sparePart.unit}` : `${l.partOther} (อื่นๆ) ×${qtyText(l.qty)} ${l.unitOther}`;
}

export function partsSummary(lines: PartLineView[]): string {
  return lines.map(partLineText).join(', ');
}

export function rowsFromPrefill(prefill: PartPrefill[] | null | undefined): PartRow[] {
  return (prefill ?? []).map((p) =>
    p.sparePartId ? { sparePartId: p.sparePartId, other: false, partOther: '', unitOther: '', qty: qtyText(p.qty) } : { sparePartId: null, other: true, partOther: p.partOther ?? '', unitOther: p.unitOther ?? '', qty: qtyText(p.qty) }
  );
}

const untouched = (r: PartRow) => !r.sparePartId && !r.partOther.trim() && !r.unitOther.trim() && !r.qty.trim();

// → the API's parts body. Untouched blank rows are dropped; a half-filled row is sent so the API
// names what's missing.
export type PartBody = { sparePartId?: number; partOther?: string; unitOther?: string; qty: string };
export function rowsToBody(rows: PartRow[]): PartBody[] {
  return rows
    .filter((r) => !untouched(r))
    .map((r): PartBody => {
      const qty = r.qty.trim();
      if (r.sparePartId && !r.other) return { sparePartId: r.sparePartId, qty };
      if (r.other) return { partOther: r.partOther.trim(), unitOther: r.unitOther.trim(), qty };
      return { qty };
    });
}

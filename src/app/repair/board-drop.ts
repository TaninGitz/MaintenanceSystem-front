// B24 — drag a technician onto a board card (user 2026-12-03). The card's allowedActions come from the
// API (repairFlow.allowedActions is the only place the rules live) — this maps them to popup choices.
interface Ref {
  id: number;
  name: string;
}
export interface DropCard {
  status: string;
  primaryTech: Ref | null;
  helpers: Ref[];
  allowedActions: string[];
}

// assign = first primary · helper = join as a helper · promoteKeep / promoteTransfer = become the primary,
// the old one stays as a helper / leaves (same choice as the transfer modal, B7)
export type DropChoice = 'assign' | 'helper' | 'promoteKeep' | 'promoteTransfer';

export const DROP_LABELS: Record<DropChoice, string> = {
  assign: 'มอบหมายเป็นช่างหลัก',
  helper: 'เข้าไปช่วย (เป็นผู้ช่วย)',
  promoteKeep: 'เป็นช่างหลักแทน — คนเดิมอยู่ช่วยต่อ',
  promoteTransfer: 'เป็นช่างหลักแทน — คนเดิมออก (โอนงาน)',
};

/** What dropping technician `techId` on this card may do — [] = not a drop target. First = default. */
export function techDropChoices(card: DropCard, techId: number): DropChoice[] {
  const can = (a: string) => card.allowedActions.includes(a);
  if (!card.primaryTech) return can('assign') ? ['assign'] : [];
  if (card.primaryTech.id === techId) return [];
  const choices: DropChoice[] = [];
  if (can('addHelper') && !card.helpers.some((h) => h.id === techId)) choices.push('helper');
  if (can('assign')) choices.push('promoteKeep', 'promoteTransfer');
  return choices;
}

/** Body for POST /api/repair/:id/action. */
export function dropBody(choice: DropChoice, techId: number) {
  return choice === 'helper' ? { action: 'addHelper', techId } : { action: 'assign', techId, keepAsHelper: choice === 'promoteKeep' };
}

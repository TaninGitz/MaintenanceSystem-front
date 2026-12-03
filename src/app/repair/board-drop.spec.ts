import { DropCard, dropBody, techDropChoices } from './board-drop';

// B24 (user 2026-12-03): drag a technician onto a board card. The card's allowedActions come from the
// API (repairFlow) — this only maps them to the choices the popup offers; it never re-implements rules.
const card = (over: Partial<DropCard> = {}): DropCard => ({
  status: 'IN_PROGRESS',
  primaryTech: { id: 1, name: 'A' },
  helpers: [],
  allowedActions: ['assign', 'addHelper'],
  ...over,
});

describe('techDropChoices', () => {
  it('no primary yet (OPEN) → assign only', () => {
    expect(techDropChoices(card({ status: 'OPEN', primaryTech: null, allowedActions: ['assign', 'cancel'] }), 7)).toEqual(['assign']);
  });

  it('no primary and no assign right → nothing', () => {
    expect(techDropChoices(card({ status: 'OPEN', primaryTech: null, allowedActions: ['cancel'] }), 7)).toEqual([]);
  });

  it('someone else is primary → help (default first) / take over keeping the old one / transfer', () => {
    expect(techDropChoices(card(), 7)).toEqual(['helper', 'promoteKeep', 'promoteTransfer']);
  });

  it('already a helper → only the take-over choices', () => {
    expect(techDropChoices(card({ helpers: [{ id: 7, name: 'B' }] }), 7)).toEqual(['promoteKeep', 'promoteTransfer']);
  });

  it('already the primary → nothing', () => {
    expect(techDropChoices(card(), 1)).toEqual([]);
  });

  it('awaiting confirm (DONE) — the API allows neither → nothing', () => {
    expect(techDropChoices(card({ status: 'DONE', allowedActions: ['confirm', 'rework'] }), 7)).toEqual([]);
  });

  it('only addHelper allowed → help only', () => {
    expect(techDropChoices(card({ allowedActions: ['addHelper'] }), 7)).toEqual(['helper']);
  });

  it('only assign allowed → take-over choices only', () => {
    expect(techDropChoices(card({ allowedActions: ['assign'] }), 7)).toEqual(['promoteKeep', 'promoteTransfer']);
  });
});

describe('dropBody — the POST /api/repair/:id/action body for a choice', () => {
  it.each([
    ['assign', { action: 'assign', techId: 7, keepAsHelper: false }],
    ['helper', { action: 'addHelper', techId: 7 }],
    ['promoteKeep', { action: 'assign', techId: 7, keepAsHelper: true }],
    ['promoteTransfer', { action: 'assign', techId: 7, keepAsHelper: false }],
  ] as const)('%s', (choice, body) => {
    expect(dropBody(choice, 7)).toEqual(body);
  });
});

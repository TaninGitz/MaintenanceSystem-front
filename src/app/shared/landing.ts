// Where each role lands after sign-in (B8). null = the home page.
// B8: technician queue · B9: board for supervisors (leaders stay on the queue — they work jobs
// on a phone too; the board is in the menu) · B16 (user 2026-11-30): requesters land on home
// (big report button + their requests); the line screen stays in the menu / home shortcuts.
const LANDING: [role: string, path: string][] = [
  ['SUPERVISOR', '/app/board'],
  ['TECHNICIAN', '/app/queue'],
  ['LEADER', '/app/queue'],
];

export function homeRouteFor(roles: string[]): string | null {
  return LANDING.find(([role]) => roles.includes(role))?.[1] ?? null;
}

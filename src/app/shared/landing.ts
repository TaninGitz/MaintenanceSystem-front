// Where each role lands after sign-in (B8). null = the generic home page.
// B8: technician queue / line screen · B9: board for supervisors (leaders stay on the queue —
// they work jobs on a phone too; the board is in the menu).
const LANDING: [role: string, path: string][] = [
  ['SUPERVISOR', '/app/board'],
  ['TECHNICIAN', '/app/queue'],
  ['LEADER', '/app/queue'],
  ['REQUESTER', '/app/line'],
  ['REQUESTER_LEAD', '/app/line'],
];

export function homeRouteFor(roles: string[]): string | null {
  return LANDING.find(([role]) => roles.includes(role))?.[1] ?? null;
}

// Where each role lands after sign-in (B8). null = the generic home page.
// B8: technician queue / line screen. B9 adds the board for supervisors.
const LANDING: [role: string, path: string][] = [
  ['TECHNICIAN', '/app/queue'],
  ['LEADER', '/app/queue'],
  ['REQUESTER', '/app/line'],
  ['REQUESTER_LEAD', '/app/line'],
];

export function homeRouteFor(roles: string[]): string | null {
  return LANDING.find(([role]) => roles.includes(role))?.[1] ?? null;
}

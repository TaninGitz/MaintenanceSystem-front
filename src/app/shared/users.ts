import { ROLE_LABELS } from './roles';

// ผู้ใช้ page helpers (B12a). Display only — every rule (department required, last ADMIN, …) is
// checked by the API (utils/userInput) and its message shown as is.
export const ROLE_ORDER = ['REQUESTER', 'REQUESTER_LEAD', 'TECHNICIAN', 'LEADER', 'SUPERVISOR', 'ADMIN'];

const ordered = (roles: string[]) => ROLE_ORDER.filter((r) => roles.includes(r));

export function rolesText(roles: string[]): string {
  const list = ordered(roles);
  return list.length ? list.map((r) => ROLE_LABELS[r] ?? r).join(', ') : '—';
}

export function toggleRole(roles: string[], code: string): string[] {
  return roles.includes(code) ? ordered(roles.filter((r) => r !== code)) : ordered([...roles, code]);
}

export function userStatusBadge(status: string): { label: string; cls: string } {
  return status === 'use' ? { label: 'ใช้งาน', cls: 'bg-success-tint text-success-ink' } : { label: 'ปิดใช้งาน', cls: 'bg-neutral-tint text-neutral-ink' };
}

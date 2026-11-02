// Display labels for the 6 role codes (spec §3; codes come from the API's utils/rbacMatrix.js).
// Thai-first with familiar English kept (ARCHITECTURE §5.2). Spec: shared/roles.spec.ts
export const ROLE_LABELS: Record<string, string> = {
  REQUESTER: 'ผู้แจ้งซ่อม',
  REQUESTER_LEAD: 'หัวหน้าไลน์',
  TECHNICIAN: 'ช่างซ่อมบำรุง',
  LEADER: 'หัวหน้าช่าง',
  SUPERVISOR: 'Supervisor', // "Supervisor ซ่อมบำรุง" is truncated in the 216px sidebar
  ADMIN: 'Admin',
};

export function roleLabel(code: string | null | undefined): string {
  if (!code) return '';
  return ROLE_LABELS[code] ?? code;
}

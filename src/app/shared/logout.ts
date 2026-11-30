// Sign-out prompt (user 2026-11-30). Own file: the layout is in the initial bundle, so it must not
// pull in shared/repair.
//
// My WorkLog keeps running after I sign out (cut at 8 h by the B7c job), so say which job is still
// timing. rows = my jobs from GET /api/repair/queue (mine).
export function logoutWarning(rows: { code: string; myWorkingSince?: string | null }[]): string | null {
  const running = rows.filter((r) => r.myWorkingSince).map((r) => r.code);
  return running.length ? `คุณยังจับเวลางาน ${running.join(', ')} อยู่ — ออกจากระบบแล้วเวลายังเดินต่อ (กด "หยุดทำ" ก่อนถ้าเลิกทำแล้ว)` : null;
}

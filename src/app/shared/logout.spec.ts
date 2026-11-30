import { logoutWarning } from './logout';

describe('logoutWarning (sign out while my WorkLog is still running)', () => {
  it('names the job(s) whose timer is running', () => {
    expect(logoutWarning([{ code: 'MR-2611-0001', myWorkingSince: '2026-11-30T01:00:00Z' }, { code: 'MR-2611-0002', myWorkingSince: null }])).toBe(
      'คุณยังจับเวลางาน MR-2611-0001 อยู่ — ออกจากระบบแล้วเวลายังเดินต่อ (กด "หยุดทำ" ก่อนถ้าเลิกทำแล้ว)'
    );
  });
  it('none running / no rows → null', () => {
    expect(logoutWarning([{ code: 'MR-2611-0002', myWorkingSince: null }])).toBeNull();
    expect(logoutWarning([])).toBeNull();
  });
});

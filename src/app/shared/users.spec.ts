import { describe, expect, it } from 'vitest';
import { rolesText, toggleRole, userStatusBadge, ROLE_ORDER } from './users';

describe('users page helpers (B12a)', () => {
  it('ROLE_ORDER = the 6 roles, workflow order', () => {
    expect(ROLE_ORDER).toEqual(['REQUESTER', 'REQUESTER_LEAD', 'TECHNICIAN', 'LEADER', 'SUPERVISOR', 'ADMIN']);
  });

  it('rolesText: Thai labels in ROLE_ORDER, whatever the input order', () => {
    expect(rolesText(['ADMIN', 'TECHNICIAN'])).toBe('ช่างซ่อมบำรุง, Admin');
    expect(rolesText([])).toBe('—');
  });

  it('toggleRole adds / removes and keeps ROLE_ORDER', () => {
    expect(toggleRole(['LEADER'], 'TECHNICIAN')).toEqual(['TECHNICIAN', 'LEADER']);
    expect(toggleRole(['TECHNICIAN', 'LEADER'], 'LEADER')).toEqual(['TECHNICIAN']);
  });

  it('userStatusBadge', () => {
    expect(userStatusBadge('use').label).toBe('ใช้งาน');
    expect(userStatusBadge('inactive').label).toBe('ปิดใช้งาน');
  });
});

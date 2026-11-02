import { ROLE_LABELS, roleLabel } from './roles';

describe('roleLabel', () => {
  it('has a Thai label for each of the 6 spec roles (§3)', () => {
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(
      ['ADMIN', 'LEADER', 'REQUESTER', 'REQUESTER_LEAD', 'SUPERVISOR', 'TECHNICIAN'].sort()
    );
  });

  it('maps role codes to the label shown in the sidebar', () => {
    expect(roleLabel('REQUESTER')).toBe('ผู้แจ้งซ่อม');
    expect(roleLabel('REQUESTER_LEAD')).toBe('หัวหน้าไลน์');
    expect(roleLabel('TECHNICIAN')).toBe('ช่างซ่อมบำรุง');
    expect(roleLabel('LEADER')).toBe('หัวหน้าช่าง');
    expect(roleLabel('SUPERVISOR')).toBe('Supervisor');
    expect(roleLabel('ADMIN')).toBe('Admin');
  });

  it('unknown code falls back to the raw code; missing → empty', () => {
    expect(roleLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
    expect(roleLabel('')).toBe('');
    expect(roleLabel(undefined)).toBe('');
  });
});

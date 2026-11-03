import { departmentLabel, lineLabel } from './master-label';

describe('lineLabel (mockup: "Line A1 · Press")', () => {
  it('code + name', () => {
    expect(lineLabel({ code: 'A1', name: 'Press' })).toBe('Line A1 · Press');
  });

  it('code only when the name is blank', () => {
    expect(lineLabel({ code: 'A1', name: '' })).toBe('Line A1');
    expect(lineLabel({ code: 'A1', name: '  ' })).toBe('Line A1');
  });

  it('marks a deleted line (still referenced by old data)', () => {
    expect(lineLabel({ code: 'A1', name: 'Press', status: 'delete' })).toBe('Line A1 · Press (ลบแล้ว)');
  });

  it('dash for none', () => {
    expect(lineLabel(null)).toBe('—');
    expect(lineLabel(undefined)).toBe('—');
  });
});

describe('departmentLabel', () => {
  it('name, with "(ลบแล้ว)" when deleted, dash for none', () => {
    expect(departmentLabel({ code: 'PROD1', name: 'ฝ่ายผลิต 1' })).toBe('ฝ่ายผลิต 1');
    expect(departmentLabel({ code: 'PROD1', name: 'ฝ่ายผลิต 1', status: 'delete' })).toBe('ฝ่ายผลิต 1 (ลบแล้ว)');
    expect(departmentLabel({ code: 'PROD1', name: '' })).toBe('PROD1');
    expect(departmentLabel(null)).toBe('—');
  });
});

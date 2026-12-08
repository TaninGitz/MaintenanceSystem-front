import { DEACTIVATE_REASONS, deactivateReasonLabel, deactivateReasonMissing, groupByLine, inactiveReasonText, machineChangesText, machineImportNote, machineQrUrl, modelOptions } from './machine';

describe('machineQrUrl (QR = URL to the request form, user decision B4a)', () => {
  it('origin + /r/ + code', () => {
    expect(machineQrUrl('http://10.121.1.50', 'M-PRESS-03')).toBe('http://10.121.1.50/r/M-PRESS-03');
  });

  it('tolerates a trailing slash / base path on the origin', () => {
    expect(machineQrUrl('http://ms.local/', 'M-1')).toBe('http://ms.local/r/M-1');
    expect(machineQrUrl('http://ms.local/maint/', 'M-1')).toBe('http://ms.local/maint/r/M-1');
  });

  it('encodes the code (codes are ASCII today, but never trust that inside a URL)', () => {
    expect(machineQrUrl('http://ms.local', 'A B')).toBe('http://ms.local/r/A%20B');
  });
});

describe('groupByLine (mockup list: "LINE A1 · PRESS" then its machines)', () => {
  const line = (id: number, code: string, name = code) => ({ id, code, name });
  const m = (code: string, l: ReturnType<typeof line>) => ({ code, line: l });

  it('groups by line, lines by code, machines by code', () => {
    const A1 = line(1, 'A1', 'Press');
    const B2 = line(2, 'B2', 'Welding');
    const groups = groupByLine([m('M-WELD-02', B2), m('M-PRESS-02', A1), m('M-WELD-01', B2), m('M-PRESS-01', A1)]);
    expect(groups.map((g) => g.line.code)).toEqual(['A1', 'B2']);
    expect(groups[0].machines.map((x) => x.code)).toEqual(['M-PRESS-01', 'M-PRESS-02']);
    expect(groups[1].machines.map((x) => x.code)).toEqual(['M-WELD-01', 'M-WELD-02']);
  });

  it('natural order for numbered codes (A2 before A10)', () => {
    const groups = groupByLine([m('M-10', line(10, 'A10')), m('M-2', line(2, 'A2'))]);
    expect(groups.map((g) => g.line.code)).toEqual(['A2', 'A10']);
  });

  it('empty in → empty out', () => {
    expect(groupByLine([])).toEqual([]);
  });
});

describe('modelOptions (B14a machine form dropdown)', () => {
  const models = [
    { id: 1, name: 'Press 200T', status: 'use' },
    { id: 2, name: 'Spot Weld SW-5', status: 'use' },
  ];

  it('active models; nothing extra when the machine has none / an active one', () => {
    expect(modelOptions(models, null)).toEqual([
      { id: 1, label: 'Press 200T' },
      { id: 2, label: 'Spot Weld SW-5' },
    ]);
    expect(modelOptions(models, { id: 2, name: 'Spot Weld SW-5', status: 'use' })).toHaveLength(2);
  });

  it("keeps the machine's own model selectable when it was deactivated since (marked)", () => {
    expect(modelOptions(models, { id: 9, name: 'Kito', status: 'inactive' })).toEqual([
      { id: 9, label: 'Kito (ปิดใช้งาน)' },
      { id: 1, label: 'Press 200T' },
      { id: 2, label: 'Spot Weld SW-5' },
    ]);
  });
});

// B32 (user 2026-12-04): why a machine was deactivated — labels mirror API utils/machineStatus.
describe('DEACTIVATE_REASONS / deactivateReasonLabel', () => {
  it('same categories as the API, OTHER last', () => {
    expect(DEACTIVATE_REASONS.map((r) => r.code)).toEqual(['RETIRED', 'MAJOR_REPAIR', 'RELOCATED', 'IDLE', 'OTHER']);
  });
  it('code → Thai label; unknown / null → empty', () => {
    expect(deactivateReasonLabel('MAJOR_REPAIR')).toBe('ชำรุด รอซ่อมใหญ่');
    expect(deactivateReasonLabel('NOPE')).toBe('');
    expect(deactivateReasonLabel(null)).toBe('');
  });
});

describe('inactiveReasonText — one line under the "ปิดใช้งาน" badge', () => {
  it('category + detail', () => {
    expect(inactiveReasonText({ reasonCode: 'OTHER', reasonText: 'น้ำท่วม' })).toBe('อื่นๆ · น้ำท่วม');
  });
  it('category alone', () => {
    expect(inactiveReasonText({ reasonCode: 'IDLE', reasonText: null })).toBe('หยุดใช้ชั่วคราว');
  });
  it('deactivated before B32 (no row) → ไม่ระบุเหตุผล', () => {
    expect(inactiveReasonText(null)).toBe('ไม่ระบุเหตุผล');
    expect(inactiveReasonText(undefined)).toBe('ไม่ระบุเหตุผล');
  });
});

describe('deactivateReasonMissing — form check before sending', () => {
  it('no category', () => {
    expect(deactivateReasonMissing('', '')).toMatch(/เลือกเหตุผล/);
  });
  it('OTHER needs a detail (blank does not count)', () => {
    expect(deactivateReasonMissing('OTHER', '   ')).toMatch(/รายละเอียด/);
    expect(deactivateReasonMissing('OTHER', 'x')).toBeNull();
  });
  it('other categories: detail optional', () => {
    expect(deactivateReasonMissing('RETIRED', '')).toBeNull();
  });
  it('detail over 200 characters', () => {
    expect(deactivateReasonMissing('IDLE', 'ก'.repeat(201))).toMatch(/200/);
    expect(deactivateReasonMissing('IDLE', 'ก'.repeat(200))).toBeNull();
  });
});

describe('machine import preview (B39)', () => {
  it('machineChangesText: name / line / model, blank model = ไม่ระบุ', () => {
    expect(
      machineChangesText({ name: { from: 'A', to: 'B' }, line: { from: 'WS', to: 'WD' }, model: { from: 'X', to: '' } }),
    ).toBe('ชื่อ: A → B · ไลน์: WS → WD · รุ่น: X → ไม่ระบุ');
    expect(machineChangesText({ model: { from: '', to: 'Y' } })).toBe('รุ่น: ไม่ระบุ → Y');
    expect(machineChangesText(null)).toBe('');
  });

  it('machineImportNote: new models have no template yet', () => {
    expect(machineImportNote([], false)).toBe('');
    expect(machineImportNote(['K-500'], false)).toBe('จะสร้างรุ่นใหม่ 1 รุ่น: K-500 — ยังไม่มีแม่แบบ เครื่องใหม่ของรุ่นนี้จึงยังไม่มีโครงสร้าง Component');
    expect(machineImportNote(['K-500', 'Z'], true)).toBe('สร้างรุ่นใหม่แล้ว 2 รุ่น: K-500, Z — ยังไม่มีแม่แบบ เครื่องใหม่ของรุ่นนี้จึงยังไม่มีโครงสร้าง Component');
  });
});

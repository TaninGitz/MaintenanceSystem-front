import { templateChangesText, templateImportNote, templatePathText } from './model-template-import';

describe('model template import view (B40)', () => {
  it('templatePathText: levels joined with >', () => {
    expect(templatePathText(['Hydraulic', 'Pump', 'Seal'])).toBe('Hydraulic > Pump > Seal');
    expect(templatePathText(['Motor'])).toBe('Motor');
    expect(templatePathText([])).toBe('');
  });

  it('templateChangesText: name / type / status, blank type = ไม่ระบุ', () => {
    expect(templateChangesText({ name: { from: 'Motor', to: 'MOTOR' }, type: { from: 'Pump', to: '' } })).toBe('ชื่อ: Motor → MOTOR · ประเภท: Pump → ไม่ระบุ');
    expect(templateChangesText({ status: { from: 'inactive', to: 'use' } })).toBe('เปิดใช้งานกลับ');
    expect(templateChangesText({ status: { from: 'use', to: 'inactive' } })).toBe('');
    expect(templateChangesText({ type: { from: '', to: 'Seal' } })).toBe('ประเภท: ไม่ระบุ → Seal');
    expect(templateChangesText(null)).toBe('');
  });

  it('templateImportNote: deactivations, new models and new types — before and after', () => {
    expect(templateImportNote({ deactivate: 0, newModels: [], newTypes: [] }, false)).toBe('');
    expect(templateImportNote({ deactivate: 2, newModels: ['K-500'], newTypes: ['Gear', 'Belt'] }, false)).toBe(
      'จะปิดใช้งาน 2 จุดที่ไม่มีในไฟล์ · จะสร้างรุ่นใหม่ 1 รุ่น: K-500 · จะสร้างประเภทใหม่ 2 ประเภท: Gear, Belt',
    );
    expect(templateImportNote({ deactivate: 1, newModels: [], newTypes: [] }, true)).toBe('ปิดใช้งานแล้ว 1 จุดที่ไม่มีในไฟล์');
    expect(templateImportNote({ deactivate: 0, newModels: ['K'], newTypes: ['G'] }, true)).toBe('สร้างรุ่นใหม่แล้ว 1 รุ่น: K · สร้างประเภทใหม่แล้ว 1 ประเภท: G');
  });
});

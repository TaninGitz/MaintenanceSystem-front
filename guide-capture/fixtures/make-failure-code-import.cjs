// B41 fixture: failure-code import preview for the guide (topics.mjs master-codes-import).
// Rows match the guide DB (Press_MS_guide) codes — rebuild after the guide DB codes change:
//   cd maintenance-system-api && node ../maintenance-system-front/guide-capture/fixtures/make-failure-code-import.cjs ../maintenance-system-front/guide-capture/fixtures/failure-code-import.xlsx
const ExcelJS = require(process.cwd() + '/node_modules/exceljs');
const out = process.argv[2];
(async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Failure code');
  ws.columns = [{ header: 'กลุ่ม', width: 12 }, { header: 'รหัส', width: 14 }, { header: 'ชื่อ', width: 36 }, { header: 'ประเภท Component', width: 40 }];
  ws.addRows([
    ['อาการ', 'S-04', 'รั่ว / ซึม', 'Cylinder, Pump, Seal, Valve'], // update: name
    ['อาการ', 'S-10', 'สั่นผิดปกติ', 'Motor, Gear box'], // new + new type
    ['สาเหตุ', 'C-08', 'มีสิ่งแปลกปลอม', 'ทั่วไป'], // new, general
    ['การแก้ไข', 'A-01', 'เปลี่ยน', 'ทั่วไป'], // same
    ['สาเหตุ', 'S-02', 'เสียงดังผิดปกติ', ''], // error: group change
  ]);
  await wb.xlsx.writeFile(out);
  console.log('wrote', out);
})();

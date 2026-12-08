// B42 fixture: machine import preview for the guide (topics.mjs master-machine-import).
// Rows match the guide DB (Press_MS_guide) machines / lines / models — rebuild after those change:
//   cd maintenance-system-api && node ../maintenance-system-front/guide-capture/fixtures/make-machine-import.cjs ../maintenance-system-front/guide-capture/fixtures/machine-import.xlsx
const ExcelJS = require(process.cwd() + '/node_modules/exceljs');
const out = process.argv[2];
(async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('เครื่องจักร');
  ws.columns = [{ header: 'รหัสเครื่อง', width: 16 }, { header: 'ชื่อ', width: 32 }, { header: 'รหัสไลน์', width: 12 }, { header: 'รุ่น', width: 24 }];
  ws.addRows([
    ['MC-W3', 'เครื่องล้าง W3', 'WS', 'Washer WS-1200'], // new — gets the model's template
    ['MC-S6', 'Spot Weld S6', 'SG', 'Spot Weld SW-5'], // update — moves line WD → SG
    ['MC-A5', 'Press A5', 'SG', 'Press 200T'], // same
    ['MC-R1', 'เครื่องม้วนเหล็ก R1', 'SG', 'Roller RM-3'], // new + new model (no template)
    ['MC-X1', 'เครื่องทดสอบ', 'XX', ''], // error — no such line
  ]);
  await wb.xlsx.writeFile(out);
  console.log('wrote', out);
})();

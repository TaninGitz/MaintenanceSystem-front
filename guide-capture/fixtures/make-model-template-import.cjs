// B44 fixture: model template import preview for the guide (topics.mjs master-model-import).
// Rows match the guide DB (Press_MS_guide) templates / types — rebuild after those change:
//   cd maintenance-system-api && node ../maintenance-system-front/guide-capture/fixtures/make-model-template-import.cjs ../maintenance-system-front/guide-capture/fixtures/model-template-import.xlsx
const ExcelJS = require(process.cwd() + '/node_modules/exceljs');
const out = process.argv[2];
(async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('แม่แบบ Component');
  ws.columns = [{ header: 'รุ่น', width: 24 }, { header: 'ชั้น 1', width: 24 }, { header: 'ชั้น 2', width: 24 }, { header: 'ชั้น 3', width: 24 }, { header: 'ประเภท Component', width: 24 }];
  ws.addRows([
    // Water Pump WP-2 (guide DB: ปั๊มน้ำประปา > ซีลกันน้ำ, มอเตอร์ปั๊ม, สวิตช์แรงดัน)
    ['Water Pump WP-2', 'ปั๊มน้ำประปา', '', '', 'Pump'], // same
    ['Water Pump WP-2', 'ปั๊มน้ำประปา', 'ซีลกันน้ำ', '', 'Seal'], // same
    ['Water Pump WP-2', 'ปั๊มน้ำประปา', 'ใบพัดปั๊ม', '', 'Impeller'], // new + new type
    ['Water Pump WP-2', 'มอเตอร์ปั๊ม', '', '', 'Motor'], // same
    ['Water Pump WP-2', 'ตู้ควบคุมปั๊ม', 'เบรกเกอร์', '', 'Electrical'], // new; its parent is created (extra row)
    // สวิตช์แรงดัน left out → turned off (extra row)
    ['Booster Pump BP-1', 'ปั๊มเสริมแรงดัน', '', '', 'Pump'], // new model
    ['Generator GEN-100', 'เครื่องยนต์ดีเซล', '', 'หัวฉีด', ''], // error (level 2 blank) → the whole model is skipped
    ['Generator GEN-100', 'ชุดควบคุม ATS', '', '', 'Electrical'],
  ]);
  await wb.xlsx.writeFile(out);
  console.log('wrote', out);
})();

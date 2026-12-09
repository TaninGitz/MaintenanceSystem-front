// B20 — guide topics: what to capture and what to say (web-guide-feature-howto.md §4).
// Text rules (validateGuides enforces them): no people's names, employee codes, repair
// numbers, machine codes, card numbers, dates/durations, routes or "permission".
//
// step fields:
//   image   file name in public/guide/ (without .jpg)
//   as      demo account to sign in with (null = signed out)
//   password () => password for `as` (default demo1234) — req05's temp one comes from scenario.mjs
//   go      async (page) => navigate / prepare. NEVER submit anything: repairs can't be deleted.
//   device  'phone' (default) | 'tablet' | 'desktop' | 'wide' — viewport (capture.mjs DEVICES)
//   frame   image width: phone = full page · tablet/desktop = <main> · 'tight' = shot elements only (dialogs)
//   dialog  true = the step opens a sweetalert2 popup to shoot (capture doesn't wait for it to close)
//   shoot   page => [locators] — the image covers their union (top to bottom)
//   marks   [[page => locator, 'คำอธิบาย'], ...] — box n = index + 1

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const byText = (page, sel, text) => page.locator(sel, { hasText: text }).first();
// a repair row — not the "+ แจ้งซ่อม" link (/app/repairs/new)
const repairLink = (page, machine) =>
  (machine ? page.locator('main tr', { hasText: machine }) : page.locator('main')).locator('a[href*="/app/repairs/"]:not([href$="/new"])').first();
// a direct child of the form (heading + its input) — rows are a <div> or a <label> (repair-new)
const formRow = (page, heading) => page.locator('main form > *', { hasText: heading }).first();
// the routed page's own elements — <main> itself stretches to the bottom of the screen
const pageContent = (page) => page.locator('main > :not(router-outlet) > *');
const repairRow = (page) => repairLink(page).locator('xpath=ancestor::tr[1]');
// app-modal's white panel (shared/modal) — the one whose title matches
const modalPanel = (page, title) => page.locator('.fixed.inset-0.z-50 > div', { has: page.locator('h3', { hasText: title }) }).first();
// a board card (repair-board) by machine code — codes come from scenario.mjs, never shown in the text
const boardCard = (page, machine) => page.locator('main article', { hasText: machine }).first();
const lineSection = (page, label) => page.locator(`main section[aria-label="${label}"]`).first();
async function openLine(page, code) {
  await page.goto('app/line');
  const pick = page.locator('main select[aria-label="เลือกไลน์"]');
  await pick.waitFor();
  const label = await pick
    .locator('option', { hasText: new RegExp('^\\s*' + code + ' ') })
    .first()
    .textContent();
  await pick.selectOption({ label: label.trim() });
  await lineSection(page, 'สถานะเครื่อง').waitFor();
}
// B24 — drag a technician row (board panel) onto a card with the mouse, as a person would
async function dragTechOnto(page, from, to) {
  const a = await from.boundingBox();
  const t = await to.boundingBox();
  await page.mouse.move(a.x + 30, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + a.height / 2 + 10, { steps: 4 });
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 15 });
  await page.mouse.up();
}
// B29 — the status legend / filter row of the board's technician panel
const techLegend = (page) => lineSection(page, 'ภาระงานของช่าง').locator('[role=group]').first();
async function openBoard(page) {
  await page.goto('app/board');
  await lineSection(page, 'ภาระงานของช่าง').waitFor();
}
// repair detail of the scenario's in-progress job (MC-A2), work-log card unfolded
async function openWorkLogs(page) {
  await openBoard(page);
  await boardCard(page, 'MC-A2').locator('a').first().click();
  await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
  const card = lineSection(page, 'บันทึกเวลาทำงาน');
  await card.waitFor();
  if (!(await card.locator('details[open]').count())) await card.locator('summary').click();
}

// B37 — factory layout: a machine box by code (its aria-label starts with the code)
const layoutBox = (page, code) => page.locator(`main .layout-canvas button[aria-label^="${code} "]`).first();
async function openLayout(page) {
  await page.goto('app/layout');
  await page.locator('main .layout-canvas button').first().waitFor();
}

// ---- round 3 (admin) helpers
// req05 = a new employee on the temp password scenario.mjs set (out/ is gitignored)
const newUserPassword = () => JSON.parse(fs.readFileSync(new URL('./out/new-user.json', import.meta.url), 'utf8')).password;
const masterTab = async (page, tab) => {
  await page.goto('app/master?tab=' + tab);
  await page.locator('main nav[aria-label="หมวด Master data"]').waitFor();
};
const tabBar = (page) => page.locator('main nav[aria-label="หมวด Master data"]');
const card = (page, n = 0) => page.locator('main section.card').nth(n);
// a machine row in the master list (B32) — by its code
const machineRow = (page, code) => page.locator('main div.rounded-2xl', { has: page.locator('span.font-mono', { hasText: code }) }).first();
const row = (page, text) => page.locator('main tr', { hasText: text }).first();
const pageTitle = (page) => page.locator('main h2').first();

const section = (page, heading) =>
  page
    .locator('main section, main .card', {
      has: page.locator('h3', { hasText: heading }),
    })
    .first();

export const TOPICS = [
  {
    id: 'sign-in',
    title: 'เข้าสู่ระบบ',
    public: true,
    routes: ['/sign-in'],
    note: 'เข้าครั้งแรกด้วยรหัสผ่านที่ได้รับ ระบบจะให้ตั้งรหัสผ่านใหม่ก่อนใช้งาน · ลืมรหัสผ่าน ติดต่อหัวหน้าหรือ Admin เพื่อรีเซ็ต',
    steps: [
      {
        image: 'sign-in-1',
        alt: 'หน้าเข้าสู่ระบบ ส่วนกรอกรหัสพนักงาน',
        as: null,
        go: (page) => page.goto('sign-in'),
        shoot: (page) => [page.locator('header').first(), page.locator('form')],
        marks: [
          [
            (page) =>
              page.locator('label', {
                has: page.locator('input[name=employeeCode]'),
              }),
            'พิมพ์รหัสพนักงานของคุณ',
          ],
          [
            (page) =>
              page.locator('label', {
                has: page.locator('input[name=password]'),
              }),
            'พิมพ์รหัสผ่าน',
          ],
          [(page) => page.locator('form button[type=submit]'), 'กด "เข้าสู่ระบบ" — ระบบจะพาไปหน้าที่ใช้งานประจำตามตำแหน่งของคุณ'],
        ],
      },
      {
        image: 'sign-in-2',
        alt: 'หน้าเข้าสู่ระบบ ส่วนแตะบัตรพนักงาน',
        as: null,
        go: (page) => page.goto('sign-in'),
        shoot: (page) => [page.locator('main section').first()],
        marks: [
          [(page) => page.locator('main section h1'), 'มีบัตรพนักงาน แตะบัตรที่เครื่องอ่านได้เลย ไม่ต้องคลิกช่องใดก่อน'],
          [(page) => page.locator('main section .badge').first(), 'ป้าย "พร้อมอ่านบัตร" สีเขียว = หน้าจอพร้อมรับบัตร'],
        ],
      },
      {
        image: 'sign-in-3',
        alt: 'หน้าตั้งรหัสผ่านใหม่เมื่อเข้าครั้งแรก',
        as: 'req05',
        password: newUserPassword,
        go: (page) => page.waitForURL(/change-password/),
        shoot: (page) => [page.locator('form')],
        marks: [
          [(page) => page.locator('form h1').locator('..'), 'เข้าครั้งแรกด้วยรหัสชั่วคราวที่ได้รับ ระบบจะพามาหน้านี้ก่อนเสมอ'],
          [(page) => page.locator('label', { has: page.locator('input[name=old]') }), 'พิมพ์รหัสชั่วคราวที่ได้รับ'],
          [(page) => page.locator('label', { has: page.locator('input[name=new]') }), 'ตั้งรหัสผ่านใหม่ อย่างน้อย 6 ตัวอักษร'],
          [(page) => page.locator('form button[type=submit]'), 'กด "บันทึกรหัสผ่านใหม่" แล้วเข้าใช้งานได้ทันที'],
        ],
      },
    ],
  },
  {
    id: 'home',
    title: 'หน้าหลักผู้แจ้งซ่อม',
    permission: 'repair.create',
    routes: ['/app/home'],
    steps: [
      {
        image: 'home-1',
        alt: 'หน้าหลักของผู้แจ้งซ่อม',
        as: 'req01',
        go: (page) => page.goto('app/home'),
        shoot: (page) => [page.locator('header').first(), pageContent(page)],
        marks: [
          [(page) => page.locator('main a[aria-label="แจ้งซ่อม"]'), 'ปุ่ม "แจ้งซ่อม" — เริ่มแจ้งเครื่องเสียได้จากตรงนี้'],
          [(page) => page.locator('main a[href$="impact=LINE_STOP"]').locator('..'), 'สรุปจำนวนใบ — กดการ์ดเพื่อดูรายการใบนั้น'],
          [(page) => section(page, 'ใบของฉันที่ยังไม่ปิด'), 'ใบที่คุณแจ้งและยังไม่ปิด พร้อมสถานะล่าสุด — กดเพื่อดูรายละเอียด'],
          [(page) => byText(page, 'main a', 'ใบแจ้งซ่อม').locator('..'), 'ทางลัดไปหน้าอื่นที่คุณใช้งานได้'],
          [(page) => page.locator('header button[aria-label="วิธีใช้งาน"]'), 'ปุ่ม ? เปิดคู่มือนี้ได้ทุกหน้า'],
        ],
      },
    ],
  },
  {
    id: 'machine-qr',
    title: 'สแกน QR ที่เครื่อง',
    permission: 'repair.create',
    routes: ['/app/m/:code'],
    note: 'ใช้กล้องมือถือสแกน QR ที่ติดอยู่บนเครื่อง ถ้ายังไม่ได้เข้าสู่ระบบ จะให้เข้าสู่ระบบก่อนแล้วพากลับมาหน้าเครื่องเอง',
    steps: [
      {
        image: 'machine-qr-1',
        alt: 'หน้าเครื่องจักรหลังสแกน QR',
        as: 'req01',
        go: (page) => page.goto('app/m/MC-A1'),
        shoot: (page) => [page.locator('header').first(), pageContent(page)],
        marks: [
          [(page) => page.locator('main h2').locator('..').locator(':scope > :not(a)'), 'ชื่อเครื่อง รุ่น และไลน์ของเครื่องที่สแกน — ตรวจว่าเป็นเครื่องที่เสียจริง'],
          [(page) => byText(page, 'main a', 'แจ้งซ่อมเครื่องนี้'), 'กด "แจ้งซ่อมเครื่องนี้" — ฟอร์มจะเลือกเครื่องให้แล้ว'],
        ],
      },
    ],
  },
  {
    id: 'repair-new',
    title: 'แจ้งซ่อม',
    permission: 'repair.create',
    routes: ['/app/repairs/new'],
    steps: [
      {
        image: 'repair-new-1',
        alt: 'ฟอร์มแจ้งซ่อม ส่วนเครื่องจักรและผลกระทบ',
        as: 'req01',
        go: (page) => page.goto('app/repairs/new?machine=MC-A1'),
        shoot: (page) => [page.locator('header').first(), formRow(page, 'เวลาเครื่องหยุด')],
        marks: [
          [(page) => formRow(page, 'เครื่องจักร'), 'เลือกเครื่อง — พิมพ์รหัสหรือชื่อเครื่อง (สแกน QR มาจะเลือกไว้ให้แล้ว)'],
          [(page) => page.locator('main fieldset').first(), 'เลือกผลกระทบ: "เครื่องหยุด (Line stop)" เมื่อไลน์ผลิตไม่ได้ / "เดินได้แต่ผิดปกติ" / "กระทบคุณภาพ" · ขอให้ช่างมาติดตั้งอุปกรณ์เสริม เลือก "Job modify"'],
          [(page) => formRow(page, 'เวลาเครื่องหยุด'), 'เวลาที่เครื่องเริ่มหยุดหรือผิดปกติ — ใส่ย้อนหลังได้ถ้าแจ้งช้า'],
        ],
      },
      {
        image: 'repair-new-2',
        alt: 'ฟอร์มแจ้งซ่อม ส่วนอาการ รูป และปุ่มส่ง',
        as: 'req01',
        go: (page) => page.goto('app/repairs/new?machine=MC-A1'),
        shoot: (page) => [formRow(page, 'จุดที่เสีย'), byText(page, 'main button', 'ส่งใบแจ้งซ่อม')],
        marks: [
          [(page) => formRow(page, 'จุดที่เสีย'), 'จุดที่เสีย — ไม่แน่ใจเว้นไว้ได้'],
          [(page) => formRow(page, 'อาการ'), 'เลือกอาการที่เห็น (บังคับ) — ไม่มีในรายการเลือก "อื่นๆ" แล้วพิมพ์เอง'],
          [(page) => formRow(page, 'รายละเอียด'), 'อธิบายเพิ่มให้ช่างเข้าใจ เช่น เกิดตอนไหน มีเสียงหรือกลิ่นอะไร'],
          [(page) => page.locator('main label', { hasText: '+' }).first(), 'แนบรูปจุดที่เสีย ได้ไม่เกิน 5 รูป'],
          [(page) => byText(page, 'main button', 'ส่งใบแจ้งซ่อม'), 'กด "ส่งใบแจ้งซ่อม" — ช่างจะได้รับแจ้งเตือนทันที'],
        ],
      },
      // B31 — Job modify (B30): ask MM to install an accessory, not a Breakdown
      {
        image: 'repair-new-3',
        alt: 'ฟอร์มแจ้งซ่อมแบบ Job modify ขอติดตั้งอุปกรณ์เสริม',
        as: 'req01',
        go: async (page) => {
          await page.goto('app/repairs/new?machine=MC-A1');
          await page.locator('main fieldset label', { hasText: 'Job modify' }).click();
          await page.locator('main input[name=stoppedTime]').waitFor({ state: 'detached' });
          await page.locator('main textarea[name=detail]').fill('ขอติดตั้งพัดลมเป่าชิ้นงานที่ทางออกแม่พิมพ์ 1 ตัว'); // typed only — never sent
        },
        shoot: (page) => [page.locator('main fieldset').first(), byText(page, 'main button', 'ส่งใบแจ้งซ่อม')],
        marks: [
          [(page) => page.locator('main fieldset label', { hasText: 'Job modify' }), 'เลือก "Job modify" เมื่อต้องการให้ช่างมาติดตั้งหรือดัดแปลงอุปกรณ์เสริม — ไม่ใช่เครื่องเสีย จึงไม่นับเป็น Breakdown / Downtime'],
          [(page) => formRow(page, 'จุดที่ติดตั้ง'), 'จุดที่จะให้ติดตั้ง — ไม่แน่ใจเว้นไว้ได้'],
          [(page) => formRow(page, 'รายละเอียดงาน'), 'บอกว่าต้องการติดตั้งอะไร ตรงไหน (บังคับ) — ไม่ต้องเลือกอาการหรือเวลาเครื่องหยุด'],
          [(page) => byText(page, 'main button', 'ส่งใบแจ้งซ่อม'), 'กด "ส่งใบแจ้งซ่อม" — ขั้นต่อไปเหมือนใบซ่อม: ช่างรับงาน → ทำเสร็จ → หัวหน้าไลน์ยืนยัน'],
        ],
      },
    ],
  },
  {
    id: 'repair-track',
    title: 'ติดตามใบแจ้งซ่อม',
    permission: ['repair.create', 'repair.view.dept'],
    routes: ['/app/repairs', '/app/repairs/:id'],
    note: 'ใบแจ้งซ่อมลบไม่ได้ — แจ้งผิดให้กดยกเลิกในหน้ารายละเอียด ทำได้ก่อนช่างเริ่มซ่อม (ผู้แจ้งยกเลิกใบของตัวเอง · หัวหน้าไลน์ยกเลิกใบของแผนกได้)',
    steps: [
      {
        image: 'repair-track-1',
        alt: 'รายการใบแจ้งซ่อม',
        as: 'req01',
        go: (page) => page.goto('app/repairs'),
        shoot: (page) => [page.locator('header').first(), repairRow(page)],
        marks: [
          [(page) => byText(page, 'main button', 'ยังไม่ปิด').locator('..'), 'แท็บกรองตามสถานะ — "ยังไม่ปิด" คือใบที่ยังต้องติดตาม'],
          [(page) => page.locator('main input[aria-label="ค้นหาใบแจ้งซ่อม"], main select'), 'ค้นหาและกรองตามวันที่ ผลกระทบ ไลน์ หรือเฉพาะใบของฉัน'],
          [(page) => repairRow(page), 'กดที่ใบเพื่อดูรายละเอียดและความคืบหน้า'],
        ],
      },
      {
        image: 'repair-track-2',
        alt: 'รายละเอียดใบแจ้งซ่อม ส่วนบน',
        as: 'req01',
        go: async (page) => {
          await page.goto('app/repairs');
          await repairLink(page, 'MC-A3').click(); // mock open job with photos + a technician
          await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
        },
        shoot: (page) => [page.locator('header').first(), section(page, 'ข้อมูลที่แจ้ง')],
        marks: [
          [(page) => page.locator('main h2').first().locator('..'), 'สถานะปัจจุบันของใบ (รอรับเรื่อง / กำลังซ่อม / รออะไหล่ / รอยืนยัน / ปิดงาน)'],
          [
            (page) => page.locator('main').getByText('Downtime สุทธิ', { exact: true }).locator('../..'),
            'ตัวเลขสรุป: Downtime, Response time (เวลาจนช่างรับงาน), Man-hour และจำนวนรอบซ่อม',
          ],
          [(page) => section(page, 'ข้อมูลที่แจ้ง'), 'ข้อมูลที่แจ้งไว้ และช่างหลักที่รับผิดชอบ'],
        ],
      },
      {
        image: 'repair-track-3',
        alt: 'รายละเอียดใบแจ้งซ่อม ส่วนช่างและประวัติ',
        as: 'req01',
        go: async (page) => {
          await page.goto('app/repairs');
          await repairLink(page, 'MC-A3').click(); // mock open job with photos + a technician
          await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
        },
        shoot: (page) => [section(page, 'รูป'), section(page, 'ประวัติ')],
        marks: [
          [(page) => section(page, 'รูป'), 'รูปที่แนบตอนแจ้งและหลังซ่อม — กดเพื่อดูภาพใหญ่'],
          [(page) => section(page, 'ช่างในงาน'), 'ช่างที่อยู่ในงานนี้'],
          [(page) => section(page, 'ประวัติ'), 'ประวัติทุกขั้นตั้งแต่แจ้งจนปิดงาน — ดูได้ว่าตอนนี้ถึงขั้นไหน'],
        ],
      },
      // B27 — the B26 export buttons at the top of the detail page
      {
        image: 'repair-track-4',
        alt: 'ปุ่ม Export Excel และพิมพ์ / PDF ในหน้ารายละเอียด',
        as: 'req01',
        go: async (page) => {
          await page.goto('app/repairs');
          await repairLink(page, 'MC-A3').click();
          await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
          await byText(page, 'main button', 'Export Excel').waitFor();
        },
        shoot: (page) => [page.locator('header').first(), byText(page, 'main button', 'Export Excel').locator('..')],
        marks: [
          [(page) => byText(page, 'main button', 'Export Excel'), 'Export Excel — ดาวน์โหลดใบนี้เป็นไฟล์ Excel (ข้อมูลใบ ประวัติ ช่าง เวลาทำงาน และอะไหล่ แยกชีต)'],
          [(page) => byText(page, 'main a', 'พิมพ์ / PDF'), 'พิมพ์ / PDF — เปิดใบนี้เป็นเอกสาร A4 ในแท็บใหม่ เพื่อพิมพ์หรือบันทึกเป็น PDF'],
        ],
      },
      {
        image: 'repair-track-5',
        alt: 'หน้าพิมพ์ใบแจ้งซ่อม',
        as: 'req01',
        device: 'desktop',
        frame: 'tight',
        go: async (page) => {
          // the print page calls window.print() once on load — keep the print dialog from opening
          await page.addInitScript(() => {
            window.print = () => {};
          });
          await page.goto('app/repairs');
          await repairLink(page, 'MC-A3').click();
          await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
          const href = await byText(page, 'main a', 'พิมพ์ / PDF').getAttribute('href');
          await page.goto(href); // same tab — the button opens a new one
          await page.locator('article[aria-label="ใบแจ้งซ่อม"]').waitFor();
        },
        shoot: (page) => [
          byText(page, 'button', 'บันทึกเป็น PDF').locator('..'),
          page.locator('article[aria-label="ใบแจ้งซ่อม"] section', { hasText: 'ข้อมูลที่แจ้ง' }).first(),
        ],
        marks: [
          [(page) => byText(page, 'button', 'บันทึกเป็น PDF'), 'กดเพื่อเปิดหน้าต่างพิมพ์ (เปิดหน้านี้มาจะขึ้นให้เองครั้งแรก)'],
          [(page) => byText(page, 'button', 'บันทึกเป็น PDF').locator('..').locator('span'), 'ต้องการไฟล์ PDF ให้เลือกเครื่องพิมพ์ "Save as PDF" หรือ "Microsoft Print to PDF"'],
          [(page) => page.locator('article[aria-label="ใบแจ้งซ่อม"]'), 'เอกสาร A4 — สรุปเวลา ข้อมูลที่แจ้ง ผลการซ่อม อะไหล่ ช่าง ประวัติ และรูป (ส่วนปุ่มด้านบนไม่ถูกพิมพ์)'],
        ],
      },
    ],
  },
  {
    id: 'tech-queue',
    title: 'คิวงานช่าง',
    permission: 'repair.work',
    routes: ['/app/queue'],
    steps: [
      {
        image: 'tech-queue-1',
        alt: 'คิวงานช่าง แท็บรอรับงาน',
        as: 'tech02',
        go: (page) => page.goto('app/queue'),
        shoot: (page) => [page.locator('header').first(), pageContent(page)],
        marks: [
          [(page) => byText(page, 'main button', 'รอรับงาน').locator('..'), '"รอรับงาน" = ใบที่ยังไม่มีช่างรับ · "งานของฉัน" = งานที่คุณรับไว้'],
          [(page) => repairLink(page).locator('..').locator(':scope > :not(button)'), 'ผลกระทบ เวลาที่รอ เครื่อง และอาการ — งานเครื่องหยุดขึ้นก่อนเสมอ'],
          [(page) => byText(page, 'main button', 'รับงานนี้'), 'กด "รับงานนี้" — งานจะย้ายไป "งานของฉัน" และผู้แจ้งเห็นว่ามีช่างรับแล้ว'],
        ],
      },
    ],
  },
  {
    id: 'tech-job',
    title: 'หน้ากำลังซ่อม',
    permission: 'repair.work',
    routes: ['/app/job/:id'],
    note: 'ทำได้ทีละงาน — เริ่มจับเวลางานอื่นจะหยุดนับงานนี้ให้อัตโนมัติ · ลืมกดหยุด ให้หัวหน้าช่างแก้เวลาให้',
    steps: [
      {
        image: 'tech-job-1',
        alt: 'หน้ากำลังซ่อม ตัวจับเวลาและทีม',
        as: 'tech02',
        go: async (page) => {
          await page.goto('app/queue?tab=mine');
          await byText(page, 'main button', 'งานของฉัน').click();
          await page.locator('main a[href*="/app/job/"]').first().click();
          await page.waitForURL(/\/app\/job\/\d+/, { waitUntil: 'commit' });
        },
        shoot: (page) => [page.locator('header').first(), section(page, 'ช่างในงาน')],
        marks: [
          [(page) => page.locator('main section[aria-label="ตัวจับเวลา"]'), 'กด "เริ่มทำ (จับเวลา)" เมื่อลงมือซ่อม และกดหยุดเมื่อพัก — ใช้คิด Man-hour'],
          [(page) => page.locator('main section[aria-label="ตัวจับเวลา"]').locator('xpath=following-sibling::section[1]'), 'ข้อมูลเครื่องและอาการที่ผู้แจ้งบอกไว้'],
          [(page) => section(page, 'ช่างในงาน'), 'ช่างในงาน — กด "เพิ่มผู้ช่วย" เมื่อมีคนมาช่วยซ่อม'],
          [(page) => byText(page, 'main a', 'รายละเอียด'), 'ดูรายละเอียดเต็มของใบ รูป และประวัติ'],
        ],
      },
    ],
  },
  {
    id: 'tech-done',
    title: 'บันทึกซ่อมเสร็จ / รออะไหล่',
    permission: 'repair.work',
    note: 'กด "ซ่อมเสร็จ" แล้วใบจะส่งให้หัวหน้าไลน์ยืนยันรับเครื่อง — ถ้าไม่มีใครยืนยันภายในเวลาที่กำหนด ระบบปิดงานให้อัตโนมัติ',
    steps: [
      {
        image: 'tech-done-1',
        alt: 'ฟอร์มบันทึกการซ่อม',
        as: 'tech02',
        go: async (page) => {
          await page.goto('app/queue?tab=mine');
          await byText(page, 'main button', 'งานของฉัน').click();
          await page.locator('main a[href*="/app/job/"]').first().click();
          await page.waitForURL(/\/app\/job\/\d+/, { waitUntil: 'commit' });
        },
        shoot: (page) => [page.locator('main section[aria-label="บันทึกการซ่อม"]')],
        marks: [
          [
            (page) =>
              page.locator('main section[aria-label="บันทึกการซ่อม"] label', {
                hasText: 'จุดเสียจริง',
              }),
            'จุดที่เสียจริง (บังคับ) — เลือกจากโครงสร้างของเครื่อง',
          ],
          [
            (page) =>
              page
                .locator('main section[aria-label="บันทึกการซ่อม"] label')
                .filter({ hasText: /^\s*(สาเหตุ|การแก้ไข)/ })
                .locator('..'),
            'สาเหตุและการแก้ไข (บังคับ) — ใช้ทำรายงานสาเหตุซ้ำ',
          ],
          [(page) => byText(page, 'main section[aria-label="บันทึกการซ่อม"] button', 'เพิ่มอะไหล่'), 'อะไหล่ที่ใช้ (ถ้ามี)'],
          [
            (page) =>
              page.locator('main section[aria-label="บันทึกการซ่อม"] label', {
                hasText: 'รูปหลังซ่อม',
              }),
            'แนบรูปหลังซ่อม ได้ไม่เกิน 5 รูป',
          ],
          [
            (page) => byText(page, 'main section[aria-label="บันทึกการซ่อม"] button', 'ซ่อมเสร็จ').locator('..'),
            'ยังซ่อมต่อไม่ได้เพราะขาดของ กด "รออะไหล่" · ซ่อมเสร็จแล้ว กด "ซ่อมเสร็จ"',
          ],
        ],
      },
      // B31 — the done form of a Job modify (B30): only "สิ่งที่ทำ" (scenario.mjs: tech03's MC-A4 job)
      {
        image: 'tech-done-2',
        alt: 'ฟอร์มบันทึกงานของใบ Job modify',
        as: 'tech03',
        go: async (page) => {
          await page.goto('app/queue?tab=mine');
          await byText(page, 'main button', 'งานของฉัน').click();
          await page.locator('main article', { hasText: 'MC-A4' }).locator('a[href*="/app/job/"]').first().click();
          await page.waitForURL(/\/app\/job\/\d+/, { waitUntil: 'commit' });
          await page.locator('main textarea[name=modifyDone]').waitFor();
        },
        shoot: (page) => [page.locator('main section[aria-label="ตัวจับเวลา"]').locator('xpath=following-sibling::section[1]'), page.locator('main section[aria-label="บันทึกการซ่อม"]')],
        marks: [
          [(page) => page.locator('main section[aria-label="ตัวจับเวลา"]').locator('xpath=following-sibling::section[1]'), 'ใบ Job modify แสดง "งานที่ขอ" — สิ่งที่ผู้แจ้งต้องการให้ติดตั้ง'],
          [(page) => page.locator('main section[aria-label="บันทึกการซ่อม"] label', { hasText: 'จุดที่ติดตั้ง' }), 'จุดที่ติดตั้ง — ไม่บังคับ'],
          [(page) => page.locator('main section[aria-label="บันทึกการซ่อม"] label', { hasText: 'สิ่งที่ทำ' }), 'สิ่งที่ทำ (บังคับ) — งาน Job modify ไม่ต้องเลือกสาเหตุหรือการแก้ไข'],
          [(page) => byText(page, 'main section[aria-label="บันทึกการซ่อม"] button', 'ทำเสร็จ'), 'ทำเสร็จแล้ว กด "ทำเสร็จ" — ส่งให้หัวหน้าไลน์ยืนยันเหมือนใบซ่อม'],
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- round 2 (guide copy DB + scenario.mjs)
  {
    id: 'line',
    title: 'หน้าไลน์',
    permission: 'repair.view.dept',
    routes: ['/app/line'],
    steps: [
      {
        image: 'line-1',
        alt: 'หน้าไลน์บนแท็บเล็ต',
        as: 'lead01',
        device: 'tablet',
        go: (page) => openLine(page, 'WD'),
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main select[aria-label="เลือกไลน์"]'), 'แผนกมีหลายไลน์ เลือกไลน์ที่แท็บเล็ตนี้ตั้งอยู่ — เครื่องจะจำไว้'],
          [(page) => byText(page, 'main a', 'แจ้งซ่อม'), 'แจ้งซ่อมเครื่องในไลน์นี้'],
          [(page) => lineSection(page, 'รอยืนยันรับเครื่อง'), 'งานที่ช่างซ่อมเสร็จแล้ว รอหัวหน้าไลน์ตรวจรับเครื่อง'],
          [(page) => lineSection(page, 'สถานะเครื่อง'), 'สถานะเครื่องทุกเครื่องในไลน์ สีแดง = เครื่องหยุด · แตะเครื่องเพื่อเปิดใบที่ค้างหรือแจ้งซ่อม'],
          [(page) => lineSection(page, 'งานซ่อมของไลน์วันนี้'), 'ใบแจ้งซ่อมของไลน์วันนี้ พร้อมสถานะล่าสุด แตะเพื่อดูรายละเอียด'],
        ],
      },
    ],
  },
  {
    id: 'line-confirm',
    title: 'ยืนยันรับเครื่อง / ตีกลับ',
    permission: 'repair.confirm', // a button, not a page — listed in guide-select ACTION_PERMISSIONS
    note: 'ผู้ยืนยันได้คือหัวหน้าแผนกเจ้าของไลน์ หรือหัวหน้าแผนกที่แจ้ง · ถ้าไม่มีใครยืนยันภายในเวลาที่กำหนด ระบบปิดงานให้อัตโนมัติ',
    steps: [
      {
        image: 'line-confirm-1',
        alt: 'การ์ดงานที่รอยืนยันรับเครื่อง',
        as: 'lead01',
        device: 'tablet',
        go: (page) => openLine(page, 'WD'),
        shoot: (page) => [lineSection(page, 'รอยืนยันรับเครื่อง')],
        marks: [
          [(page) => lineSection(page, 'รอยืนยันรับเครื่อง').locator('p', { hasText: 'ช่างกดซ่อมเสร็จ' }).first(), 'เวลาที่ช่างกดซ่อมเสร็จ และสิ่งที่ช่างแก้ไข'],
          [(page) => byText(page, 'main section[aria-label="รอยืนยันรับเครื่อง"] button', 'ตีกลับ'), 'ลองเครื่องแล้วยังไม่หาย กด "ตีกลับ" — งานกลับไปหาช่างอีกรอบ'],
          [(page) => byText(page, 'main section[aria-label="รอยืนยันรับเครื่อง"] button', 'ยืนยัน ปิดงาน'), 'เครื่องใช้งานได้ปกติ กด "ยืนยัน ปิดงาน"'],
        ],
      },
      {
        image: 'line-confirm-2',
        alt: 'ป๊อปอัปตีกลับ ให้ระบุเหตุผล',
        as: 'lead01',
        device: 'tablet',
        dialog: true,
        go: async (page) => {
          await openLine(page, 'WD');
          await byText(page, 'main section[aria-label="รอยืนยันรับเครื่อง"] button', 'ตีกลับ').click();
          await page.locator('.swal2-popup .swal2-textarea').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [page.locator('.swal2-popup')],
        marks: [
          [(page) => page.locator('.swal2-popup .swal2-textarea'), 'พิมพ์เหตุผลที่ตีกลับ (บังคับ) ให้ช่างรู้ว่ายังเสียตรงไหน'],
          [(page) => page.locator('.swal2-popup .swal2-actions'), 'กด "ส่งตีกลับ" · เปลี่ยนใจกด "ยกเลิก"'],
        ],
      },
    ],
  },
  // B37 — factory layout (B34–B36) · layout comes from scenario.mjs step e (2 versions)
  {
    id: 'factory-layout',
    title: 'ผังโรงงาน',
    routes: ['/app/layout'],
    note: 'ผังอัปเดตสีสถานะเองเป็นระยะ ไม่ต้องกดรีเฟรช · ใครที่เข้าระบบได้ดูผังได้ทุกคน',
    steps: [
      {
        image: 'factory-layout-1',
        alt: 'ผังโรงงาน ภาพรวม',
        as: 'req01',
        device: 'wide',
        go: openLayout,
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main [aria-label="คำอธิบายสี"]'), 'สีของกล่องเครื่อง = สถานะเครื่อง แบบเดียวกับหน้าไลน์'],
          [(page) => layoutBox(page, 'MC-A1'), 'แต่ละกล่องคือเครื่องหนึ่งเครื่อง วางตามตำแหน่งจริงในโรงงาน · แตะกล่องเพื่อดูรายละเอียด'],
          [(page) => layoutBox(page, 'MC-A4').locator('xpath=following-sibling::span[1]'), 'รูปใต้กล่อง = ช่างที่อยู่ในงานของเครื่องนั้น · รูปสีเต็มขอบเขียว = กำลังซ่อม · รูปจาง = ถืองานไว้แต่ยังไม่จับเวลา'],
          [(page) => byText(page, 'main button', 'เต็มจอ'), 'กด "เต็มจอ" เพื่อเปิดผังบนจอทีวีหรือจอใหญ่'],
        ],
      },
      {
        image: 'factory-layout-2',
        alt: 'ป๊อปอัปรายละเอียดเครื่องบนผัง',
        as: 'req01',
        device: 'wide',
        go: async (page) => {
          await openLayout(page);
          await layoutBox(page, 'MC-N2').click();
          await modalPanel(page, 'MC-N2').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'MC-N2')],
        marks: [
          [(page) => modalPanel(page, 'MC-N2').locator('span.rounded-full').first().locator('..'), 'สถานะเครื่อง และหยุดหรือผิดปกติมานานเท่าไร'],
          [(page) => modalPanel(page, 'MC-N2').locator('ul[aria-label="ช่างในงาน"]'), 'ช่างในงานนี้ ช่างหลักหรือผู้ช่วย และสถานะตอนนี้'],
          [(page) => byText(page, '.fixed.inset-0.z-50 a', 'ดูใบแจ้งซ่อม'), 'เปิดใบแจ้งซ่อมที่ค้างอยู่ของเครื่องนี้'],
          [(page) => page.locator('.fixed.inset-0.z-50 a.btn-primary', { hasText: 'แจ้งซ่อม' }), 'แจ้งซ่อมเครื่องนี้ได้ทันที ระบบเลือกเครื่องให้แล้ว'],
        ],
      },
      {
        image: 'factory-layout-3',
        alt: 'ผังโรงงานบนมือถือ',
        as: 'req01',
        go: openLayout,
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main .layout-canvas'), 'บนมือถือผังจะย่อลง ตัวเลขใต้กล่อง = จำนวนช่างในงาน · แตะกล่องเพื่อดูรายละเอียดเหมือนบนคอมพิวเตอร์'],
        ],
      },
    ],
  },
  {
    id: 'factory-layout-edit',
    title: 'แก้ไขผังโรงงาน',
    permission: 'master.manage',
    note: 'แก้ผังได้บนคอมพิวเตอร์ (จอกว้าง) เท่านั้น · เครื่องที่ปิดใช้งานจะหายจากผัง และกลับมาที่เดิมเมื่อเปิดใช้อีกครั้ง',
    steps: [
      {
        image: 'factory-layout-edit-1',
        alt: 'หน้าแก้ไขผังโรงงาน',
        as: 'admin',
        device: 'wide',
        go: async (page) => {
          await openLayout(page);
          await byText(page, 'main button', 'แก้ไขผัง').click();
          await page.locator('main [role=toolbar]').waitFor();
          // select a zone (its label corner — machines sit in the middle) → label / colour / delete controls
          await page.locator('main [aria-label="โซน Annealing"]').click({ position: { x: 12, y: 8 } });
          await page.locator('main [role=radiogroup]').waitFor();
        },
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main aside[aria-label="เครื่องที่ยังไม่ได้วาง"]'), 'เครื่องที่ยังไม่ได้วาง แยกตามไลน์ — ลากจากตรงนี้ไปวางบนผัง'],
          [(page) => byText(page, 'main [role=toolbar] button', '+ โซน').locator('..'), 'เพิ่มโซน (กรอบพื้นที่) หรือข้อความ เช่น ทางเดิน ทางเข้า'],
          [(page) => page.locator('main [role=radiogroup]').locator('..'), 'ชิ้นที่เลือกอยู่: แก้ชื่อ เลือกสีโซน หรือลบ'],
          [(page) => page.locator('main .layout-canvas'), 'ลากชิ้นเพื่อย้าย · ลากมุมขวาล่างเพื่อปรับขนาด · ปุ่มลูกศรขยับทีละช่อง'],
          [(page) => byText(page, 'main button', 'บันทึกผัง').locator('..'), 'กด "บันทึกผัง" ทุกคนเห็นผังใหม่ทันที · "ยกเลิก" ทิ้งสิ่งที่แก้'],
        ],
      },
      {
        image: 'factory-layout-edit-2',
        alt: 'หน้าต่างประวัติผัง',
        as: 'admin',
        device: 'wide',
        go: async (page) => {
          await openLayout(page);
          await byText(page, 'main button', 'ประวัติผัง').click();
          await modalPanel(page, 'ประวัติผัง').locator('ol li').first().waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'ประวัติผัง')],
        marks: [
          [(page) => modalPanel(page, 'ประวัติผัง').locator('ol li').first(), 'ทุกครั้งที่บันทึกจะเก็บเป็นเวอร์ชันใหม่ พร้อมเวลาและชื่อคนแก้'],
          [(page) => modalPanel(page, 'ประวัติผัง').locator('ol li').last().locator('span.text-primary'), 'กด "ดูผัง" เพื่อเปิดดูผังเวอร์ชันเก่า'],
        ],
      },
      {
        image: 'factory-layout-edit-3',
        alt: 'ดูผังเวอร์ชันเก่าก่อนกู้คืน',
        as: 'admin',
        device: 'wide',
        go: async (page) => {
          await openLayout(page);
          await byText(page, 'main button', 'ประวัติผัง').click();
          await modalPanel(page, 'ประวัติผัง').locator('ol li').last().locator('button').click();
          await page.locator('main [aria-label="กำลังดูผังเวอร์ชันเก่า"]').waitFor();
        },
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main [aria-label="กำลังดูผังเวอร์ชันเก่า"] > span').first(), 'กำลังดูผังเก่า ผังเก่าไม่แสดงสีสถานะ'],
          [(page) => byText(page, 'main button', 'กู้คืนเวอร์ชันนี้'), 'กด "กู้คืนเวอร์ชันนี้" เพื่อใช้ผังนี้แทน — ระบบบันทึกเป็นเวอร์ชันใหม่ ประวัติเดิมไม่หาย'],
          [(page) => byText(page, 'main button', 'กลับผังปัจจุบัน'), 'กด "กลับผังปัจจุบัน" ถ้าแค่ดูเฉยๆ'],
        ],
      },
    ],
  },
  {
    id: 'board',
    title: 'บอร์ดงานซ่อม / มอบหมายงาน',
    permission: 'repair.assign',
    routes: ['/app/board'],
    steps: [
      {
        image: 'board-1',
        alt: 'บอร์ดงานซ่อม ภาพรวม',
        as: 'leader01',
        device: 'wide',
        go: openBoard,
        shoot: (page) => [pageContent(page)],
        marks: [
          [(page) => page.locator('main [aria-label="สรุป"]'), 'สรุปตอนนี้: เครื่องหยุด, รอรับเรื่อง (แดง = ค้างนานเกินกำหนด), กำลังดำเนินการ, รอยืนยัน'],
          [
            (page) => page.locator('main section[aria-label="รอรับเรื่อง"], main section[aria-label="รอยืนยัน"]'),
            'งานแยก 4 คอลัมน์ตามสถานะ เรียงตามคิว · การ์ดขอบแดง = เครื่องหยุด',
          ],
          [(page) => byText(page, 'main article button', 'มอบหมายช่าง'), 'กด "มอบหมายช่าง" เพื่อเลือกช่างหลักให้งานที่ยังไม่มีคนรับ'],
          [(page) => lineSection(page, 'ภาระงานของช่าง'), 'ภาระงานของช่างแต่ละคน (จุดสี = สถานะ) · ลากการ์ดมาวางที่ชื่อช่าง หรือลากชื่อช่างไปวางบนการ์ด เพื่อมอบหมาย ให้ช่วย หรือโอนงาน'],
        ],
      },
      {
        image: 'board-2',
        alt: 'หน้าต่างมอบหมายช่างหลัก',
        as: 'leader01',
        device: 'wide',
        go: async (page) => {
          await openBoard(page);
          await boardCard(page, 'MC-A1').locator('button', { hasText: 'มอบหมายช่าง' }).click();
          await modalPanel(page, 'มอบหมายช่างหลัก').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'มอบหมายช่างหลัก')],
        marks: [
          [(page) => modalPanel(page, 'มอบหมายช่างหลัก').locator('select'), 'เลือกช่างหลักจากรายชื่อช่าง — ดูว่าใครว่างได้จากแผงภาระงานของช่างบนบอร์ด'],
          [(page) => modalPanel(page, 'มอบหมายช่างหลัก').locator('button[type=submit]'), 'กด "บันทึก" ช่างจะได้รับแจ้งเตือนทันที'],
        ],
      },
      {
        image: 'board-3',
        alt: 'หน้าต่างโอนงานให้ช่างคนอื่น',
        as: 'leader01',
        device: 'wide',
        go: async (page) => {
          await openBoard(page);
          await boardCard(page, 'MC-A2').locator('button', { hasText: 'โอนงาน' }).click();
          await modalPanel(page, 'โอนงาน').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'โอนงาน')],
        marks: [
          [(page) => modalPanel(page, 'โอนงาน').locator('select'), 'เลือกช่างหลักคนใหม่'],
          [
            (page) => modalPanel(page, 'โอนงาน').locator('label', { has: page.locator('input[type=checkbox]') }),
            'ติ๊ก = คนเดิมอยู่ช่วยต่อ · ไม่ติ๊ก = โอนงาน คนเดิมออกจากงานและหยุดจับเวลา',
          ],
          [(page) => modalPanel(page, 'โอนงาน').locator('button[type=submit]'), 'กด "บันทึก"'],
        ],
      },
      {
        image: 'board-4',
        alt: 'ป๊อปอัปหลังลากช่างไปวางบนงานที่มีช่างหลักแล้ว',
        as: 'leader01',
        device: 'wide',
        dialog: true,
        go: async (page) => {
          await openBoard(page);
          await dragTechOnto(page, lineSection(page, 'ภาระงานของช่าง').locator('.cdk-drag').last(), boardCard(page, 'MC-A2'));
          await page.locator('.swal2-popup .swal2-radio').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [page.locator('.swal2-popup')],
        marks: [
          [(page) => page.locator('.swal2-popup .swal2-html-container'), 'ช่างหลักของงานนี้ตอนนี้'],
          [(page) => page.locator('.swal2-popup .swal2-radio'), 'ให้ช่างที่ลากมา "เข้าไปช่วย" (ค่าเริ่มต้น) หรือเป็นช่างหลักแทน — เลือกว่าคนเดิมอยู่ช่วยต่อหรือโอนงานออก'],
          [(page) => page.locator('.swal2-popup .swal2-actions'), 'กด "บันทึก" · เปลี่ยนใจกด "ยกเลิก"'],
        ],
      },
      // B29 — status dots + tap a status to filter the technician panel
      {
        image: 'board-5',
        alt: 'แผงภาระงานของช่าง สีสถานะและการกรอง',
        as: 'leader01',
        device: 'wide',
        go: async (page) => {
          await openBoard(page);
          await techLegend(page).locator('button', { hasText: 'ถืองาน' }).click();
          await byText(page, 'main section[aria-label="ภาระงานของช่าง"] button', 'ล้าง').waitFor();
        },
        frame: 'tight',
        // header → last technician: the panel is full column height now, the rest is empty space
        shoot: (page) => [lineSection(page, 'ภาระงานของช่าง').locator('h3'), lineSection(page, 'ภาระงานของช่าง').locator('.cdk-drag').last()],
        marks: [
          [(page) => techLegend(page).locator('button').filter({ hasNotText: 'ล้าง' }), 'สีสถานะของช่าง: เขียว = กำลังทำ (จับเวลาอยู่) · ส้ม = ถืองานแต่ยังไม่จับเวลา · เทา = ว่าง รับงานได้ — กดที่สถานะเพื่อดูเฉพาะช่างกลุ่มนั้น'],
          [(page) => byText(page, 'main section[aria-label="ภาระงานของช่าง"] button', 'ล้าง'), 'กด "ล้าง" (หรือกดสถานะเดิมซ้ำ) เพื่อกลับมาดูช่างทุกคน'],
          [(page) => lineSection(page, 'ภาระงานของช่าง').locator('span.ring-white').first(), 'จุดสีที่มุมรูปบอกสถานะของช่างคนนั้น'],
        ],
      },
    ],
  },
  {
    id: 'worklog-edit',
    title: 'แก้เวลาทำงานที่ลืมกดหยุด',
    permission: 'repair.assign',
    note: 'แก้ได้เฉพาะให้เวลาสิ้นสุดเร็วขึ้น และต้องใส่เหตุผลทุกครั้ง — ระบบเก็บประวัติการแก้ไว้',
    steps: [
      {
        image: 'worklog-edit-1',
        alt: 'การ์ดบันทึกเวลาทำงานในรายละเอียดใบ',
        as: 'leader01',
        device: 'desktop',
        go: openWorkLogs,
        frame: 'tight', // the card sits in the right column — leave the left one out
        shoot: (page) => [lineSection(page, 'บันทึกเวลาทำงาน')],
        marks: [
          [(page) => lineSection(page, 'บันทึกเวลาทำงาน').locator('summary'), 'เปิดใบแจ้งซ่อม แล้วกดหัวข้อ "บันทึกเวลาทำงาน" เพื่อดูทุกช่วงเวลาของช่าง'],
          [(page) => lineSection(page, 'บันทึกเวลาทำงาน').locator('summary ~ div').first().locator('.min-w-0'), 'ชื่อช่าง เวลาเริ่ม → เวลาหยุด และจำนวนนาทีของแต่ละช่วง'],
          [(page) => lineSection(page, 'บันทึกเวลาทำงาน').locator('button', { hasText: 'แก้เวลา' }).first(), 'ช่วงที่ช่างลืมกดหยุด กด "แก้เวลา"'],
        ],
      },
      {
        image: 'worklog-edit-2',
        alt: 'หน้าต่างแก้เวลาสิ้นสุด',
        as: 'leader01',
        device: 'desktop',
        go: async (page) => {
          await openWorkLogs(page);
          await lineSection(page, 'บันทึกเวลาทำงาน').locator('button', { hasText: 'แก้เวลา' }).first().click();
          await modalPanel(page, 'แก้เวลาสิ้นสุด').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'แก้เวลาสิ้นสุด')],
        marks: [
          [(page) => modalPanel(page, 'แก้เวลาสิ้นสุด').locator('form > div').first(), 'ใส่วันที่และเวลาที่ช่างหยุดงานจริง (24 ชม.)'],
          [(page) => modalPanel(page, 'แก้เวลาสิ้นสุด').locator('label', { hasText: 'เหตุผล' }), 'ระบุเหตุผล (บังคับ)'],
          [(page) => modalPanel(page, 'แก้เวลาสิ้นสุด').locator('button[type=submit]'), 'กด "บันทึก" — Man-hour คิดตามเวลาที่แก้ และเก็บประวัติว่าใครแก้'],
        ],
      },
    ],
  },
  // ---------------------------------------------------------------- round 3 (admin — desktop)
  {
    id: 'master-machine',
    title: 'เครื่องจักร / Component / พิมพ์ QR',
    permission: 'master.manage',
    routes: ['/app/master'],
    note: 'เครื่องที่เลิกใช้ ให้กด "ปิดใช้งาน" แล้วเลือกเหตุผล — ลบไม่ได้เพราะมีประวัติใบแจ้งซ่อมผูกอยู่',
    steps: [
      {
        image: 'master-machine-1',
        alt: 'แท็บเครื่องจักรและโครงสร้าง Component',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await page.fill('main input[aria-label="ค้นหาเครื่องจักร"]', 'MC-A');
          await page.locator('main').getByText('MC-A1', { exact: true }).click();
          await page.locator('main button', { hasText: '+ เพิ่ม Component' }).waitFor();
        },
        shoot: (page) => [tabBar(page), card(page, 0), card(page, 1)],
        marks: [
          [(page) => tabBar(page), 'แท็บข้อมูลหลัก: เครื่องจักร, รุ่นเครื่อง, ประเภท Component, Failure code, อะไหล่, ไลน์/แผนก'],
          [(page) => page.locator('main input[aria-label="ค้นหาเครื่องจักร"]'), 'ค้นหาด้วยรหัสหรือชื่อเครื่อง'],
          [(page) => page.locator('main input[aria-label^="เลือกทั้งไลน์"]').first().locator('..'), 'ติ๊กเครื่องที่ต้องการ (หรือติ๊กทั้งไลน์) แล้วกด "พิมพ์ QR" เพื่อพิมพ์ป้ายติดเครื่อง'],
          [(page) => page.locator('main button', { hasText: '+ เพิ่มเครื่องจักร' }), 'เพิ่มเครื่องใหม่'],
          [(page) => card(page, 1), 'กดที่เครื่องเพื่อดูโครงสร้าง Component — เพิ่มจุดย่อยด้วย "+ ย่อย" ผู้แจ้งและช่างเลือกจุดที่เสียจากรายการนี้'],
          [(page) => page.locator('main button', { hasText: /Export Excel|นำเข้า Excel/ }), 'เพิ่ม/แก้หลายเครื่องพร้อมกัน: กด "Export Excel" แก้ในไฟล์ แล้ว "นำเข้า Excel"'],
        ],
      },
      {
        // B42 — preview only (never press นำเข้า); the file matches the guide DB (fixtures/make-machine-import.cjs)
        image: 'master-machine-import',
        alt: 'หน้าต่างนำเข้าเครื่องจักรจาก Excel',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await byText(page, 'main button', 'นำเข้า Excel').click();
          const dlg = modalPanel(page, 'นำเข้าเครื่องจักร');
          await dlg.locator('input[type=file]').setInputFiles(fileURLToPath(new URL('./fixtures/machine-import.xlsx', import.meta.url)));
          await dlg.getByRole('status').waitFor();
          await page.waitForTimeout(700); // the panel fades in (0.55 s)
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'นำเข้าเครื่องจักร')],
        marks: [
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').getByRole('status'), 'สรุปจากไฟล์: ใหม่ / อัปเดต / เหมือนเดิม / ผิด — ยังไม่บันทึกจนกว่าจะกด "นำเข้า"'],
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').locator('p.bg-warn-tint'), 'ชื่อรุ่นที่ยังไม่มี ระบบจะสร้างให้ แต่รุ่นใหม่ยังไม่มีแม่แบบ — ตรวจตัวสะกดก่อน (ติดป้าย "(ใหม่)" ในตาราง)'],
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').locator('tbody tr').first().locator('td').last(), 'เครื่องใหม่ได้โครงสร้าง Component จากแม่แบบของรุ่น เหมือนเพิ่มทีละเครื่อง'],
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').locator('tbody tr').nth(1).locator('td').last(), 'เครื่องที่มีอยู่แล้ว: แก้ชื่อ ย้ายไลน์ หรือเปลี่ยนรุ่นได้ (แสดงเดิม → ใหม่) — โครงสร้าง Component เดิมไม่เปลี่ยน'],
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').locator('tbody tr').last().locator('td').last(), 'แถวที่ผิดบอกเหตุผล และจะไม่ถูกนำเข้า เช่น รหัสไลน์ที่ไม่มีในระบบ'],
          [(page) => modalPanel(page, 'นำเข้าเครื่องจักร').locator('button.btn-primary', { hasText: 'นำเข้า' }), 'กด "นำเข้า" เพื่อบันทึกเฉพาะแถวที่ถูก · สถานะเปิด/ปิดใช้งานไม่เปลี่ยนตามไฟล์'],
        ],
      },
      {
        image: 'master-machine-2',
        alt: 'หน้าต่างเพิ่มเครื่องจักร',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await page.locator('main button', { hasText: '+ เพิ่มเครื่องจักร' }).click();
          await modalPanel(page, 'เพิ่มเครื่องจักร').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'เพิ่มเครื่องจักร')],
        marks: [
          [(page) => modalPanel(page, 'เพิ่มเครื่องจักร').locator('form > *').nth(0), 'รหัสเครื่อง — พิมพ์ลงป้าย QR ใช้ค้นหาและแจ้งซ่อม'],
          [(page) => modalPanel(page, 'เพิ่มเครื่องจักร').locator('form > *').nth(2), 'เลือกรุ่น — ถ้ารุ่นมีแม่แบบ Component เครื่องใหม่จะได้โครงสร้างให้อัตโนมัติ'],
          [(page) => modalPanel(page, 'เพิ่มเครื่องจักร').locator('select').last(), 'ไลน์ที่เครื่องตั้งอยู่'],
          [(page) => modalPanel(page, 'เพิ่มเครื่องจักร').locator('button[type=submit]'), 'กด "บันทึก"'],
        ],
      },
      // B32 — deactivate needs a reason (opened on an active machine, NOT submitted)
      {
        image: 'master-machine-3',
        alt: 'หน้าต่างปิดใช้งานเครื่องจักร เลือกเหตุผล',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await page.fill('main input[aria-label="ค้นหาเครื่องจักร"]', 'MC-A5');
          await machineRow(page, 'MC-A5').getByRole('button', { name: 'ปิดใช้งาน' }).click();
          const m = modalPanel(page, 'ปิดใช้งาน');
          await m.waitFor();
          await m.getByText('ชำรุด รอซ่อมใหญ่', { exact: true }).click();
          await m.locator('textarea').fill('มอเตอร์ไหม้ ส่งซ่อมภายนอก');
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'ปิดใช้งาน')],
        marks: [
          [(page) => modalPanel(page, 'ปิดใช้งาน').locator('fieldset'), 'เลือกเหตุผลที่ปิดใช้งาน (ต้องเลือก 1 ข้อ)'],
          [(page) => modalPanel(page, 'ปิดใช้งาน').locator('textarea'), 'รายละเอียดเพิ่มเติม — ถ้าเลือก "อื่นๆ" ต้องกรอก'],
          [(page) => modalPanel(page, 'ปิดใช้งาน').locator('button[type=submit]'), 'กด "ปิดใช้งาน" — เครื่องจะไม่แสดงให้เลือกตอนแจ้งซ่อม แต่ประวัติงานซ่อมยังอยู่ครบ'],
        ],
      },
      {
        image: 'master-machine-4',
        alt: 'เครื่องที่ปิดใช้งานแสดงเหตุผลในรายการ',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await page.locator('main label', { hasText: 'แสดงที่ปิดใช้งาน' }).click();
          await page.fill('main input[aria-label="ค้นหาเครื่องจักร"]', 'M-WP');
          await page.locator('main [aria-label^="เหตุผลปิดใช้งาน"]').first().waitFor();
          // the unfiltered list (from the checkbox) may answer last — wait until only the search hits are left
          await page.locator('main').getByText('MC-A1', { exact: true }).waitFor({ state: 'detached' });
        },
        shoot: (page) => [card(page, 0)],
        marks: [
          [(page) => page.locator('main label', { hasText: 'แสดงที่ปิดใช้งาน' }), 'ติ๊ก "แสดงที่ปิดใช้งาน" เพื่อดูเครื่องที่ปิดไว้'],
          [(page) => page.locator('main [aria-label^="เหตุผลปิดใช้งาน"]').first(), 'วันที่ปิดและเหตุผล — กด "แก้เหตุผล" เพื่อแก้หรือเติมเหตุผลภายหลัง'],
          [(page) => machineRow(page, 'M-WP-01').getByRole('button', { name: 'เปิดใช้งาน' }), 'กด "เปิดใช้งาน" เมื่อนำเครื่องกลับมาใช้'],
        ],
      },
      {
        image: 'master-machine-5',
        alt: 'ประวัติเปิดปิดใช้งานในหน้าต่างแก้ไขเครื่องจักร',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'machines');
          await page.locator('main label', { hasText: 'แสดงที่ปิดใช้งาน' }).click();
          await page.fill('main input[aria-label="ค้นหาเครื่องจักร"]', 'M-WP');
          await machineRow(page, 'M-WP-01').getByRole('button', { name: 'แก้ไข' }).click();
          await page.locator('[aria-label="ประวัติเปิด/ปิดใช้งาน"]').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'แก้ไขเครื่องจักร')],
        marks: [[(page) => page.locator('[aria-label="ประวัติเปิด/ปิดใช้งาน"]'), 'ประวัติการเปิด/ปิดใช้งานทุกครั้ง พร้อมเหตุผล วันเวลา และผู้ทำ']],
      },
    ],
  },
  {
    id: 'master-model',
    title: 'รุ่นเครื่อง / แม่แบบ Component',
    permission: 'master.manage',
    note: 'แก้แม่แบบมีผลกับเครื่องที่เพิ่มใหม่เท่านั้น เครื่องเดิมไม่เปลี่ยน · ประเภท Component (เช่น Pump, Seal) ใช้จับคู่ Failure code และอะไหล่ จัดการที่แท็บ "ประเภท Component"',
    steps: [
      {
        image: 'master-model-1',
        alt: 'แท็บรุ่นเครื่องและแม่แบบ Component',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'models');
          await page.locator('main tr', { hasText: 'Washer WS-1200' }).first().click();
          await card(page, 1).waitFor();
        },
        shoot: (page) => [card(page, 0), card(page, 1)],
        marks: [
          [(page) => page.locator('main button', { hasText: '+ เพิ่มรุ่น' }), 'เพิ่มรุ่นเครื่อง'],
          [(page) => card(page, 0).locator('table'), 'รายการรุ่น จำนวนเครื่อง และจำนวนจุดในแม่แบบ — กดที่รุ่นเพื่อแก้แม่แบบ'],
          [(page) => card(page, 1), 'แม่แบบ Component ของรุ่นนั้น — เพิ่ม/แก้ได้เหมือนโครงสร้างของเครื่อง'],
          [(page) => page.locator('main button', { hasText: /Export Excel|นำเข้า Excel/ }), 'แก้แม่แบบหลายรุ่นพร้อมกัน: กด "Export Excel" แก้ในไฟล์ แล้ว "นำเข้า Excel"'],
        ],
      },
      {
        // B44 — preview only (never press นำเข้า); the file matches the guide DB (fixtures/make-model-template-import.cjs)
        image: 'master-model-import',
        alt: 'หน้าต่างนำเข้าแม่แบบ Component จาก Excel',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'models');
          await byText(page, 'main button', 'นำเข้า Excel').click();
          const dlg = modalPanel(page, 'นำเข้าแม่แบบ');
          await dlg.locator('input[type=file]').setInputFiles(fileURLToPath(new URL('./fixtures/model-template-import.xlsx', import.meta.url)));
          await dlg.getByRole('status').waitFor();
          // the rows the API adds ("—": parent created, node turned off) come last — scroll them into the shot
          await dlg.locator('div.overflow-auto').evaluate((el) => (el.scrollTop = el.scrollHeight));
          await page.waitForTimeout(700); // the panel fades in (0.55 s)
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'นำเข้าแม่แบบ')],
        marks: [
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').getByRole('status'), 'สรุปจากไฟล์: ใหม่ / อัปเดต / เหมือนเดิม / ผิด — ยังไม่บันทึกจนกว่าจะกด "นำเข้า"'],
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').locator('p.bg-warn-tint'), 'สิ่งที่จะเกิดเพิ่ม: จุดที่จะถูกปิด รุ่นใหม่ และประเภทใหม่ที่ระบบสร้างให้ — ตรวจตัวสะกดก่อน (ติดป้าย "(ใหม่)" ในตาราง)'],
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').locator('tbody tr', { hasText: 'หัวฉีด' }).locator('td').last(), 'รุ่นที่มีแถวผิดแม้แถวเดียว จะไม่ถูกนำเข้าทั้งรุ่น — แก้ไฟล์แล้วนำเข้าใหม่'],
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').locator('tbody tr', { hasText: 'จุดแม่ — สร้างให้' }).locator('td').last(), 'จุดแม่ที่ไม่มีแถวของตัวเอง ระบบสร้างให้ (แถว "—" คือแถวที่ระบบเพิ่ม ไม่ได้มาจากไฟล์)'],
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').locator('tbody tr', { hasText: 'ไม่มีในไฟล์' }).locator('td').last(), 'ไฟล์คือแม่แบบทั้งหมดของรุ่น — จุดที่ไม่มีในไฟล์จะถูกปิดใช้งาน · รุ่นที่ไม่อยู่ในไฟล์ไม่เปลี่ยน'],
          [(page) => modalPanel(page, 'นำเข้าแม่แบบ').locator('button.btn-primary', { hasText: 'นำเข้า' }), 'กด "นำเข้า" เพื่อบันทึก · มีผลกับเครื่องที่เพิ่มใหม่เท่านั้น เครื่องเดิมไม่เปลี่ยน'],
        ],
      },
    ],
  },
  {
    id: 'master-codes',
    title: 'Failure code / อะไหล่',
    permission: 'master.manage',
    note: 'รหัสที่ไม่ผูกประเภท Component = รหัสทั่วไป แสดงกับทุกจุด · รายการอะไหล่เป็นรายการอ้างอิง ระบบไม่ตัดสต็อก',
    steps: [
      {
        image: 'master-codes-1',
        alt: 'แท็บ Failure code',
        as: 'admin',
        device: 'desktop',
        go: (page) => masterTab(page, 'failure-codes'),
        shoot: (page) => [tabBar(page), card(page, 0)],
        marks: [
          [(page) => byText(page, 'main button', 'สาเหตุ').locator('..'), 'แยก 3 กลุ่ม: อาการ (ผู้แจ้งเลือก), สาเหตุ และการแก้ไข (ช่างเลือกตอนปิดงาน)'],
          [(page) => page.locator('main section.card thead').first(), 'ประเภท Component ที่ผูกไว้ — ผู้ใช้จะเห็นเฉพาะรหัสที่ตรงกับจุดที่เลือก'],
          [(page) => byText(page, 'main button', '+ เพิ่ม'), 'เพิ่มรหัสในกลุ่มที่เลือกอยู่'],
          [(page) => byText(page, 'main button', 'นำเข้า Excel').locator('..').locator('button', { hasText: 'Excel' }), 'แก้หลายรหัสพร้อมกัน: กด "Export Excel" (ทุกกลุ่มในไฟล์เดียว) แก้ในไฟล์ แล้ว "นำเข้า Excel"'],
        ],
      },
      {
        // B41 — preview only (never press นำเข้า); the file matches the guide DB codes (fixtures/make-failure-code-import.cjs)
        image: 'master-codes-import',
        alt: 'หน้าต่างนำเข้า Failure code จาก Excel',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'failure-codes');
          await byText(page, 'main button', 'นำเข้า Excel').click();
          const dlg = modalPanel(page, 'นำเข้า Failure code');
          await dlg.locator('input[type=file]').setInputFiles(fileURLToPath(new URL('./fixtures/failure-code-import.xlsx', import.meta.url)));
          await dlg.getByRole('status').waitFor();
          await page.waitForTimeout(700); // the panel fades in (0.55 s)
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'นำเข้า Failure code')],
        marks: [
          [(page) => modalPanel(page, 'นำเข้า Failure code').getByRole('status'), 'สรุปจากไฟล์: ใหม่ / อัปเดต / เหมือนเดิม / ผิด — ยังไม่บันทึกจนกว่าจะกด "นำเข้า"'],
          [(page) => modalPanel(page, 'นำเข้า Failure code').locator('p.bg-warn-tint'), 'ชื่อประเภท Component ที่ยังไม่มี ระบบจะสร้างให้ — ตรวจตัวสะกดก่อน (ติดป้าย "(ใหม่)" ในตาราง)'],
          [(page) => modalPanel(page, 'นำเข้า Failure code').locator('tbody tr').first().locator('td').last(), 'รหัสที่มีอยู่แล้ว: แสดงสิ่งที่จะเปลี่ยน (เดิม → ใหม่) · ประเภท Component เป็นไปตามไฟล์ ช่องว่าง = ใช้ได้กับทุกจุด'],
          [(page) => modalPanel(page, 'นำเข้า Failure code').locator('tbody tr').last().locator('td').last(), 'แถวที่ผิดบอกเหตุผล และจะไม่ถูกนำเข้า เช่น เปลี่ยนกลุ่มของรหัสเดิมไม่ได้'],
          [(page) => modalPanel(page, 'นำเข้า Failure code').locator('button.btn-primary', { hasText: 'นำเข้า' }), 'กด "นำเข้า" เพื่อบันทึกเฉพาะแถวที่ถูก · สถานะเปิด/ปิดใช้งานไม่เปลี่ยนตามไฟล์'],
        ],
      },
      {
        image: 'master-codes-2',
        alt: 'แท็บอะไหล่',
        as: 'admin',
        device: 'desktop',
        go: (page) => masterTab(page, 'spare-parts'),
        shoot: (page) => [tabBar(page), page.locator('main section.card tbody tr').nth(5)],
        marks: [
          [(page) => byText(page, 'main button', 'นำเข้า Excel').locator('..'), 'เพิ่มทีละรายการ หรือนำเข้า/ส่งออกเป็น Excel'],
          [(page) => page.locator('main section.card thead').first(), 'รหัส ชื่อ หน่วย และประเภท Component ที่ใช้อะไหล่นี้ได้ — ช่างจะเห็นตอนบันทึกอะไหล่ที่ใช้'],
        ],
      },
    ],
  },
  {
    id: 'master-line',
    title: 'ไลน์ / แผนก',
    permission: 'master.manage',
    note: 'แผนกเจ้าของไลน์ = แผนกที่ยืนยันรับเครื่องได้ และเห็นใบของไลน์นั้น',
    steps: [
      {
        image: 'master-line-1',
        alt: 'แท็บไลน์และแผนก',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await masterTab(page, 'dept-line');
          await page.locator('main', { hasText: 'ฝ่ายผลิต 1' }).getByText('ฝ่ายผลิต 1', { exact: true }).click();
          await page.locator('main tbody tr td').nth(2).waitFor();
        },
        shoot: (page) => [tabBar(page), card(page, 0), card(page, 1)],
        marks: [
          [(page) => card(page, 0), 'รายชื่อแผนก — กดที่แผนกเพื่อดูไลน์ของแผนกนั้น'],
          [(page) => card(page, 1).locator('table'), 'ไลน์ของแผนกที่เลือก'],
          [(page) => page.locator('main button', { hasText: '+ เพิ่มไลน์' }), 'เพิ่มไลน์ให้แผนกนี้'],
        ],
      },
    ],
  },
  {
    id: 'users',
    title: 'ผู้ใช้ / บัตรพนักงาน',
    permission: 'user.manage',
    routes: ['/app/users'],
    note: 'ผู้ใช้ลบไม่ได้ — พนักงานลาออกให้กด "ปิดใช้งาน" · "Reset รหัส" ได้รหัสชั่วคราวที่แสดงครั้งเดียว ผู้ใช้ต้องตั้งรหัสใหม่ตอนเข้าครั้งถัดไป',
    steps: [
      {
        image: 'users-1',
        alt: 'รายชื่อผู้ใช้',
        as: 'admin',
        device: 'desktop',
        go: (page) => page.goto('app/users'),
        shoot: (page) => [pageTitle(page), page.locator('main tbody tr').nth(5)],
        marks: [
          [(page) => page.locator('main button', { hasText: /Export แม่แบบ Excel|นำเข้า Excel/ }), 'เพิ่มหลายคน: กด "Export แม่แบบ Excel" ไปกรอก (มีชีตรหัสแผนก / Role ให้ดู) แล้ว "นำเข้า Excel" — ได้ไฟล์รหัสชั่วคราวกลับมา'],
          [(page) => page.locator('main button', { hasText: 'เพิ่มผู้ใช้' }), 'เพิ่มทีละคน'],
          [(page) => page.locator('main [aria-label="ตัวกรอง"]'), 'ค้นหาและกรองตามสถานะ แผนก และ Role'],
          [(page) => page.locator('main tbody tr').nth(1).locator('td').last(), 'แก้ไขข้อมูล, จัดการบัตร, Reset รหัส หรือปิดใช้งาน'],
        ],
      },
      {
        image: 'users-2',
        alt: 'หน้าต่างแก้ไขผู้ใช้',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/users');
          await row(page, 'req02').locator('button', { hasText: 'แก้ไข' }).click();
          await modalPanel(page, 'แก้ไขผู้ใช้').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'แก้ไขผู้ใช้')],
        marks: [
          [(page) => modalPanel(page, 'แก้ไขผู้ใช้').locator('form > *').first(), 'รูปพนักงาน — อัปโหลดแล้วมีผลทันที ไม่ต้องกดบันทึก'],
          [(page) => modalPanel(page, 'แก้ไขผู้ใช้').locator('select').first(), 'แผนกหลักของพนักงาน — ใบที่แจ้งจะเป็นของแผนกนี้'],
          [(page) => modalPanel(page, 'แก้ไขผู้ใช้').locator('fieldset', { hasText: 'แผนกที่ดูแลเพิ่ม' }), 'แผนกที่ดูแลเพิ่ม (ถ้ามี) เช่น หัวหน้าไลน์ที่คุมหลายแผนก — เห็นใบ หน้าไลน์ รายงาน และยืนยันรับเครื่องแทนแผนกนั้นได้'],
          [(page) => modalPanel(page, 'แก้ไขผู้ใช้').locator('fieldset', { hasText: 'Role' }), 'Role กำหนดว่าใช้เมนูอะไรได้ — เลือกได้หลาย Role'],
          [(page) => modalPanel(page, 'แก้ไขผู้ใช้').locator('button[type=submit]'), 'กด "บันทึก"'],
        ],
      },
      {
        image: 'users-3',
        alt: 'หน้าต่างบัตรพนักงาน',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/users');
          await row(page, 'req02').locator('button', { hasText: 'บัตร (' }).click();
          await modalPanel(page, 'บัตร').waitFor();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'บัตร')],
        marks: [
          [(page) => modalPanel(page, 'บัตร').locator('input').first(), 'แตะบัตรใหม่ที่เครื่องอ่าน หรือพิมพ์เลขบัตร 10 หลัก แล้วกด "ผูกบัตร"'],
          [(page) => modalPanel(page, 'บัตร').locator('input[type=checkbox]').locator('..'), 'บัตรหาย/เปลี่ยนบัตร — ติ๊กไว้ บัตรเดิมจะถูกยกเลิกให้'],
          [(page) => modalPanel(page, 'บัตร').locator('button', { hasText: 'ยกเลิก' }).first().locator('..'), 'บัตรที่ผูกอยู่ — กด "ยกเลิก" เมื่อบัตรหาย'],
        ],
      },
    ],
  },
  {
    id: 'login-log',
    title: 'ประวัติ login / ลงทะเบียนบัตร',
    permission: 'user.manage',
    routes: ['/app/login-log'],
    steps: [
      {
        image: 'login-log-1',
        alt: 'ประวัติ login กรองเฉพาะที่ไม่สำเร็จ',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/login-log');
          await page.locator('main select[aria-label="ผล"]').selectOption('0');
          await page.locator('main button[aria-label^="ลงทะเบียนบัตร"]').first().waitFor();
        },
        shoot: (page) => [pageTitle(page), page.locator('main tbody tr').first()],
        marks: [
          [(page) => page.locator('main [aria-label="ตัวกรอง"]'), 'กรองตามช่วงวันที่ วิธีเข้า (รหัสผ่าน/บัตร) ผล และเหตุผลที่ไม่สำเร็จ'],
          [(page) => page.locator('main tbody tr').first().locator('td').nth(4), 'เหตุผลที่เข้าไม่ได้ เช่น รหัสผ่านผิด หรือบัตรที่ยังไม่ได้ลงทะเบียน'],
          [(page) => page.locator('main button[aria-label^="ลงทะเบียนบัตร"]').first(), 'พนักงานแตะบัตรใหม่แล้วเข้าไม่ได้ กด "ลงทะเบียน" เพื่อผูกบัตรนั้นกับผู้ใช้ได้เลย'],
        ],
      },
    ],
  },
  {
    id: 'calendar',
    title: 'ปฏิทินวันทำงาน',
    permission: ['calendar.company', 'calendar.line'],
    routes: ['/app/calendar'],
    note: 'วันทำงานเริ่ม 07:00 ถึง 07:00 ของวันถัดไป · วันหยุดใช้หักออกจาก Downtime สุทธิ ช่างยังรับงานในวันหยุดได้ตามปกติ · หัวหน้าตั้งได้เฉพาะวันหยุดรายไลน์',
    steps: [
      {
        image: 'calendar-1',
        alt: 'ปฏิทินวันทำงานทั้งโรงงาน',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/calendar');
          await section(page, 'วันหยุดบริษัท').waitFor();
        },
        shoot: (page) => [pageTitle(page), pageContent(page)],
        marks: [
          [(page) => page.locator('main select[aria-label="ดูปฏิทินของ"]'), 'ดูปฏิทินทั้งโรงงาน หรือเลือกไลน์เพื่อตั้งวันหยุด/วันทำงานพิเศษเฉพาะไลน์'],
          [(page) => section(page, 'วันหยุดประจำสัปดาห์').locator('[aria-label="วันหยุดประจำสัปดาห์ทั้งโรงงาน"]'), 'กดเลือกวันหยุดประจำสัปดาห์ของทั้งโรงงาน แล้วกด "บันทึก"'],
          [(page) => byText(page, 'main button', '+ ตั้งรายไลน์'), 'ไลน์ที่หยุดไม่เหมือนโรงงาน ตั้งแยกได้ที่นี่'],
          [(page) => section(page, 'วันหยุดบริษัท'), 'วันหยุดบริษัท — เพิ่มทีละวัน หรือนำเข้าทั้งปีจาก Excel'],
        ],
      },
      {
        image: 'calendar-2',
        alt: 'หน้าต่างตั้งวันหยุดเฉพาะไลน์แบบช่วงเวลา',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/calendar');
          const pick = page.locator('main select[aria-label="ดูปฏิทินของ"]');
          await pick.waitFor();
          await pick.selectOption({ label: (await pick.locator('option', { hasText: 'WD ' }).first().textContent()).trim() });
          await page.waitForTimeout(600);
          await page.locator('main button', { hasText: /^\s*16(\s|$)/ }).first().click();
          await modalPanel(page, 'Line WD').getByLabel('เฉพาะช่วงเวลา').check();
        },
        frame: 'tight',
        shoot: (page) => [modalPanel(page, 'Line WD')],
        marks: [
          [(page) => modalPanel(page, 'Line WD').locator('h3'), 'ไลน์และวันที่ที่กด — กดวันในปฏิทินของไลน์เพื่อเปิดหน้าต่างนี้'],
          [(page) => modalPanel(page, 'Line WD').getByText('ทั้งวัน').locator('../..'), 'หยุดทั้งวัน หรือเฉพาะช่วงเวลา (เช่น หยุดตั้งแต่ 12:00) — วันที่ปกติหยุด จะเป็นการตั้งวันทำงานพิเศษ (OT) แทน'],
          [(page) => modalPanel(page, 'Line WD').locator('input[placeholder^="เช่น"]'), 'เหตุผล เช่น ซ่อมใหญ่ / ไม่มีแผนผลิต'],
          [(page) => modalPanel(page, 'Line WD').locator('button[type=submit]'), 'กด "บันทึก" — Downtime ของใบในวันนั้นคำนวณใหม่ให้อัตโนมัติ'],
        ],
      },
    ],
  },
  {
    id: 'settings',
    title: 'ค่าระบบ',
    permission: 'setting.manage',
    routes: ['/app/settings'],
    note: 'ค่าใหม่มีผลทันทีกับทุกใบ รวมใบที่ค้างอยู่ · ทุกการแก้เก็บไว้ในประวัติการเปลี่ยนแปลง',
    steps: [
      {
        image: 'settings-1',
        alt: 'หน้าค่าระบบ',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/settings');
          await page.locator('main section[aria-label]').first().waitFor();
        },
        shoot: (page) => [pageTitle(page), page.locator('main section[aria-label]').nth(1)],
        marks: [
          [(page) => page.locator('main section[aria-label] h3').first(), 'ค่าแยกเป็นกลุ่ม: การเข้าใช้งาน, แจ้งเตือน/ปิดใบอัตโนมัติ, ใบแจ้งซ่อม/เวลาทำงาน, รายงาน'],
          [(page) => page.locator('main section[aria-label] label').first(), 'ชื่อค่า ช่วงที่ตั้งได้ และค่าเริ่มต้น'],
          [(page) => page.locator('main section[aria-label] input').first().locator('..'), 'แก้ตัวเลข หรือกด "ค่าเริ่มต้น" เพื่อกลับไปค่าเดิม แล้วกด "บันทึก" ที่แถบด้านล่าง'],
        ],
      },
    ],
  },
  {
    id: 'audit-log',
    title: 'ประวัติการเปลี่ยนแปลง (Audit Log)',
    permission: 'audit.view',
    routes: ['/app/audit-log'],
    steps: [
      {
        image: 'audit-log-1',
        alt: 'ประวัติการเปลี่ยนแปลง',
        as: 'admin',
        device: 'desktop',
        go: async (page) => {
          await page.goto('app/audit-log');
          await page.locator('main tbody tr').first().waitFor();
        },
        shoot: (page) => [pageTitle(page), page.locator('main tbody tr').last()],
        marks: [
          [(page) => pageTitle(page).locator('xpath=following-sibling::div[1]'), 'กรองตามประเภทข้อมูล รหัสรายการ ผู้ทำรายการ และช่วงวันที่'],
          [(page) => page.locator('main thead'), 'ทุกการเพิ่ม/แก้/ปิดใช้งานข้อมูลหลัก ผู้ใช้ ปฏิทิน และค่าระบบ — ใครทำ เมื่อไหร่'],
          [(page) => page.locator('main tbody tr').first().locator('td').last(), 'ค่าก่อนและหลังแก้'],
        ],
      },
    ],
  },
];

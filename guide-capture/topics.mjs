// B20 — guide topics: what to capture and what to say (web-guide-feature-howto.md §4).
// Text rules (validateGuides enforces them): no people's names, employee codes, repair
// numbers, machine codes, card numbers, dates/durations, routes or "permission".
//
// step fields:
//   image   file name in public/guide/ (without .jpg)
//   as      demo account to sign in with (null = signed out)
//   go      async (page) => navigate / prepare. NEVER submit anything: repairs can't be deleted.
//   device  'phone' (default) | 'tablet' | 'desktop' | 'wide' — viewport (capture.mjs DEVICES)
//   frame   image width: phone = full page · tablet/desktop = <main> · 'tight' = shot elements only (dialogs)
//   dialog  true = the step opens a sweetalert2 popup to shoot (capture doesn't wait for it to close)
//   shoot   page => [locators] — the image covers their union (top to bottom)
//   marks   [[page => locator, 'คำอธิบาย'], ...] — box n = index + 1

const byText = (page, sel, text) => page.locator(sel, { hasText: text }).first();
// a repair row — not the "+ แจ้งซ่อม" link (/app/repairs/new)
const repairLink = (page) => page.locator('main a[href*="/app/repairs/"]:not([href$="/new"])').first();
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
async function openBoard(page) {
  await page.goto('app/board');
  await lineSection(page, 'ภาระงานของช่าง').waitFor();
}
// repair detail of the scenario's in-progress job (M-PRESS-02), work-log card unfolded
async function openWorkLogs(page) {
  await openBoard(page);
  await boardCard(page, 'M-PRESS-02').locator('a').first().click();
  await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
  const card = lineSection(page, 'บันทึกเวลาทำงาน');
  await card.waitFor();
  if (!(await card.locator('details[open]').count())) await card.locator('summary').click();
}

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
        go: (page) => page.goto('app/m/M-PRESS-01'),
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
        go: (page) => page.goto('app/repairs/new?machine=M-PRESS-01'),
        shoot: (page) => [page.locator('header').first(), formRow(page, 'เวลาเครื่องหยุด')],
        marks: [
          [(page) => formRow(page, 'เครื่องจักร'), 'เลือกเครื่อง — พิมพ์รหัสหรือชื่อเครื่อง (สแกน QR มาจะเลือกไว้ให้แล้ว)'],
          [(page) => page.locator('main fieldset').first(), 'เลือกผลกระทบ: "เครื่องหยุด (Line stop)" เมื่อไลน์ผลิตไม่ได้ / "เดินได้แต่ผิดปกติ" / "กระทบคุณภาพ"'],
          [(page) => formRow(page, 'เวลาเครื่องหยุด'), 'เวลาที่เครื่องเริ่มหยุดหรือผิดปกติ — ใส่ย้อนหลังได้ถ้าแจ้งช้า'],
        ],
      },
      {
        image: 'repair-new-2',
        alt: 'ฟอร์มแจ้งซ่อม ส่วนอาการ รูป และปุ่มส่ง',
        as: 'req01',
        go: (page) => page.goto('app/repairs/new?machine=M-PRESS-01'),
        shoot: (page) => [formRow(page, 'จุดที่เสีย'), byText(page, 'main button', 'ส่งใบแจ้งซ่อม')],
        marks: [
          [(page) => formRow(page, 'จุดที่เสีย'), 'จุดที่เสีย — ไม่แน่ใจเว้นไว้ได้'],
          [(page) => formRow(page, 'อาการ'), 'เลือกอาการที่เห็น (บังคับ) — ไม่มีในรายการเลือก "อื่นๆ" แล้วพิมพ์เอง'],
          [(page) => formRow(page, 'รายละเอียด'), 'อธิบายเพิ่มให้ช่างเข้าใจ เช่น เกิดตอนไหน มีเสียงหรือกลิ่นอะไร'],
          [(page) => page.locator('main label', { hasText: '+' }).first(), 'แนบรูปจุดที่เสีย ได้ไม่เกิน 5 รูป'],
          [(page) => byText(page, 'main button', 'ส่งใบแจ้งซ่อม'), 'กด "ส่งใบแจ้งซ่อม" — ช่างจะได้รับแจ้งเตือนทันที'],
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
          await repairLink(page).click();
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
          await repairLink(page).click();
          await page.waitForURL(/\/app\/repairs\/\d+/, { waitUntil: 'commit' });
        },
        shoot: (page) => [section(page, 'รูป'), section(page, 'ประวัติ')],
        marks: [
          [(page) => section(page, 'รูป'), 'รูปที่แนบตอนแจ้งและหลังซ่อม — กดเพื่อดูภาพใหญ่'],
          [(page) => section(page, 'ช่างในงาน'), 'ช่างที่อยู่ในงานนี้'],
          [(page) => section(page, 'ประวัติ'), 'ประวัติทุกขั้นตั้งแต่แจ้งจนปิดงาน — ดูได้ว่าตอนนี้ถึงขั้นไหน'],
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
        go: (page) => openLine(page, 'B2'),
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
        go: (page) => openLine(page, 'B2'),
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
          await openLine(page, 'B2');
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
          [(page) => lineSection(page, 'ภาระงานของช่าง'), 'ภาระงานของช่างแต่ละคน · ลากการ์ดมาวางที่ชื่อช่างเพื่อมอบหมายหรือโอนงานได้เลย'],
        ],
      },
      {
        image: 'board-2',
        alt: 'หน้าต่างมอบหมายช่างหลัก',
        as: 'leader01',
        device: 'wide',
        go: async (page) => {
          await openBoard(page);
          await boardCard(page, 'M-PRESS-01').locator('button', { hasText: 'มอบหมายช่าง' }).click();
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
          await boardCard(page, 'M-PRESS-02').locator('button', { hasText: 'โอนงาน' }).click();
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
];

// B20 — guide topics: what to capture and what to say (web-guide-feature-howto.md §4).
// Text rules (validateGuides enforces them): no people's names, employee codes, repair
// numbers, machine codes, card numbers, dates/durations, routes or "permission".
//
// step fields:
//   image   file name in public/guide/ (without .jpg)
//   as      demo account to sign in with (null = signed out)
//   go      async (page) => navigate / prepare. NEVER submit anything: repairs can't be deleted.
//   shoot   page => [locators] — the image covers their union (full page width)
//   marks   [[page => locator, 'คำอธิบาย'], ...] — box n = index + 1

const byText = (page, sel, text) => page.locator(sel, { hasText: text }).first();
// a repair row — not the "+ แจ้งซ่อม" link (/app/repairs/new)
const repairLink = (page) => page.locator('main a[href*="/app/repairs/"]:not([href$="/new"])').first();
// a direct child of the form (heading + its input) — rows are a <div> or a <label> (repair-new)
const formRow = (page, heading) => page.locator('main form > *', { hasText: heading }).first();
// the routed page's own elements — <main> itself stretches to the bottom of the screen
const pageContent = (page) => page.locator('main > :not(router-outlet) > *');
const repairRow = (page) => repairLink(page).locator('xpath=ancestor::tr[1]');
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
            (page) => page.locator('main section[aria-label="บันทึกการซ่อม"] label').filter({ hasText: /^\s*(สาเหตุ|การแก้ไข)/ }).locator('..'),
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
];

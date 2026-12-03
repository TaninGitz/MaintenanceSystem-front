// B20 — capture guide screenshots + measure numbered boxes from the DOM, then generate
// src/app/guide/guide-data.ts and copy images into public/guide/ (web-guide-feature-howto.md §4).
//
//   node guide-capture/capture.mjs [topicId ...]      capture → guide-capture/out/ (+ check.html)
//   node guide-capture/capture.mjs --publish          copy out/ → public/guide/ + write guide-data.ts
//
// Needs: API :3000 + `npm start` :4200 running, demo data (seed:demo + seed:mock), local Chrome.
// Round 2+ (line / board / work log): run the API on the guide copy DB Press_MS_guide —
// `node -r ./prisma/guide-env.js server.js` in maintenance-system-api — then `scenario.mjs --apply`
// (the dev DB has real people on the board — ARCHITECTURE §7).
// Env: CHROME_PATH, GUIDE_BASE (default http://localhost:4200/MMpress/), DEMO_PASSWORD (default demo1234).
// Never submits anything — repairs can't be deleted (§4 ขั้น A). Own browser context: your tabs are untouched.
// Images go to out/ first: writing into public/ while `ng serve` watches it reloads every page (§8).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { TOPICS } from './topics.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out');
const PUBLIC_DIR = path.join(ROOT, 'public', 'guide');
const DATA_FILE = path.join(ROOT, 'src', 'app', 'guide', 'guide-data.ts');
const BASE = process.env.GUIDE_BASE ?? 'http://localhost:4200/MMpress/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'demo1234';
// step.device — the screen the page is really used on (howto §1). Default phone (round 1).
const DEVICES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 }, // หน้าไลน์
  desktop: { width: 1280, height: 900 },
  wide: { width: 1600, height: 900 }, // บอร์ด (PC / จอใหญ่): 4 คอลัมน์ + แผงช่าง ไม่บีบรหัสเครื่อง
};
const PAD = 12; // px around the shot
const MARK_PAD = 6; // px around each box

const args = process.argv.slice(2);
if (args.includes('--publish')) publish();
else await capture(args.filter((a) => !a.startsWith('--')));

async function capture(only) {
  const { chromium } = require('playwright-core');
  fs.mkdirSync(OUT, { recursive: true });
  const marksFile = path.join(OUT, 'marks.json');
  const marks = fs.existsSync(marksFile) ? JSON.parse(fs.readFileSync(marksFile, 'utf8')) : {};
  const browser = await chromium.launch({ executablePath: CHROME });
  const sessions = new Map();
  const problems = [];

  try {
    for (const topic of TOPICS) {
      if (only.length && !only.includes(topic.id)) continue;
      for (const step of topic.steps) {
        try {
          const device = step.device ?? 'phone';
          const page = await pageFor(browser, sessions, step.as, device, problems, step.password?.());
          await step.go(page);
          await settle(page, step.dialog);
          // phone: full page width · tablet/desktop: just <main> (no sidebar) · 'tight': the shot elements only (dialogs)
          const frame = await union(page, step.shoot(page), step.frame ?? (device === 'phone' ? 'page' : 'main'));
          const boxes = [];
          for (const [i, [loc]] of step.marks.entries()) {
            const r = await rectOf(loc(page));
            if (!r) {
              problems.push(`${step.image}: กรอบ ${i + 1} หา element ไม่เจอ`);
              continue;
            }
            boxes.push({ n: i + 1, ...toPercent(r, frame) });
          }
          await page.screenshot({
            path: path.join(OUT, step.image + '.jpg'),
            type: 'jpeg',
            quality: 92,
            fullPage: true,
            clip: frame,
          });
          marks[step.image] = {
            boxes,
            width: frame.width,
            height: frame.height,
          };
          console.log(`✓ ${step.image} (${boxes.length}/${step.marks.length} กรอบ)`);
        } catch (e) {
          problems.push(`${step.image}: ${String(e.message).split(/\r?\n/)[0]}`);
          console.log(`✗ ${step.image}`);
        }
      }
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(marksFile, JSON.stringify(marks, null, 2));
  writeCheckPage(marks);
  if (problems.length) {
    console.log('\n⚠ ปัญหา:\n' + problems.join('\n'));
    process.exitCode = 1;
  }
  console.log(`\nเปิดดูทุกภาพ: ${path.join(OUT, 'check.html')} — ต้องไม่มีชื่อ/รูปคนจริง แล้วค่อย --publish`);
}

// password: step.password() (round 3: req05's temp password from out/new-user.json) — else the demo one
async function pageFor(browser, sessions, account, device, problems, password = PASSWORD) {
  const key = `${account ?? '(signed-out)'}@${device}`;
  if (sessions.has(key)) return sessions.get(key);
  const ctx = await browser.newContext({
    viewport: DEVICES[device] ?? fail(`ไม่รู้จัก device ${device}`),
    deviceScaleFactor: 2,
    baseURL: BASE,
    locale: 'th-TH',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${key}: JS error ${e.message}`));
  page.on('response', (r) => {
    // 404 on a user photo = "no photo" by design (B19)
    if (r.status() >= 400 && !/\/api\/user\/\d+\/photo/.test(r.url())) problems.push(`${key}: ${r.status()} ${r.url()}`);
  });
  if (account) {
    await page.goto('sign-in');
    // fill(), not typing: fast digits + Enter look like a card reader (shared/card-swipe)
    await page.fill('input[name=employeeCode]', account);
    await page.fill('input[name=password]', password);
    await page.click('button[type=submit]');
    await page.waitForURL(/\/(app\/|change-password)/, { waitUntil: 'commit' }); // must-change accounts land on /change-password
  }
  sessions.set(key, page);
  return page;
}

// Don't wait for networkidle — the bell / boards poll forever (§4 ขั้น B).
// dialog = the step shoots a sweetalert2 popup it just opened — don't wait for it to go away.
async function settle(page, dialog) {
  await page.waitForLoadState('domcontentloaded');
  // transitions only — animation:none breaks sweetalert2 (it waits for animationend, §8)
  await page.addStyleTag({
    content: '*,*::before,*::after{transition:none!important;scroll-behavior:auto!important}',
  });
  if (!dialog)
    await page
      .locator('.swal2-container')
      .waitFor({ state: 'detached', timeout: 10_000 })
      .catch(() => {});
  await page.waitForTimeout(900); // fade-up entrance animations
}

// Union of every element the locator matches (use .first() in topics.mjs to pin one),
// in page coordinates so scrolling between measure and shot doesn't matter.
async function rectOf(locator) {
  if (!(await locator.count())) return null;
  return locator.evaluateAll((els) => {
    const rs = els.map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
    if (!rs.length) return null;
    const left = Math.min(...rs.map((r) => r.left));
    const top = Math.min(...rs.map((r) => r.top));
    const right = Math.max(...rs.map((r) => r.right));
    const bottom = Math.max(...rs.map((r) => r.bottom));
    return { x: left + scrollX, y: top + scrollY, width: right - left, height: bottom - top };
  });
}

// The shot runs from the top of the first locator to the bottom of the last. Width by mode:
// 'page' = full page width · 'main' = the <main> column (desktop sidebar left out) · 'tight' = the locators.
async function union(page, locators, mode) {
  const rects = (await Promise.all(locators.map(rectOf))).filter(Boolean);
  if (!rects.length) throw new Error('shoot: ไม่เจอ element ที่จะถ่าย');
  const top = Math.max(0, Math.min(...rects.map((r) => r.y)) - PAD);
  const bottom = Math.max(...rects.map((r) => r.y + r.height)) + PAD;
  const pageWidth = await page.evaluate(() => document.documentElement.clientWidth);
  let left = 0;
  let right = pageWidth;
  if (mode === 'main') {
    const m = await rectOf(page.locator('main').first());
    if (!m) throw new Error('shoot: ไม่เจอ <main>');
    [left, right] = [m.x, m.x + m.width];
  } else if (mode === 'tight') {
    left = Math.max(0, Math.min(...rects.map((r) => r.x)) - PAD);
    right = Math.min(pageWidth, Math.max(...rects.map((r) => r.x + r.width)) + PAD);
  } else if (mode !== 'page') throw new Error(`frame ไม่รู้จัก: ${mode}`);
  return {
    x: Math.floor(left),
    y: Math.floor(top),
    width: Math.ceil(right - left),
    height: Math.ceil(bottom - top),
  };
}

function fail(msg) {
  throw new Error(msg);
}

function toPercent(r, f) {
  const x0 = Math.max(r.x - MARK_PAD, f.x);
  const y0 = Math.max(r.y - MARK_PAD, f.y);
  const x1 = Math.min(r.x + r.width + MARK_PAD, f.x + f.width);
  const y1 = Math.min(r.y + r.height + MARK_PAD, f.y + f.height);
  const pct = (v, total) => Math.round((v / total) * 10000) / 100;
  return {
    x: pct(x0 - f.x, f.width),
    y: pct(y0 - f.y, f.height),
    w: pct(x1 - x0, f.width),
    h: pct(y1 - y0, f.height),
  };
}

function writeCheckPage(marks) {
  const html = Object.entries(marks)
    .map(([img, m]) => {
      const boxes = m.boxes
        .map(
          (b) =>
            `<span style="position:absolute;left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%;border:3px solid #e5484d;border-radius:8px"><b style="position:absolute;top:-12px;left:-12px;background:#e5484d;color:#fff;border-radius:99px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font:12px sans-serif">${b.n}</b></span>`,
        )
        .join('');
      return `<figure style="display:inline-block;vertical-align:top;margin:16px"><figcaption>${img}</figcaption><div style="position:relative;width:${m.width}px;margin:12px"><img src="${img}.jpg" style="width:100%;display:block">${boxes}</div></figure>`;
    })
    .join('');
  fs.writeFileSync(path.join(OUT, 'check.html'), `<!doctype html><meta charset="utf-8"><body style="background:#ddd">${html}`);
}

// out/ → public/guide/ + guide-data.ts. Backs up what it replaces into guide-capture/backup/<time>/.
function publish() {
  const marks = JSON.parse(fs.readFileSync(path.join(OUT, 'marks.json'), 'utf8'));
  const guides = TOPICS.map((t) => ({
    id: t.id,
    title: t.title,
    ...(t.routes && { routes: t.routes }),
    ...(t.permission && { permission: t.permission }),
    ...(t.public && { public: true }),
    ...(t.note && { note: t.note }),
    steps: t.steps.map((s) => {
      const m = marks[s.image];
      if (!m) throw new Error(`ยังไม่ได้แคป ${s.image}`);
      if (!fs.existsSync(path.join(OUT, s.image + '.jpg'))) throw new Error(`ไม่มีไฟล์ ${s.image}.jpg`);
      if (m.boxes.length !== s.marks.length) throw new Error(`${s.image}: กรอบ ${m.boxes.length} ไม่เท่าคำอธิบาย ${s.marks.length} — แคปใหม่`);
      return {
        image: `guide/${s.image}.jpg`,
        alt: s.alt,
        boxes: m.boxes,
        points: s.marks.map(([, text]) => text),
        tall: m.height > m.width || undefined,
      };
    }),
  }));

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(HERE, 'backup', stamp);
  if (fs.existsSync(PUBLIC_DIR) || fs.existsSync(DATA_FILE)) {
    fs.mkdirSync(backup, { recursive: true });
    if (fs.existsSync(PUBLIC_DIR)) fs.cpSync(PUBLIC_DIR, path.join(backup, 'guide'), { recursive: true });
    if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, path.join(backup, 'guide-data.ts'));
    console.log('backup →', backup);
  }

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  for (const t of guides) for (const s of t.steps) fs.copyFileSync(path.join(OUT, path.basename(s.image)), path.join(PUBLIC_DIR, path.basename(s.image)));
  const body = JSON.stringify(guides, null, 2);
  fs.writeFileSync(
    DATA_FILE,
    `// GENERATED by guide-capture/capture.mjs --publish — edit guide-capture/topics.mjs, not this file.\nimport { Guide } from './guide.types';\n\nexport const GUIDES: Guide[] = ${body};\n`,
  );
  console.log(`✓ ${guides.length} หัวข้อ → ${DATA_FILE}\n  รัน npm test (guide-data.spec ตรวจ validateGuides) ต่อ`);
}

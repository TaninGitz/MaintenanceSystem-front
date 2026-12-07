// B20 round 2 — put today's repairs in every status on the demo lines SG / WD (B21 codes), so the line
// page, the confirm / rework card, the board columns and the work-log card have something to show.
// Round 3 — admin password = demo1234 (capture signs in with it), new user req05 still on its temp
// password (first-login change-password shot → out/new-user.json), one tap of an unknown card (login log).
// Drives the real API with demo accounts (same rules as the app — nothing is written directly).
//
//   node guide-capture/scenario.mjs            dry run: what it would do, writes nothing
//   node guide-capture/scenario.mjs --apply    do it
//
// ⚠ ONLY against the guide copy DB (Press_MS_guide) — repairs can't be deleted. Guard (B23): the API must
// answer with header X-Guide-DB: Press_MS_guide, which server.js sends only when started through
// prisma/guide-env.js — the dev API (npm run dev) has no such header → it stops before anything, dry run too.
// Idempotent per machine: a machine that already has an open repair is skipped.
// Env: GUIDE_API (default http://localhost:3000), DEMO_PASSWORD (default demo1234).
import fs from 'node:fs';

const API = process.env.GUIDE_API ?? 'http://localhost:3000';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'demo1234';
const APPLY = process.argv.includes('--apply');
const GUIDE_DB = 'Press_MS_guide';
const ACTIVE = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'DONE', 'REWORK'];

// machine → story (codes from prisma/seed-demo.js)
// seed:mock already leaves MC-A3 in progress and MC-S1 done → those two are skipped, and the
// line page / confirm topics use line WD (two awaiting confirm + a stopped machine).
const STORIES = [
  { machine: 'MC-A1', impact: 'LINE_STOP', stoppedMin: 25, symptom: 'S-01', by: 'req01', steps: [] },
  { machine: 'MC-S3', impact: 'LINE_STOP', stoppedMin: 40, symptom: 'S-01', by: 'lead01', steps: [] },
  {
    machine: 'MC-A2',
    impact: 'ABNORMAL',
    symptom: 'S-02',
    by: 'req01',
    steps: [
      { as: 'leader01', action: 'assign', tech: 'tech01' },
      { as: 'tech01', action: 'start' },
    ],
  },
  {
    machine: 'MC-A3',
    impact: 'QUALITY',
    symptom: 'S-03',
    by: 'lead01',
    steps: [
      { as: 'tech03', action: 'claim' },
      { as: 'tech03', action: 'start' },
      { as: 'tech03', action: 'done', cause: 'C-02', fix: 'A-03' },
    ],
  },
  {
    machine: 'MC-S1',
    impact: 'ABNORMAL',
    symptom: 'S-04',
    by: 'req01',
    steps: [
      { as: 'tech04', action: 'claim' },
      { as: 'tech04', action: 'start' },
      { as: 'tech04', action: 'hold', reason: 'รอซีลกระบอกจากผู้ขาย' },
    ],
  },
  {
    machine: 'MC-S2',
    impact: 'LINE_STOP',
    stoppedMin: 70,
    symptom: 'S-01',
    by: 'lead01',
    steps: [
      { as: 'tech05', action: 'claim' },
      { as: 'tech05', action: 'start' },
      { as: 'tech05', action: 'done', cause: 'C-01', fix: 'A-01' },
    ],
  },
  // B31 — a Job modify (B30) in progress → the technician's "บันทึกงาน" form (tech-done-2). tech03, not
  // tech02: tech02's first "งานของฉัน" job is what tech-job-1 / tech-done-1 shoot.
  {
    machine: 'MC-A4',
    impact: 'MODIFY',
    detail: 'ขอติดตั้งพัดลมเป่าชิ้นงานที่ทางออกแม่พิมพ์ 1 ตัว',
    by: 'req01',
    steps: [
      { as: 'tech03', action: 'claim' },
      { as: 'tech03', action: 'start' },
    ],
  },
];

const tokens = new Map();
async function call(as, method, url, body) {
  if (!tokens.has(as)) {
    const r = await fetch(API + '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ employeeCode: as, password: PASSWORD }),
    });
    const j = await r.json();
    if (!r.ok || !j.accessToken) throw new Error(`login ${as}: ${r.status} ${j.message ?? ''}`);
    tokens.set(as, j.accessToken);
  }
  const r = await fetch(API + url, {
    method,
    headers: { authorization: 'Bearer ' + tokens.get(as), ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${as} ${method} ${url}: ${r.status} ${j.message ?? ''}`);
  return j;
}
const get = (as, url) => call(as, 'GET', url);
const post = (as, url, body) => call(as, 'POST', url, body);

// 1. guard — never write into any DB but the guide copy (dev and guide both hold only demo people now)
const db = (await fetch(API + '/api/setting/public').catch(() => null))?.headers.get('x-guide-db');
if (db !== GUIDE_DB) {
  console.error(`✗ หยุด: API ${API} ไม่ได้ชี้ DB ไกด์ (X-Guide-DB = ${db ?? 'ไม่มี'}) — เปิด API ด้วย node -r ./prisma/guide-env.js server.js ก่อน (ARCHITECTURE §7)`);
  process.exit(1);
}
const techs = (await get('leader01', '/api/repair/technicians')).results;
const techId = Object.fromEntries(techs.map((t) => [t.employeeCode, t.id]));

// 2. lookups
const machines = (await get('leader01', '/api/machine/list')).results;
const codes = (await get('leader01', '/api/failure-code/list')).results;
const codeId = (code) => codes.find((c) => c.code === code)?.id ?? fail(`ไม่พบ failure code ${code}`);
const open = (await get('leader01', '/api/repair/list?status=' + ACTIVE.join(','))).results ?? []; // ≤50 — plenty for 5 machines

function fail(msg) {
  throw new Error(msg);
}

console.log(APPLY ? '— apply —' : '— dry run (ใส่ --apply เพื่อเขียนจริง) —');
for (const s of STORIES) {
  const m = machines.find((x) => x.code === s.machine);
  if (!m) {
    console.log(`✗ ${s.machine}: ไม่พบเครื่อง (รัน seed:demo ก่อน)`);
    continue;
  }
  if (open.some((r) => r.machine?.code === s.machine)) {
    console.log(`· ${s.machine}: มีใบค้างอยู่แล้ว ข้าม`);
    continue;
  }
  console.log(`+ ${s.machine} ${s.impact} → ${s.steps.map((x) => x.action).join(' → ') || 'OPEN'}`);
  if (!APPLY) continue;

  const comps = (await get('leader01', `/api/component/list?machineId=${m.id}`)).results.filter((c) => c.status === 'use');
  const body = { machineId: m.id, impact: s.impact, detail: s.detail ?? 'ข้อมูลตัวอย่างสำหรับไกด์' };
  if (s.impact !== 'MODIFY') {
    // a Job modify (B30) has no symptom / stop time — the API stamps stoppedAt itself
    body.symptomCodeId = codeId(s.symptom);
    body.stoppedAt = new Date(Date.now() - (s.stoppedMin ?? 10) * 60_000).toISOString();
  }
  const created = await post(s.by, '/api/repair/create', body);
  const id = created.result.id;

  for (const st of s.steps) {
    const b = { action: st.action };
    if (st.tech) b.techId = techId[st.tech] ?? fail(`ไม่พบ ${st.tech}`);
    if (st.reason) b.reason = st.reason;
    if (st.action === 'done') Object.assign(b, { actualComponentId: comps[0]?.id, causeCodeId: codeId(st.cause), actionCodeId: codeId(st.fix) });
    await post(st.as, `/api/repair/${id}/action`, b);
  }
  console.log(`  ✓ ใบ id ${id}`);
}

// ---------------------------------------------------------------- round 3 (admin topics)
// a. admin: fresh DB = admin123 + must change → demo1234 (capture signs every account in with it)
const adminLogin = async (password) => {
  const r = await fetch(API + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ employeeCode: 'admin', password }) });
  return r.ok ? r.json() : null;
};
const admin = await adminLogin(PASSWORD);
if (admin && !admin.mustChangePassword) console.log('· admin: รหัส demo แล้ว ข้าม');
else {
  console.log('+ admin: admin123 → รหัส demo');
  if (APPLY) {
    const first = (await adminLogin('admin123')) ?? fail('admin: login admin123 ไม่ได้');
    const r = await fetch(API + '/api/auth/change-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + first.accessToken },
      body: JSON.stringify({ oldPassword: 'admin123', newPassword: PASSWORD }),
    });
    if (!r.ok) fail(`admin change-password: ${r.status}`);
  }
}

// b. req05 — a new employee still on the temp password (sign-in topic, last step)
const NEW_USER = 'req05';
const newUserFile = new URL('./out/new-user.json', import.meta.url);
if (APPLY || admin) {
  const users = (await get('admin', '/api/user/list?q=' + NEW_USER)).results ?? [];
  if (users.some((u) => u.employeeCode === NEW_USER)) console.log(`· ${NEW_USER}: มีแล้ว ข้าม (รหัสชั่วคราวอยู่ใน out/new-user.json)`);
  else {
    console.log(`+ ${NEW_USER}: ผู้ใช้ใหม่ (ยังไม่เปลี่ยนรหัส)`);
    if (APPLY) {
      const dept = (await get('admin', '/api/department/list')).results.find((d) => d.code === 'PROD1') ?? fail('ไม่พบแผนก PROD1');
      const r = await post('admin', '/api/user/create', { employeeCode: NEW_USER, name: 'พนักงานใหม่ ทดลองระบบ', departmentId: dept.id, roles: ['REQUESTER'] });
      fs.mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
      fs.writeFileSync(newUserFile, JSON.stringify({ employeeCode: NEW_USER, password: r.result.tempPassword }));
    }
  }
} else console.log(`+ ${NEW_USER}: ผู้ใช้ใหม่ (หลังตั้งรหัส admin)`);

// c. one tap of a card nobody owns → a failed row in the login log ("ลงทะเบียนบัตร" button)
const UNKNOWN_CARD = '7700000999';
console.log(`+ แตะบัตรที่ยังไม่ลงทะเบียน ${UNKNOWN_CARD} (ทุกครั้งที่รัน --apply เพิ่ม 1 แถว)`);
if (APPLY) await fetch(API + '/api/auth/card-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cardNo: UNKNOWN_CARD }) });

// d. B32: one machine already deactivated with a reason → master-machine-4/5 (list row + history)
const OFF_MACHINE = 'M-WP-01';
const offRow = (await get('admin', '/api/machine/list?includeInactive=1&q=' + OFF_MACHINE)).results.find((m) => m.code === OFF_MACHINE) ?? fail(`ไม่พบเครื่อง ${OFF_MACHINE}`);
if (offRow.status === 'inactive') console.log(`· ${OFF_MACHINE}: ปิดใช้งานอยู่แล้ว ข้าม`);
else {
  console.log(`+ ${OFF_MACHINE}: ปิดใช้งาน (ชำรุด รอซ่อมใหญ่)`);
  if (APPLY) await call('admin', 'PUT', '/api/machine/status', { id: offRow.id, active: false, reasonCode: 'MAJOR_REPAIR', reasonText: 'มอเตอร์ไหม้ ส่งซ่อมภายนอก' });
}

// e. B34/B37: a factory layout (2 saves → history has an old version to preview) for the layout topics.
// Lines SS and OF stay unplaced so the edit tray has machines in it. Skipped once any layout exists.
const layout = await get('admin', '/api/layout');
if (layout.version > 0) console.log(`· ผังโรงงาน: มีแล้ว (เวอร์ชัน ${layout.version}) ข้าม`);
else {
  console.log('+ ผังโรงงาน: วางผังตัวอย่าง 2 เวอร์ชัน');
  const mid = (code) => layout.machines.find((m) => m.code === code)?.id ?? fail(`ไม่พบเครื่อง ${code} บนผัง`);
  const row = (codes, x, y) => codes.map((c, i) => ({ type: 'MACHINE', machineId: mid(c), x: x + i * 7, y, w: 6, h: 4 }));
  const v1 = [
    { type: 'ZONE', label: 'ไลน์ SG', color: 'blue', x: 2, y: 2, w: 40, h: 18 },
    ...row(['MC-A1', 'MC-A2', 'MC-A3', 'MC-A4', 'MC-A5'], 5, 5),
    ...row(['MC-D1', 'MC-D2', 'MC-D3', 'MC-D4', 'MC-D5'], 5, 12),
    { type: 'ZONE', label: 'ไลน์ WD', color: 'green', x: 46, y: 2, w: 32, h: 18 },
    ...row(['MC-S1', 'MC-S2', 'MC-S3', 'MC-S4'], 48, 5),
    ...row(['MC-S5', 'MC-S6'], 48, 12),
    { type: 'ZONE', label: 'Annealing', color: 'amber', x: 2, y: 24, w: 24, h: 12 },
    ...row(['MC-N1', 'MC-N2', 'MC-N3'], 4, 28),
    { type: 'TEXT', label: 'ทางเดิน', x: 2, y: 40, w: 92, h: 3 },
  ];
  const v2 = [
    ...v1,
    { type: 'ZONE', label: 'เครื่องล้าง', color: 'gray', x: 30, y: 24, w: 18, h: 12 },
    ...row(['MC-W1', 'MC-W2'], 33, 28),
    { type: 'TEXT', label: 'ทางเข้า', x: 82, y: 49, w: 12, h: 3 },
  ];
  if (APPLY) {
    await call('admin', 'PUT', '/api/layout', { version: 0, items: v1 });
    await call('admin', 'PUT', '/api/layout', { version: 1, items: v2 });
  }
}

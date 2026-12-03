import { Guide } from './guide.types';

// B20 — sanity rules for guide-data.ts (web-guide-feature-howto.md §5). Returns Thai error
// messages; [] = OK. guide-capture/ runs the same rules (via the spec) before images ship.

// Text that changes between captures or points at a person/record (§4 ขั้น E).
const FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /MR-\d{4}-\d{4}/i, why: 'เลขใบซ่อม' },
  { re: /\b(?:M|AC)-[A-Z]+-\d{2}\b/, why: 'รหัสเครื่อง' },
  { re: /\bMC-[A-Z]\d+\b/, why: 'รหัสเครื่อง' }, // B21 MC NO (MC-A1, MC-S6)
  { re: /\b(?:req|lead|leader|tech|sup|off)\d{2}\b/i, why: 'รหัสพนักงาน demo' },
  { re: /\b\d{10}\b/, why: 'เลขบัตร' },
  { re: /\/app\//, why: 'path ภายใน' },
  { re: /permission/i, why: 'คำว่า permission' },
];

// Demo / mock account names (api prisma/seed-demo.js + seed-mock.js) — first names are enough.
const DEMO_NAMES = [
  'สมชาย', 'สมศักดิ์', 'วีระ', 'ประยุทธ์', 'ประเสริฐ',
  'มานพ', 'สุดา', 'วิไล', 'ชาตรี', 'พรทิพย์', 'สมปอง', 'ธนา', 'อนุชา', 'กิตติ', 'สมบัติ',
];

function forbiddenIn(text: string | undefined): string | null {
  if (!text) return null;
  for (const f of FORBIDDEN) if (f.re.test(text)) return f.why;
  const name = DEMO_NAMES.find((n) => text.includes(n));
  return name ? `ชื่อคน (${name})` : null;
}

const inRange = (v: number) => Number.isFinite(v) && v >= 0 && v <= 100;

export function validateGuides(guides: Guide[], knownPermissions: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const g of guides) {
    const tag = g.id || '(ไม่มี id)';
    if (!g.id?.trim()) errors.push(`${tag}: ต้องมี id`);
    else if (seen.has(g.id)) errors.push(`${tag}: id ซ้ำ`);
    seen.add(g.id);
    if (!g.title?.trim()) errors.push(`${tag}: ต้องมีชื่อหัวข้อ`);
    if (!g.steps?.length) errors.push(`${tag}: ต้องมีอย่างน้อย 1 ขั้น`);

    const perms = g.permission === undefined ? [] : Array.isArray(g.permission) ? g.permission : [g.permission];
    for (const p of perms) if (!knownPermissions.includes(p)) errors.push(`${tag}: สิทธิ์ "${p}" ไม่มีในเมนู`);
    if (g.public && perms.length) errors.push(`${tag}: หัวข้อ public ใส่สิทธิ์ไม่ได้`);

    for (const [field, text] of [['ชื่อหัวข้อ', g.title], ['หมายเหตุ', g.note]] as const) {
      const bad = forbiddenIn(text);
      if (bad) errors.push(`${tag} ${field}: มี${bad}`);
    }

    (g.steps ?? []).forEach((s, i) => {
      const st = `${tag} ขั้น ${i + 1}`;
      if (!s.image) errors.push(`${st}: ไม่มีภาพ`);
      else if (s.image.startsWith('/')) errors.push(`${st}: path ภาพต้องไม่ขึ้นต้นด้วย / (${s.image})`);
      if (s.boxes.length !== s.points.length) errors.push(`${st}: กรอบ ${s.boxes.length} แต่คำอธิบาย ${s.points.length}`);

      s.boxes.forEach((b, j) => {
        if (b.n !== j + 1) errors.push(`${st}: กรอบลำดับที่ ${j + 1} มีเลข ${b.n} (ต้องเรียง 1..N)`);
        const ok = [b.x, b.y, b.w, b.h].every(inRange) && b.w > 0 && b.h > 0 && b.x + b.w <= 100 && b.y + b.h <= 100;
        if (!ok) errors.push(`${st}: กรอบ ${b.n} หลุดภาพ (${b.x},${b.y},${b.w},${b.h})`);
      });

      for (const [field, text] of [['alt', s.alt], ...s.points.map((p, k) => [`ข้อ ${k + 1}`, p])] as [string, string][]) {
        const bad = forbiddenIn(text);
        if (bad) errors.push(`${st} ${field}: มี${bad}`);
      }
    });
  }
  return errors;
}

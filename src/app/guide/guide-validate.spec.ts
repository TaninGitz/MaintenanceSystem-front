import { validateGuides } from './guide-validate';
import { Guide, GuideStep } from './guide.types';

const step = (over: Partial<GuideStep> = {}): GuideStep => ({
  image: 'guide/a.jpg',
  alt: 'หน้าหลัก',
  boxes: [
    { n: 1, x: 10, y: 10, w: 20, h: 10 },
    { n: 2, x: 50, y: 50, w: 40, h: 40 },
  ],
  points: ['กดปุ่มแจ้งซ่อม', 'ดูใบที่ยังไม่ปิด'],
  ...over,
});
const guide = (over: Partial<Guide> = {}): Guide => ({ id: 'home', title: 'หน้าหลัก', steps: [step()], ...over });
const PERMS = ['repair.create', 'repair.work'];
const check = (g: Partial<Guide>) => validateGuides([guide(g)], PERMS);

describe('validateGuides', () => {
  it('a well-formed guide has no errors', () => {
    expect(check({})).toEqual([]);
    expect(check({ permission: ['repair.create', 'repair.work'], routes: ['/app/home'] })).toEqual([]);
  });

  it('boxes and points must have the same count', () => {
    expect(check({ steps: [step({ points: ['เดียว'] })] })[0]).toContain('home ขั้น 1');
  });

  it('box numbers run 1..N in order with no repeats', () => {
    const boxes = [
      { n: 1, x: 0, y: 0, w: 10, h: 10 },
      { n: 1, x: 0, y: 0, w: 10, h: 10 },
    ];
    expect(check({ steps: [step({ boxes })] }).length).toBeGreaterThan(0);
    const skip = [
      { n: 1, x: 0, y: 0, w: 10, h: 10 },
      { n: 3, x: 0, y: 0, w: 10, h: 10 },
    ];
    expect(check({ steps: [step({ boxes: skip })] }).length).toBeGreaterThan(0);
  });

  it('box must sit inside the image (0–100, x+w ≤ 100, y+h ≤ 100, w/h > 0)', () => {
    const bad = (b: object) => check({ steps: [step({ boxes: [{ n: 1, x: 0, y: 0, w: 10, h: 10, ...b }], points: ['x'] })] });
    expect(bad({ x: -1 })).not.toEqual([]);
    expect(bad({ x: 95, w: 10 })).not.toEqual([]);
    expect(bad({ y: 91, h: 10 })).not.toEqual([]);
    expect(bad({ w: 0 })).not.toEqual([]);
    expect(bad({ x: 90, w: 10, y: 90, h: 10 })).toEqual([]); // exactly the edge is fine
  });

  it('image path must be relative (base href /MMpress/) and not empty', () => {
    expect(check({ steps: [step({ image: '/guide/a.jpg' })] })).not.toEqual([]);
    expect(check({ steps: [step({ image: '' })] })).not.toEqual([]);
  });

  it('a guide needs at least one step, an id and a title; ids are unique', () => {
    expect(check({ steps: [] })).not.toEqual([]);
    expect(check({ title: ' ' })).not.toEqual([]);
    expect(validateGuides([guide(), guide()], PERMS).some((e) => e.includes('ซ้ำ'))).toBe(true);
  });

  it('permission must be one the nav uses', () => {
    expect(check({ permission: 'repair.nope' })).not.toEqual([]);
    expect(check({ permission: ['repair.create', 'nope'] })).not.toEqual([]);
  });

  it('public and permission together make no sense', () => {
    expect(check({ public: true, permission: 'repair.create' })).not.toEqual([]);
  });

  describe('forbidden text (data that changes or identifies people)', () => {
    const say = (text: string) => check({ steps: [step({ points: ['ok', text] })] });
    it.each([
      ['repair number', 'เปิดใบ MR-2611-0009'],
      ['machine code', 'เลือกเครื่อง M-PRESS-01'],
      ['office machine code', 'แอร์ AC-OFF-01'],
      ['machine code MC NO (B21)', 'เลือกเครื่อง MC-A1'],
      ['machine code MC NO two digits', 'เครื่อง MC-S12 หยุด'],
      ['demo employee code req05 (round 3 new user)', 'เข้าด้วย req05'],
      ['demo employee code', 'เข้าด้วย tech01'],
      ['demo employee code (leader)', 'ให้ leader02 มอบหมาย'],
      ['card number', 'แตะบัตร 1192853835'],
      ['demo person name', 'ช่างวีระ กล้าหาญ รับงาน'],
      ['internal route', 'ไปที่ /app/queue'],
      ['permission word', 'ต้องมี permission ก่อน'],
    ])('%s', (_label, text) => {
      expect(say(text)).not.toEqual([]);
    });

    it('also checks title, note and alt', () => {
      expect(check({ title: 'ใบ MR-2611-0001' })).not.toEqual([]);
      expect(check({ note: 'บัญชี req01' })).not.toEqual([]);
      expect(check({ steps: [step({ alt: 'เครื่อง M-WASH-01' })] })).not.toEqual([]);
    });

    it('normal menu wording passes', () => {
      expect(say('กด "คิวงานช่าง" แล้วเลือกงาน — Line stop / Man-hour / Downtime')).toEqual([]);
      expect(say('ตั้งค่า MC ทุกเครื่อง / ส่งออก Excel')).toEqual([]);
    });
  });
});

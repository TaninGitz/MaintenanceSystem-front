import { workLogRows, endEditDefault, endEditIso } from './work-log';

const at = (hhmm: string, day = '24') => `2026-11-${day}T${hhmm}:00+07:00`;
const iso = (s: string) => new Date(s).toISOString();
const team = [
  { user: { id: 5, name: 'ช่าง ก' } },
  { user: { id: 6, name: 'ช่าง ข' } },
];
const log = (over: Record<string, any>) => ({ id: 1, userId: 5, startedAt: iso(at('08:00')), endedAt: iso(at('10:00')), autoCut: false, editedAt: null, editNote: null, editedByName: null, ...over });

describe('workLogRows (B7c time blocks)', () => {
  const now = new Date(at('12:00')).getTime();

  it('name from the team, minutes, open log runs to now, newest first', () => {
    const rows = workLogRows([log({ id: 1 }), log({ id: 2, userId: 6, startedAt: iso(at('11:00')), endedAt: null })], team, now);
    expect(rows.map((r) => [r.id, r.name, r.minutes, r.open])).toEqual([
      [2, 'ช่าง ข', 60, true],
      [1, 'ช่าง ก', 120, false],
    ]);
  });

  it('badges: auto-cut and edited (with who / reason)', () => {
    const [r] = workLogRows([log({ autoCut: true, editedAt: iso(at('11:00')), editNote: 'ลืมกดหยุด', editedByName: 'หัวหน้า' })], team, now);
    expect(r.badges.map((b) => b.label)).toEqual(['ตัดอัตโนมัติ', 'แก้ไขแล้ว']);
    expect(r.editInfo).toBe('แก้โดย หัวหน้า · ลืมกดหยุด');
  });

  it('plain log has no badges; unknown user falls back to #id', () => {
    const [r] = workLogRows([log({ userId: 99 })], team, now);
    expect(r.badges).toEqual([]);
    expect(r.editInfo).toBeNull();
    expect(r.name).toBe('#99');
  });
});

describe('endEditDefault / endEditIso (DD/MMM date + HH:mm, Bangkok time)', () => {
  it('prefills with the current end, or now for an open log', () => {
    expect(endEditDefault(log({ endedAt: iso(at('10:05')) }), new Date(at('12:00')))).toEqual({ date: '2026-11-24', time: '10:05' });
    expect(endEditDefault(log({ endedAt: null }), new Date(at('00:30', '25')))).toEqual({ date: '2026-11-25', time: '00:30' });
  });

  it('builds the ISO instant; incomplete / bad input → null', () => {
    expect(endEditIso('2026-11-24', '9:30')).toBe(iso(at('09:30')));
    expect(endEditIso(null, '09:30')).toBeNull();
    expect(endEditIso('2026-11-24', '25:00')).toBeNull();
  });
});

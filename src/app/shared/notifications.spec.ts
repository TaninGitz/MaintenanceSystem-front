import { mergeNotifications, needsBeep, noteTime, toastFor, Note } from './notifications';

const note = (id: number, extra: Partial<Note> = {}): Note => ({ id, requestId: 1, type: 'NEW', title: `t${id}`, body: `b${id}`, sound: false, readAt: null, createdAt: '2026-11-21T03:00:00Z', ...extra });

describe('mergeNotifications (bell list)', () => {
  it('new ones on top, newest first, no duplicates, capped', () => {
    const list = [note(3), note(2), note(1)];
    expect(mergeNotifications(list, [note(4), note(5)], 4).map((n) => n.id)).toEqual([5, 4, 3, 2]);
    expect(mergeNotifications(list, [note(3)], 10).map((n) => n.id)).toEqual([3, 2, 1]);
    expect(mergeNotifications([], [], 10)).toEqual([]);
  });
});

describe('toastFor', () => {
  it('one → its title + body; several → a count (the newest title as text)', () => {
    expect(toastFor([note(7)])).toEqual({ title: 't7', text: 'b7' });
    expect(toastFor([note(7), note(8)])).toEqual({ title: 'แจ้งเตือนใหม่ 2 รายการ', text: 't8' });
    expect(toastFor([])).toBeNull();
  });
});

describe('needsBeep (Line stop sound, spec §9.1)', () => {
  it('only when a new one has sound and the device has sound on', () => {
    expect(needsBeep([note(1), note(2, { sound: true })], true)).toBe(true);
    expect(needsBeep([note(1, { sound: true })], false)).toBe(false);
    expect(needsBeep([note(1)], true)).toBe(false);
  });
});

describe('noteTime (bell list)', () => {
  it('DD/MMM HH:mm in Bangkok time', () => {
    expect(noteTime('2026-11-21T03:05:00Z')).toBe('21/Nov 10:05');
    expect(noteTime('2026-12-31T17:30:00Z')).toBe('01/Jan 00:30');
  });
});

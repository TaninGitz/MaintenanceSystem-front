import { ACTION_LABELS, IMPACTS, componentPaths, fitWithin, fromLocalInput, impactLabel, minutesLabel, showDateTime, toLocalInput } from './repair';

describe('impacts / actions', () => {
  it('3 impacts with Thai labels (spec §6.3)', () => {
    expect(IMPACTS.map((i) => i.key)).toEqual(['LINE_STOP', 'ABNORMAL', 'QUALITY']);
    expect(impactLabel('LINE_STOP')).toBe('เครื่องหยุด (Line stop)');
    expect(impactLabel('X')).toBe('X');
  });
  it('a label for every API action', () => {
    for (const a of ['claim', 'assign', 'start', 'hold', 'resume', 'done', 'confirm', 'rework', 'cancel', 'editDone', 'priority']) {
      expect(ACTION_LABELS[a]).toBeTruthy();
    }
  });
});

describe('minutesLabel', () => {
  it('ชม. + นาที', () => {
    expect(minutesLabel(0)).toBe('0 นาที');
    expect(minutesLabel(45)).toBe('45 นาที');
    expect(minutesLabel(60)).toBe('1 ชม.');
    expect(minutesLabel(660)).toBe('11 ชม.');
    expect(minutesLabel(2100 + 5)).toBe('35 ชม. 5 นาที');
    expect(minutesLabel(null)).toBe('—');
  });
});

describe('Bangkok time for inputs / display (device timezone ignored)', () => {
  it('UTC instant → datetime-local value in +07:00', () => {
    expect(toLocalInput(new Date('2026-11-20T15:30:45Z'))).toBe('2026-11-20T22:30');
    expect(toLocalInput(new Date('2026-11-30T17:05:00Z'))).toBe('2026-12-01T00:05');
  });
  it('datetime-local value → ISO instant', () => {
    expect(fromLocalInput('2026-11-20T22:30')).toBe('2026-11-20T15:30:00.000Z');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('garbage')).toBeNull();
  });
  it('display DD/MMM/YYYY HH:mm (user 2026-11-20)', () => {
    expect(showDateTime('2026-11-20T15:30:00Z')).toBe('20/Nov/2026 22:30');
    expect(showDateTime('2026-12-31T17:05:00Z')).toBe('01/Jan/2027 00:05'); // Bangkok day
    expect(showDateTime(null)).toBe('—');
  });
});

describe('fitWithin (photo resize before upload)', () => {
  it('keeps aspect ratio, never upscales', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('componentPaths (picker labels "parent › child")', () => {
  const nodes = [
    { id: 1, parentId: null, name: 'ระบบไฮดรอลิก', status: 'use', componentTypeId: null },
    { id: 2, parentId: 1, name: 'ปั๊ม', status: 'use', componentTypeId: 7 },
    { id: 3, parentId: 2, name: 'ซีลเพลา', status: 'use', componentTypeId: 8 },
    { id: 4, parentId: 1, name: 'กระบอกสูบ', status: 'inactive', componentTypeId: 9 },
    { id: 5, parentId: 4, name: 'ซีลกระบอก', status: 'inactive', componentTypeId: 8 },
    { id: 6, parentId: null, name: 'ระบบไฟฟ้า', status: 'use', componentTypeId: null },
  ];
  it('active only, depth-first, full path, keeps type id (Thai name order like the tree view: ไฟฟ้า before ไฮดรอลิก)', () => {
    expect(componentPaths(nodes)).toEqual([
      { id: 6, label: 'ระบบไฟฟ้า', componentTypeId: null },
      { id: 1, label: 'ระบบไฮดรอลิก', componentTypeId: null },
      { id: 2, label: 'ระบบไฮดรอลิก › ปั๊ม', componentTypeId: 7 },
      { id: 3, label: 'ระบบไฮดรอลิก › ปั๊ม › ซีลเพลา', componentTypeId: 8 },
    ]);
  });
});

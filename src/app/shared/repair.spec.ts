import { doneFieldsOf, reportMissing, symptomText, ACTION_LABELS, IMPACTS, TEAM_ACTIONS, boardCardMeta, segmentStyle, segmentTotals, segmentWidths, timelineText, isOnJob, machineTile, waitLabel, componentPaths, helperChoices, memberRole, switchWarning, stepIndex, photoStageLabel, fitWithin, fromLocalInput, impactLabel, minutesLabel, showDateTime, toLocalInput } from './repair';

describe('impacts / actions', () => {
  it('3 impacts with Thai labels (spec §6.3) + Job modify (B30)', () => {
    expect(IMPACTS.map((i) => i.key)).toEqual(['LINE_STOP', 'ABNORMAL', 'QUALITY', 'MODIFY']);
    expect(impactLabel('MODIFY')).toBe('Job modify (ติดตั้ง/ดัดแปลง)');
    expect(impactLabel('LINE_STOP')).toBe('เครื่องหยุด (Line stop)');
    expect(impactLabel('X')).toBe('X');
  });
  it('a label for every API action', () => {
    for (const a of ['claim', 'assign', 'start', 'hold', 'resume', 'done', 'confirm', 'rework', 'cancel', 'editDone', 'priority', ...TEAM_ACTIONS]) {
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

describe('team (B7)', () => {
  it('team actions are the B7 ones (shown in the team card, not the top bar)', () => {
    expect([...TEAM_ACTIONS].sort()).toEqual(['addHelper', 'join', 'leave', 'removeHelper', 'startWork', 'stopWork']);
  });

  it('memberRole: ช่างหลัก / ผู้ช่วย / ออกจากงานแล้ว', () => {
    expect(memberRole({ role: 'PRIMARY', active: true })).toEqual({ label: 'ช่างหลัก', cls: 'bg-primary-tint text-primary' });
    expect(memberRole({ role: 'HELPER', active: true }).label).toBe('ผู้ช่วย');
    expect(memberRole({ role: null, active: false }).label).toBe('ออกจากงานแล้ว');
  });

  it('switchWarning only when an action opens my WorkLog while I work on another request', () => {
    const elsewhere = { requestId: 9, code: 'MR-2611-0009' };
    expect(switchWarning('startWork', elsewhere, 1)).toContain('MR-2611-0009');
    expect(switchWarning('start', elsewhere, 1)).toContain('MR-2611-0009');
    expect(switchWarning('resume', elsewhere, 1)).toContain('MR-2611-0009');
    expect(switchWarning('startWork', { requestId: 1, code: 'MR-2611-0001' }, 1)).toBeNull(); // same request
    expect(switchWarning('startWork', null, 1)).toBeNull();
    expect(switchWarning('hold', elsewhere, 1)).toBeNull();
  });

  it('helperChoices: technicians not currently in the job', () => {
    const techs = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }];
    const team = [{ user: { id: 1 }, active: true }, { user: { id: 3 }, active: false }];
    expect(helperChoices(techs, team).map((t) => t.id)).toEqual([2, 3]);
  });
});

describe('job page helpers (B8a)', () => {
  it('isOnJob: I am in the job and it still needs work (from allowedActions)', () => {
    expect(isOnJob('ASSIGNED', ['addHelper', 'start'])).toBe(true); // primary
    expect(isOnJob('IN_PROGRESS', ['leave', 'startWork'])).toBe(true); // helper
    expect(isOnJob('ON_HOLD', ['addHelper', 'resume'])).toBe(true);
    expect(isOnJob('IN_PROGRESS', ['addHelper', 'assign', 'join', 'priority'])).toBe(false); // leader not in job
    expect(isOnJob('DONE', ['editDone'])).toBe(false);
    expect(isOnJob('OPEN', ['claim'])).toBe(false);
  });
  it('waitLabel: time since report, minutes → ชม.', () => {
    const now = Date.parse('2026-11-21T10:00:00Z');
    expect(waitLabel('2026-11-21T09:53:00Z', now)).toBe('รอ 7 นาที');
    expect(waitLabel('2026-11-21T07:36:00Z', now)).toBe('รอ 2 ชม. 24 นาที');
    expect(waitLabel('2026-11-21T10:00:30Z', now)).toBe('รอ 0 นาที'); // clock skew → never negative
  });
});

describe('machineTile (B8b line screen)', () => {
  it('4 kinds, Line stop always red (spec §10)', () => {
    expect(machineTile('STOPPED', false)).toEqual({ label: 'หยุด', cls: 'bg-danger text-white' });
    expect(machineTile('STOPPED', true).label).toBe('หยุด · รออะไหล่');
    expect(machineTile('ABNORMAL', false).label).toBe('ผิดปกติ');
    expect(machineTile('ABNORMAL', true).label).toBe('ผิดปกติ · รออะไหล่');
    expect(machineTile('WAIT_CONFIRM', false).label).toBe('รอยืนยัน');
    expect(machineTile('RUNNING', false).label).toBe('เดินปกติ');
    expect(machineTile('X', false).label).toBe('X');
  });
});

describe('boardCardMeta (B9 board card time line)', () => {
  const now = Date.parse('2026-11-21T03:00:00Z'); // 10:00 Bangkok
  const base = { impact: 'ABNORMAL', priority: 'HIGH', reportedAt: '2026-11-21T02:53:00Z', stoppedAt: '2026-11-21T02:50:00Z', lastDoneAt: null, reworkCount: 0 };
  it('OPEN: priority · waiting time; Line stop: stopped for', () => {
    expect(boardCardMeta({ ...base, status: 'OPEN' }, now)).toBe('สูง · รอ 7 นาที');
    expect(boardCardMeta({ ...base, status: 'OPEN', impact: 'LINE_STOP' }, now)).toBe('เครื่องหยุด · 10 นาที');
  });
  it('working / hold: Line stop keeps showing the stop time, others the priority', () => {
    expect(boardCardMeta({ ...base, status: 'IN_PROGRESS', impact: 'LINE_STOP' }, now)).toBe('เครื่องหยุด · 10 นาที');
    expect(boardCardMeta({ ...base, status: 'ON_HOLD' }, now)).toBe('สูง · แจ้ง 09:53');
  });
  it('DONE: finished time + rework count', () => {
    expect(boardCardMeta({ ...base, status: 'DONE', lastDoneAt: '2026-11-21T03:42:00Z', reworkCount: 1 }, now)).toBe('เสร็จ 10:42 · ตีกลับ 1 ครั้ง');
    expect(boardCardMeta({ ...base, status: 'DONE', lastDoneAt: '2026-11-21T02:15:00Z' }, now)).toBe('เสร็จ 09:15');
  });
});

describe('detail timing (B9b)', () => {
  it('segmentStyle: a Thai label + colour per kind', () => {
    expect(segmentStyle('before_report').label).toBe('หยุด→แจ้ง');
    expect(segmentStyle('waiting').label).toBe('รอช่าง');
    expect(segmentStyle('repair').label).toBe('ซ่อม');
    expect(segmentStyle('hold').label).toBe('รออะไหล่');
    expect(segmentStyle('returned').label).toBe('รอยืนยัน / ตีกลับ');
    expect(segmentStyle('x').label).toBe('x');
  });
  it('segmentWidths: % of the whole span by real time, summing to 100', () => {
    const w = segmentWidths([
      { from: '2026-11-21T00:00:00Z', to: '2026-11-21T00:15:00Z' },
      { from: '2026-11-21T00:15:00Z', to: '2026-11-21T01:00:00Z' },
    ]);
    expect(w).toEqual([25, 75]);
    expect(segmentWidths([])).toEqual([]);
  });
  it('timelineText: one line per event kind', () => {
    const u = (name: string) => ({ id: 1, name });
    expect(timelineText({ kind: 'stopped', at: '', backdatedMin: 6 })).toEqual({ title: 'เครื่องหยุด', detail: 'ผู้แจ้งแก้ย้อนหลัง 6 นาที' });
    expect(timelineText({ kind: 'stopped', at: '', backdatedMin: 0 })).toEqual({ title: 'เครื่องหยุด', detail: '' });
    expect(timelineText({ kind: 'status', at: '', toStatus: 'ASSIGNED', actor: u('สมชาย'), note: null })).toEqual({ title: 'รับเรื่องแล้ว', detail: 'สมชาย' });
    expect(timelineText({ kind: 'status', at: '', toStatus: 'CLOSED', actor: null, note: 'x' })).toEqual({ title: 'ปิดงาน', detail: 'ระบบ' });
    expect(timelineText({ kind: 'helper', at: '', user: u('วีระ'), by: u('สมชาย') })).toEqual({ title: 'เพิ่มผู้ช่วย', detail: 'วีระ · เพิ่มโดย สมชาย' });
    expect(timelineText({ kind: 'helper', at: '', user: u('วีระ'), by: null })).toEqual({ title: 'เพิ่มผู้ช่วย', detail: 'วีระ เข้าร่วมเอง' });
    expect(timelineText({ kind: 'primary', at: '', user: u('ธนา'), from: u('สมชาย'), by: u('อนันต์'), keptAsHelper: true })).toEqual({ title: 'เปลี่ยนช่างหลัก', detail: 'สมชาย → ธนา (คนเดิมอยู่ต่อเป็นผู้ช่วย) · โดย อนันต์' });
    expect(timelineText({ kind: 'left', at: '', user: u('วีระ') })).toEqual({ title: 'ออกจากงาน', detail: 'วีระ' });
  });
});

describe('segmentTotals (legend under the time bar)', () => {
  it('one row per kind, in order of first appearance, minutes summed', () => {
    expect(segmentTotals([{ kind: 'waiting', minutes: 8 }, { kind: 'repair', minutes: 24 }, { kind: 'returned', minutes: 8 }, { kind: 'waiting', minutes: 2 }, { kind: 'repair', minutes: 2 }])).toEqual([
      { kind: 'waiting', minutes: 10 },
      { kind: 'repair', minutes: 26 },
      { kind: 'returned', minutes: 8 },
    ]);
  });
});

describe('photo viewer (stepIndex / photoStageLabel)', () => {
  it('steps and wraps around', () => {
    expect(stepIndex(0, 1, 3)).toBe(1);
    expect(stepIndex(2, 1, 3)).toBe(0);
    expect(stepIndex(0, -1, 3)).toBe(2);
    expect(stepIndex(0, 1, 1)).toBe(0);
    expect(stepIndex(0, 1, 0)).toBe(0);
  });
  it('stage label', () => {
    expect(photoStageLabel('DONE')).toBe('หลังซ่อม');
    expect(photoStageLabel('REPORT')).toBe('ตอนแจ้ง');
  });
});

describe('symptomText (B30 — a Job modify shows its detail)', () => {
  it('code name, then "อื่นๆ" text', () => {
    expect(symptomText({ impact: 'LINE_STOP', symptomCode: { name: 'รั่ว' }, symptomOther: null })).toBe('รั่ว');
    expect(symptomText({ impact: 'ABNORMAL', symptomCode: null, symptomOther: 'เสียงดัง' })).toBe('เสียงดัง');
    expect(symptomText({ impact: 'ABNORMAL', symptomCode: null, symptomOther: null })).toBe('');
  });
  it('Job modify → "Job modify: detail" (detail may be missing in some lists)', () => {
    expect(symptomText({ impact: 'MODIFY', symptomCode: null, symptomOther: null, detail: 'ติดตั้งพัดลม' })).toBe('Job modify: ติดตั้งพัดลม');
    expect(symptomText({ impact: 'MODIFY', symptomCode: null, symptomOther: null })).toBe('Job modify');
  });
});

describe('machineTile MODIFY (B30)', () => {
  it('has its own label, not ผิดปกติ', () => {
    expect(machineTile('MODIFY', false).label).toBe('Job modify');
    expect(machineTile('MODIFY', true).label).toBe('Job modify · รออะไหล่');
  });
});

describe('reportMissing (new request form — first missing field)', () => {
  const ok = { hasMachine: true, impact: 'ABNORMAL', stoppedAt: '2026-12-04T01:00:00Z', hasSymptom: true, detail: '' };
  it('repair: machine → impact → stop time → symptom', () => {
    expect(reportMissing(ok)).toBe('');
    expect(reportMissing({ ...ok, hasMachine: false })).toBe('กรุณาเลือกเครื่องจักร');
    expect(reportMissing({ ...ok, impact: null })).toBe('กรุณาเลือกผลกระทบ');
    expect(reportMissing({ ...ok, stoppedAt: null })).toContain('เวลาเครื่องหยุด');
    expect(reportMissing({ ...ok, hasSymptom: false })).toBe('กรุณาเลือกอาการ หรือพิมพ์ในช่องอื่นๆ');
  });
  it('Job modify (B30): no stop time / symptom, the detail is required', () => {
    const m = { hasMachine: true, impact: 'MODIFY', stoppedAt: null, hasSymptom: false, detail: ' ติดตั้งพัดลม ' };
    expect(reportMissing(m)).toBe('');
    expect(reportMissing({ ...m, detail: '   ' })).toBe('กรุณาระบุรายละเอียดงานที่ต้องการให้ทำ');
  });
});

describe('doneFieldsOf (done form → API fields; -1 = "อื่นๆ")', () => {
  const v = { actualComponentId: 9, causeCodeId: -1, causeOther: 'ฝุ่น', actionCodeId: 2, actionOther: 'ทิ้ง', prevention: 'ทำความสะอาด' };
  it('repair: code OR other text per group', () => {
    expect(doneFieldsOf(v, 'ABNORMAL')).toEqual({ actualComponentId: 9, causeCodeId: null, causeOther: 'ฝุ่น', actionCodeId: 2, actionOther: null, prevention: 'ทำความสะอาด' });
  });
  it('Job modify (B30): only component (optional) + "สิ่งที่ทำ" in actionOther', () => {
    expect(doneFieldsOf({ ...v, actualComponentId: null, actionOther: 'ติดตั้งพัดลม' }, 'MODIFY')).toEqual({ actualComponentId: null, causeCodeId: null, causeOther: null, actionCodeId: null, actionOther: 'ติดตั้งพัดลม', prevention: '' });
  });
});

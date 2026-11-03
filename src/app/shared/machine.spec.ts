import { groupByLine, machineQrUrl } from './machine';

describe('machineQrUrl (QR = URL to the request form, user decision B4a)', () => {
  it('origin + /r/ + code', () => {
    expect(machineQrUrl('http://10.121.1.50', 'M-PRESS-03')).toBe('http://10.121.1.50/r/M-PRESS-03');
  });

  it('tolerates a trailing slash / base path on the origin', () => {
    expect(machineQrUrl('http://ms.local/', 'M-1')).toBe('http://ms.local/r/M-1');
    expect(machineQrUrl('http://ms.local/maint/', 'M-1')).toBe('http://ms.local/maint/r/M-1');
  });

  it('encodes the code (codes are ASCII today, but never trust that inside a URL)', () => {
    expect(machineQrUrl('http://ms.local', 'A B')).toBe('http://ms.local/r/A%20B');
  });
});

describe('groupByLine (mockup list: "LINE A1 · PRESS" then its machines)', () => {
  const line = (id: number, code: string, name = code) => ({ id, code, name });
  const m = (code: string, l: ReturnType<typeof line>) => ({ code, line: l });

  it('groups by line, lines by code, machines by code', () => {
    const A1 = line(1, 'A1', 'Press');
    const B2 = line(2, 'B2', 'Welding');
    const groups = groupByLine([m('M-WELD-02', B2), m('M-PRESS-02', A1), m('M-WELD-01', B2), m('M-PRESS-01', A1)]);
    expect(groups.map((g) => g.line.code)).toEqual(['A1', 'B2']);
    expect(groups[0].machines.map((x) => x.code)).toEqual(['M-PRESS-01', 'M-PRESS-02']);
    expect(groups[1].machines.map((x) => x.code)).toEqual(['M-WELD-01', 'M-WELD-02']);
  });

  it('natural order for numbered codes (A2 before A10)', () => {
    const groups = groupByLine([m('M-10', line(10, 'A10')), m('M-2', line(2, 'A2'))]);
    expect(groups.map((g) => g.line.code)).toEqual(['A2', 'A10']);
  });

  it('empty in → empty out', () => {
    expect(groupByLine([])).toEqual([]);
  });
});

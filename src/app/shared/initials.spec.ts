import { initials } from './initials';

describe('initials', () => {
  it('takes the first letter of first and last word (Thai)', () => {
    expect(initials('สมศักดิ์ รักงาน')).toBe('สร');
  });

  it('skips Thai leading vowels (เ แ โ ใ ไ) to reach the consonant', () => {
    expect(initials('เอกชัย ใจดี')).toBe('อจ');
    expect(initials('ไพโรจน์ แก้วมณี')).toBe('พก');
  });

  it('uses first and LAST word when there are more than two', () => {
    expect(initials('สม ชาย ใจดี')).toBe('สจ');
  });

  it('single word → first two consonant-ish letters', () => {
    expect(initials('Administrator')).toBe('AD');
    expect(initials('เกียรติ')).toBe('กย');
  });

  it('uppercases Latin names', () => {
    expect(initials('john smith')).toBe('JS');
  });

  it('ignores extra whitespace', () => {
    expect(initials('  สมศักดิ์   รักงาน  ')).toBe('สร');
  });

  it('empty / null → "?"', () => {
    expect(initials('')).toBe('?');
    expect(initials('   ')).toBe('?');
    expect(initials(null)).toBe('?');
    expect(initials(undefined)).toBe('?');
  });
});

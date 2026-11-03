import { KeyStroke, appendKey, cardNoOf, isCardSwipe } from './card-swipe';

// Build a burst from typed text + the gaps (ms) measured between consecutive keys.
function burst(text: string, gaps: number[], end = 'Enter'): KeyStroke[] {
  const keys = [...text, end];
  let t = 1000;
  return keys.map((key, i) => {
    if (i > 0) t += gaps[i - 1];
    return { key, t };
  });
}

// Real reader (History "B2b prep" row 1): 10 digits, ~16 ms apart, then Enter.
const READER_GAPS = [14, 16, 16, 16, 16, 16, 16, 16, 16, 16];

describe('isCardSwipe', () => {
  it('accepts the real reader burst', () => {
    expect(isCardSwipe(burst('0157616269', READER_GAPS))).toBe(true);
  });

  it('accepts a slower reader up to 50 ms per key', () => {
    expect(isCardSwipe(burst('1192853835', Array(10).fill(50)))).toBe(true);
  });

  it('rejects the fastest human from the test (bursts of 14–32 ms but some gaps ≥ 61 ms)', () => {
    expect(isCardSwipe(burst('1234567890', [32, 22, 194, 61, 53, 235, 103, 14, 40, 30]))).toBe(false);
  });

  it('rejects when a single gap is too slow, even if the average is fast', () => {
    expect(isCardSwipe(burst('0157616269', [16, 16, 16, 16, 51, 16, 16, 16, 16, 16]))).toBe(false);
  });

  it('rejects wrong length or non-digits', () => {
    expect(isCardSwipe(burst('015761626', READER_GAPS.slice(1)))).toBe(false);
    expect(isCardSwipe(burst('01576162690', [...READER_GAPS, 16]))).toBe(false);
    expect(isCardSwipe(burst('01576a6269', READER_GAPS))).toBe(false);
  });

  it('requires the reader’s trailing Enter', () => {
    expect(isCardSwipe(burst('0157616269', READER_GAPS, 'Tab'))).toBe(false);
    expect(isCardSwipe(burst('0157616269', READER_GAPS).slice(0, -1))).toBe(false);
  });

  it('rejects an empty buffer', () => {
    expect(isCardSwipe([])).toBe(false);
  });
});

describe('appendKey (burst segmentation)', () => {
  it('starts a new burst after a pause longer than 50 ms', () => {
    let buf: KeyStroke[] = [];
    buf = appendKey(buf, { key: '9', t: 0 }); // stray key typed by hand earlier
    buf = appendKey(buf, { key: '0', t: 2000 });
    buf = appendKey(buf, { key: '1', t: 2016 });
    expect(buf.map((k) => k.key).join('')).toBe('01');
  });

  it('does not mutate the previous buffer', () => {
    const prev: KeyStroke[] = [{ key: '0', t: 0 }];
    appendKey(prev, { key: '1', t: 16 });
    expect(prev).toHaveLength(1);
  });

  it('caps the buffer so holding a key down can’t grow it forever', () => {
    let buf: KeyStroke[] = [];
    for (let i = 0; i < 100; i++) buf = appendKey(buf, { key: '1', t: i * 10 });
    expect(buf.length).toBeLessThanOrEqual(12);
  });
});

describe('cardNoOf', () => {
  it('returns the digits without the Enter', () => {
    expect(cardNoOf(burst('0157616269', READER_GAPS))).toBe('0157616269');
  });
});

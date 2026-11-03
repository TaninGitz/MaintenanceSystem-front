// Tell an RFID keyboard-wedge reader apart from a person typing (spec §4.2, B2b).
// Thresholds come from the real line reader (History "B2b prep"): 10 digits ~16 ms apart
// then Enter; the fastest human mixed 14–32 ms bursts with ≥ 61 ms gaps. So EVERY gap
// must be fast — an average would let a fast typist through.

export interface KeyStroke {
  key: string; // KeyboardEvent.key
  t: number; // ms timestamp
}

const CARD_DIGITS = 10;
const MAX_GAP_MS = 50;
const MAX_BUFFER = CARD_DIGITS + 2;

/** Add a key to the current burst; a pause longer than MAX_GAP_MS starts a new one. */
export function appendKey(buffer: KeyStroke[], stroke: KeyStroke): KeyStroke[] {
  const last = buffer[buffer.length - 1];
  const next = last && stroke.t - last.t <= MAX_GAP_MS ? [...buffer, stroke] : [stroke];
  return next.slice(-MAX_BUFFER);
}

/** A burst ending in Enter, with exactly 10 digits before it, every gap ≤ 50 ms. */
export function isCardSwipe(burst: KeyStroke[]): boolean {
  if (burst.length !== CARD_DIGITS + 1) return false;
  if (burst[burst.length - 1].key !== 'Enter') return false;
  if (!/^[0-9]{10}$/.test(cardNoOf(burst))) return false;
  return burst.every((k, i) => i === 0 || k.t - burst[i - 1].t <= MAX_GAP_MS);
}

export function cardNoOf(burst: KeyStroke[]): string {
  return burst
    .filter((k) => k.key !== 'Enter')
    .map((k) => k.key)
    .join('');
}

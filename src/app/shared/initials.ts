// Avatar initials like the mockup's "สศ" chip. Thai names need care: a word can start with a
// leading vowel (เ แ โ ใ ไ) and contain above/below vowels + tone marks, none of which make a
// readable initial — so we only ever pick "base" letters (consonants / Latin letters).
// Spec: shared/initials.spec.ts

// Leading vowels U+0E40–0E44, following vowels ะ า ำ, and combining marks (ั ิ-ฺ ็-๎).
const NON_BASE = /[เ-ไะาำัิ-ฺ็-๎]/;

function baseLetters(word: string): string[] {
  return [...word].filter((ch) => !NON_BASE.test(ch));
}

export function initials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';

  const first = baseLetters(words[0]);
  const picked =
    words.length === 1 ? first.slice(0, 2) : [first[0], baseLetters(words[words.length - 1])[0]];

  const result = picked.filter(Boolean).join('').toUpperCase();
  return result || '?';
}

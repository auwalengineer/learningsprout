/**
 * Exact IPA for the pure phonics sounds, so the neural voice says /s/ as a hiss instead of
 * reading "sss" or "suh" as a word. Tune by ear with `npm run voice:audition`.
 */

/*
 * A pure consonant said alone is a burst of a few hundredths of a second, too short for a child
 * to hear, and Azure ignores the IPA length mark. So, as phonics teachers do:
 * - clipped sounds (b, k, t, ...) get a very light "uh" (schwa): "bə";
 * - held sounds (s, m, f, ...) repeat the phoneme, which Azure runs together into one long sound;
 * - vowels are slowed down (see SLOW_SOUNDS).
 * A line that is only a held sound or a vowel is also stretched after rendering (ssml.ts).
 */

/** Sound cues that never occur as ordinary English words: replaced wherever they appear. */
export const INLINE_SOUND_IPA: Record<string, string> = {
  // vowels
  ah: 'æ',
  eh: 'ɛ',
  ih: 'ɪ',
  aw: 'ɑ',
  uh: 'ʌ',
  eee: 'iː',
  ooo: 'uː',
  // clipped
  buh: 'bə',
  kuh: 'kə',
  duh: 'də',
  guh: 'ɡə',
  huh: 'hə',
  juh: 'dʒə',
  puh: 'pə',
  kwuh: 'kwə',
  tuh: 'tə',
  wuh: 'wə',
  yuh: 'jə',
  chuh: 'tʃə',
  ch: 'tʃə',
  ks: 'kssss',
  ul: 'əl',
  // held
  fuh: 'ffff',
  fff: 'ffff',
  luh: 'llll',
  lll: 'llll',
  muh: 'mmmm',
  mmm: 'mmmm',
  nuh: 'nnnn',
  nnn: 'nnnn',
  ruh: 'ɹɹɹɹ',
  rrr: 'ɹɹɹɹ',
  suh: 'ssss',
  sss: 'ssss',
  vuh: 'vvvv',
  vvv: 'vvvv',
  zuh: 'zzzz',
  zzz: 'zzzz',
  shhh: 'ʃʃʃʃ',
  sh: 'ʃʃʃʃ',
  thh: 'θθθθ',
  th: 'θθθθ',
};

/** Vowel sounds, said at half speed so they are long enough to hear and copy. */
export const SLOW_SOUNDS = new Set(['ah', 'eh', 'ih', 'aw', 'uh', 'eee', 'ooo']);

/** Held sounds: a line that is only one of these (or a vowel) is stretched after rendering. */
export const HELD_SOUNDS = new Set([
  'fuh', 'fff', 'luh', 'lll', 'muh', 'mmm', 'nuh', 'nnn', 'ruh', 'rrr',
  'suh', 'sss', 'vuh', 'vvv', 'zuh', 'zzz', 'shhh', 'sh', 'thh', 'th',
]);

/**
 * Sounds that are also spellings of real words or letter pairs ("at", "in", "st"): replaced only
 * when they are the whole line, or a blend step written as "at...".
 */
export const STANDALONE_SOUND_IPA: Record<string, string> = {
  at: 'æt',
  un: 'ʌn',
  og: 'ɑɡ',
  ig: 'ɪɡ',
  ip: 'ɪp',
  ar: 'ɑɹ',
  st: 'st',
  fr: 'fɹ',
  tr: 'tɹ',
  dr: 'dɹ',
  cl: 'kl',
  sm: 'sm',
  pl: 'pl',
  gr: 'ɡɹ',
  ow: 'aʊ',
  ay: 'eɪ',
};

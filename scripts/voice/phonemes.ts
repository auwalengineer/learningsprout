/**
 * Exact IPA for the pure phonics sounds, so the neural voice says /s/ as a hiss instead of
 * reading "sss" or "suh" as a word. Tune by ear with `npm run voice:audition`.
 */

/** Sound cues that never occur as ordinary English words: replaced wherever they appear. */
export const INLINE_SOUND_IPA: Record<string, string> = {
  ah: 'æ',
  buh: 'b',
  kuh: 'k',
  duh: 'd',
  eh: 'ɛ',
  fuh: 'f',
  fff: 'fː',
  guh: 'ɡ',
  huh: 'h',
  ih: 'ɪ',
  juh: 'dʒ',
  luh: 'l',
  lll: 'lː',
  muh: 'm',
  mmm: 'mː',
  nuh: 'n',
  nnn: 'nː',
  aw: 'ɑ',
  puh: 'p',
  kwuh: 'kw',
  ruh: 'ɹ',
  rrr: 'ɹː',
  suh: 's',
  sss: 'sː',
  tuh: 't',
  uh: 'ʌ',
  vuh: 'v',
  vvv: 'vː',
  wuh: 'w',
  ks: 'ks',
  yuh: 'j',
  zuh: 'z',
  zzz: 'zː',
  shhh: 'ʃː',
  chuh: 'tʃ',
  thh: 'θ',
  sh: 'ʃ',
  ch: 'tʃ',
  th: 'θ',
  eee: 'iː',
  ooo: 'uː',
  ul: 'əl',
};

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

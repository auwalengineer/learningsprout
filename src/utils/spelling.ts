/**
 * Voice spelling: judging a word spelled out loud with letter names, scored by the assess
 * function in spell mode (each letter is its own word, with Azure's miscue errorType).
 */
import type { SpeechCheckLevel } from '../types';
import { SOUND_FLOOR, type AssessResponse } from './pronunciation';

/** A letter counts as said right at or above this score. Lenient on purpose. */
export const LETTER_THRESHOLD: Record<SpeechCheckLevel, number> = { gentle: 50, normal: 65 };

/** Pauses between letters are fine; the limit grows with the word, up to 8 s (well under 320 KB). */
export function spellRecordingLimits(word: string): { silenceMs: number; maxMs: number } {
  return { silenceMs: 1500, maxMs: Math.min(2000 + 1200 * word.length, 8000) };
}

export type SpellStatus = 'ok' | 'wrong' | 'missing';
export interface SpellLetter {
  letter: string;
  status: SpellStatus;
  accuracy: number;
}
export type SpellJudgement =
  | { kind: 'silent' }
  | { kind: 'pass'; letters: SpellLetter[] }
  | { kind: 'miss'; letters: SpellLetter[]; weakIndex: number; weakLetter: string; accuracy: number };

export function judgeSpelling(res: AssessResponse, word: string, level: SpeechCheckLevel): SpellJudgement {
  if (!res.recognized.trim() || res.words.length === 0) return { kind: 'silent' };
  const expected = word.toUpperCase().split('');
  const letters: SpellLetter[] = [];
  let insertionAt: number | null = null;

  for (const w of res.words) {
    if (w.errorType === 'Insertion') {
      // An extra letter lights the slot it followed (the first slot if it came first).
      insertionAt ??= Math.max(0, letters.length - 1);
      continue;
    }
    const letter = expected[letters.length];
    if (letter === undefined) break;
    if (w.errorType === 'Omission') letters.push({ letter, status: 'missing', accuracy: 0 });
    else {
      // As in the word check, a good average can hide a sound at 0 ("M" said for S: 72, /s/ 0).
      const everySoundHeard = w.phonemes.every((p) => p.accuracy >= SOUND_FLOOR[level]);
      const right = w.word.toUpperCase() === letter && w.accuracy >= LETTER_THRESHOLD[level] && everySoundHeard;
      letters.push({ letter, status: right ? 'ok' : 'wrong', accuracy: w.accuracy });
    }
  }
  while (letters.length < expected.length) {
    letters.push({ letter: expected[letters.length], status: 'missing', accuracy: 0 });
  }

  const firstWrong = letters.findIndex((l) => l.status !== 'ok');
  if (firstWrong === -1 && insertionAt === null) {
    // Told the answer, Azure hears it ("c a t" for C-O-T); the unguided listen can overrule a pass.
    const heard = lettersHeard(res.heard);
    const slip = heard ? firstSlip(heard, expected) : null;
    if (!slip) return { kind: 'pass', letters };
    if (slip.missing) letters[slip.index] = { ...letters[slip.index], status: 'missing' };
    else if (!slip.extra) letters[slip.index] = { ...letters[slip.index], status: 'wrong' };
    return missAt(letters, slip.index);
  }
  return missAt(letters, firstWrong === -1 ? insertionAt! : firstWrong);
}

function missAt(letters: SpellLetter[], weakIndex: number): SpellJudgement {
  return {
    kind: 'miss',
    letters,
    weakIndex,
    weakLetter: letters[weakIndex].letter,
    accuracy: Math.min(...letters.map((l) => l.accuracy)),
  };
}

/** How Azure may write a spoken letter name. */
const LETTER_NAMES: Record<string, string> = {
  ay: 'A', eh: 'A', be: 'B', bee: 'B', see: 'C', sea: 'C', si: 'C', dee: 'D', ef: 'F', eff: 'F',
  gee: 'G', aitch: 'H', eye: 'I', aye: 'I', jay: 'J', kay: 'K', el: 'L', ell: 'L', em: 'M', en: 'N',
  oh: 'O', owe: 'O', pee: 'P', pea: 'P', queue: 'Q', cue: 'Q', are: 'R', ar: 'R', es: 'S', ess: 'S',
  tee: 'T', tea: 'T', you: 'U', yu: 'U', vee: 'V', ex: 'X', why: 'Y', zee: 'Z', zed: 'Z',
};

/**
 * The letters in what the unguided listen wrote down ("c o t", "see oh tee"), or null when it is
 * not all letters (a whole word like "cat"): then it cannot tell us anything.
 */
export function lettersHeard(heard: string | undefined): string[] | null {
  const tokens = (heard ?? '').toLowerCase().replace(/double u/g, 'w').split(/[^a-z]+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const letters: string[] = [];
  for (const t of tokens) {
    const letter = t.length === 1 ? t.toUpperCase() : LETTER_NAMES[t];
    if (!letter) return null;
    letters.push(letter);
  }
  return letters;
}

/** The first place the heard letters part from the word, or null when they match. */
function firstSlip(heard: string[], expected: string[]): { index: number; missing?: true; extra?: true } | null {
  if (heard.join('') === expected.join('')) return null;
  let i = 0;
  while (i < heard.length && i < expected.length && heard[i] === expected[i]) i++;
  const rest = (a: string[], from: number) => a.slice(from).join('');
  if (i >= expected.length) return { index: expected.length - 1, extra: true }; // extra at the end
  if (i >= heard.length || rest(heard, i) === rest(expected, i + 1)) return { index: i, missing: true };
  if (rest(heard, i + 1) === rest(expected, i)) return { index: Math.max(0, i - 1), extra: true };
  return { index: i };
}

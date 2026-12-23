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
  if (firstWrong === -1 && insertionAt === null) return { kind: 'pass', letters };
  const weakIndex = firstWrong === -1 ? insertionAt! : firstWrong;
  return {
    kind: 'miss',
    letters,
    weakIndex,
    weakLetter: letters[weakIndex].letter,
    accuracy: Math.min(...letters.map((l) => l.accuracy)),
  };
}

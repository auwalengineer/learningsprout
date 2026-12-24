/**
 * The pronunciation check: sending a recording to the assess function (server/), and judging the
 * scores it returns against the word the child was asked to say.
 */

import type { JoinStrokePair, PhonicsLetter, SpeechCheckLevel, WordItem } from '../types';

export type { SpeechCheckLevel };

/** What the assess function returns (server/src/assess.ts). Redeclared, not imported. */
export interface AssessResponse {
  recognized: string;
  accuracy: number;
  /** Spell mode: what an unguided second listen heard (e.g. "c o t"); absent if it failed. */
  heard?: string;
  /** Why the second listen gave nothing; for diagnosis only. */
  heardError?: string;
  words: {
    word: string;
    accuracy: number;
    /** Spell mode only: None, Omission, Insertion or Mispronunciation. */
    errorType?: string;
    phonemes: { ipa: string; accuracy: number }[];
  }[];
}

const DEFAULT_URL: string = import.meta.env?.VITE_ASSESS_URL ?? '';

export function isAssessConfigured(): boolean {
  return DEFAULT_URL.length > 0;
}

/**
 * Scores a WAV against `text`. Anything other than a good answer (no server configured, offline,
 * quota used up, server error, no answer within `timeoutMs`) is 'unavailable', so the caller can
 * fall back without telling the child anything went wrong.
 */
export async function assessPronunciation(
  wav: ArrayBuffer,
  text: string,
  opts: { url?: string; timeoutMs?: number; mode?: 'spell' } = {}
): Promise<AssessResponse | 'unavailable'> {
  const url = opts.url ?? DEFAULT_URL;
  if (!url) return 'unavailable';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${url}?text=${encodeURIComponent(text)}${opts.mode ? `&mode=${opts.mode}` : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: wav,
      signal: controller.signal,
    });
    if (!res.ok) return 'unavailable';
    return (await res.json()) as AssessResponse;
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Judging ---------- */


export const PASS_THRESHOLD: Record<SpeechCheckLevel, number> = { gentle: 60, normal: 75 };
/**
 * Every sound of a word must also reach this. Azure averages over the word, so "bat" said for
 * "cat" scores 81 overall with the /k/ at 0; the floor turns that into a miss on the c.
 */
export const SOUND_FLOOR: Record<SpeechCheckLevel, number> = { gentle: 30, normal: 45 };

export interface SpeechTarget {
  word: string;
  /** The spellings of the sounds being checked: all of the word's, or just its first or last. */
  graphemes: string[];
  check: 'all' | 'first' | 'last';
  source: 'letter' | 'word' | 'join' | 'quiz';
}

export function targetForWord(w: WordItem, source: 'word' | 'quiz'): SpeechTarget {
  return { word: w.word, graphemes: [...w.phonemes], check: 'all', source };
}

/** A letter is checked through its example word: the first sound, or the last for X (Box). */
export function targetForLetter(l: PhonicsLetter): SpeechTarget {
  const last = !l.exampleWord.toLowerCase().startsWith(l.lowercase);
  return { word: l.exampleWord, graphemes: [l.lowercase], check: last ? 'last' : 'first', source: 'letter' };
}

export function targetForJoin(p: JoinStrokePair): SpeechTarget {
  return { word: p.sampleWord, graphemes: [...p.sampleGraphemes], check: 'all', source: 'join' };
}

/**
 * The en-US IPA Azure returns for each spelling (checked against real answers for every
 * curriculum word), used for how many phonemes a spelling covers. Single letters not listed are
 * one phoneme.
 */
export const GRAPHEME_IPA: Record<string, string[]> = {
  c: ['k'], x: ['k', 's'], q: ['k', 'w'], j: ['dʒ'], y: ['j'],
  sh: ['ʃ'], ch: ['tʃ'], th: ['θ'], mb: ['m'], pp: ['p'], se: ['s'], pe: ['p'],
  st: ['s', 't'], fr: ['f', 'ɹ'], tr: ['t', 'ɹ'], dr: ['d', 'ɹ'], cl: ['k', 'l'],
  sm: ['s', 'm'], pl: ['p', 'l'], gr: ['g', 'ɹ'],
  ee: ['i'], oo: ['u'], ou: ['aʊ'], ai: ['eɪ'], le: ['ə', 'l'],
};

/**
 * Words where a spelling stands for a different number of sounds than usual. An empty entry
 * shares the sound before it.
 */
const WORD_IPA: Record<string, string[][]> = {
  MUSIC: [['m'], ['ju'], ['z'], ['ɪ'], ['k']], // u says "you": one sound to Azure
  SMILE: [['s', 'm'], ['aɪ'], ['l']], // le after a long vowel is one sound
  STAR: [['s', 't'], ['ɑɹ'], []], // Azure scores "ar" as one sound
};

/** How many phonemes the target's i-th grapheme covers. */
export function phonemeCount(target: SpeechTarget, i: number): number {
  const override = target.check === 'all' ? WORD_IPA[target.word.toUpperCase()] : undefined;
  if (override) return override[i] ? override[i].length : 1;
  return GRAPHEME_IPA[target.graphemes[i]]?.length ?? 1;
}

/**
 * One score per checked grapheme: the lowest score among the phonemes it covers, taken in order
 * (from the end for a 'last' check). Extra phonemes are ignored; missing ones score 0.
 */
export function alignGraphemes(
  target: SpeechTarget,
  phonemes: { ipa: string; accuracy: number }[]
): number[] {
  const seq = target.check === 'last' ? [...phonemes].reverse() : phonemes;
  let at = 0;
  let previous = 0;
  return target.graphemes.map((_, i) => {
    const n = phonemeCount(target, i);
    if (n === 0) return previous; // shares the sound before it (the r of "ar")
    const covered = seq.slice(at, at + n);
    at += n;
    previous = covered.length < n ? 0 : Math.min(...covered.map((p) => p.accuracy));
    return previous;
  });
}

export type Judgement =
  | { kind: 'silent' }
  | { kind: 'pass'; accuracy: number }
  | { kind: 'miss'; accuracy: number; weakIndex: number; weakGrapheme: string };

/**
 * Pass or miss, and on a miss the weakest sound. A word is judged on its overall accuracy, with
 * no sound below SOUND_FLOOR; a
 * letter (first or last sound of its example word) on that sound alone, since the sound is what
 * the child is practising.
 */
export function judgeAttempt(res: AssessResponse, target: SpeechTarget, level: SpeechCheckLevel): Judgement {
  const phonemes = res.words.flatMap((w) => w.phonemes);
  if (!res.recognized.trim() || phonemes.length === 0) return { kind: 'silent' };
  const scores = alignGraphemes(target, phonemes);
  const accuracy = target.check === 'all' ? res.accuracy : scores[0];
  const everySoundHeard = Math.min(...scores) >= SOUND_FLOOR[level];
  if (accuracy >= PASS_THRESHOLD[level] && everySoundHeard) return { kind: 'pass', accuracy };
  const weakIndex = scores.indexOf(Math.min(...scores));
  return { kind: 'miss', accuracy, weakIndex, weakGrapheme: target.graphemes[weakIndex] };
}

import { describe, expect, it } from 'vitest';
import type { AssessResponse } from './pronunciation';
import { judgeSpelling, lettersHeard, spellRecordingLimits } from './spelling';

type W = [word: string, accuracy: number, errorType?: string];
const res = (words: W[], recognized = 'c a t'): AssessResponse => ({
  recognized,
  accuracy: 80,
  words: words.map(([word, accuracy, errorType = 'None']) => ({ word, accuracy, errorType, phonemes: [] })),
});
const statuses = (j: ReturnType<typeof judgeSpelling>) => ('letters' in j ? j.letters.map((l) => l.status) : []);

describe('spellRecordingLimits', () => {
  it('allows 1.5 s pauses and about 1.2 s per letter, up to 8 s', () => {
    expect(spellRecordingLimits('CAT')).toEqual({ silenceMs: 1500, maxMs: 5600 });
    expect(spellRecordingLimits('APPLE')).toEqual({ silenceMs: 1500, maxMs: 8000 });
  });
});

describe('judgeSpelling', () => {
  it('passes when every letter is clear', () => {
    const j = judgeSpelling(res([['c', 90], ['a', 90], ['t', 90]]), 'CAT', 'gentle');
    expect(j.kind).toBe('pass');
    expect(statuses(j)).toEqual(['ok', 'ok', 'ok']);
    expect('letters' in j && j.letters.map((l) => l.letter)).toEqual(['C', 'A', 'T']);
  });

  it('points at a weak letter, more strictly on Normal', () => {
    expect(judgeSpelling(res([['c', 90], ['a', 40], ['t', 90]]), 'CAT', 'gentle')).toMatchObject({
      kind: 'miss', weakIndex: 1, weakLetter: 'A', accuracy: 40,
    });
    const shaky = res([['c', 90], ['a', 55], ['t', 90]]);
    expect(judgeSpelling(shaky, 'CAT', 'gentle').kind).toBe('pass');
    expect(judgeSpelling(shaky, 'CAT', 'normal')).toMatchObject({ kind: 'miss', weakIndex: 1 });
  });

  it('marks a skipped letter as missing', () => {
    const j = judgeSpelling(res([['c', 90], ['a', 0, 'Omission'], ['t', 90]]), 'CAT', 'gentle');
    expect(j).toMatchObject({ kind: 'miss', weakIndex: 1, accuracy: 0 });
    expect('letters' in j && j.letters[1]).toEqual({ letter: 'A', status: 'missing', accuracy: 0 });
  });

  it('misses on an extra letter, lighting the slot it followed', () => {
    const atEnd = judgeSpelling(res([['c', 90], ['a', 90], ['t', 90], ['s', 80, 'Insertion']]), 'CAT', 'gentle');
    expect(atEnd).toMatchObject({ kind: 'miss', weakIndex: 2 });
    expect(statuses(atEnd)).toEqual(['ok', 'ok', 'ok']);
    const between = judgeSpelling(res([['c', 90], ['e', 80, 'Insertion'], ['a', 90], ['t', 90]]), 'CAT', 'gentle');
    expect(between).toMatchObject({ kind: 'miss', weakIndex: 0 });
  });

  it('is silent when nothing was heard', () => {
    expect(judgeSpelling({ recognized: '', accuracy: 0, words: [] }, 'CAT', 'gentle')).toEqual({ kind: 'silent' });
  });

  it('misses when the child says the word instead of spelling it', () => {
    const j = judgeSpelling(res([['cat', 95]], 'cat'), 'CAT', 'gentle');
    expect(j.kind).toBe('miss');
    expect(statuses(j)).toEqual(['wrong', 'missing', 'missing']);
  });

  it('gives the lowest letter score on a miss', () => {
    expect(judgeSpelling(res([['c', 45], ['a', 30], ['t', 90]]), 'CAT', 'gentle')).toMatchObject({ accuracy: 30, weakIndex: 0 });
  });
});

describe('every sound of a letter name must be heard', () => {
  // Real Azure answers (spell mode, Jenny): "M" said for S scored the letter 72 with its /s/ at 0.
  const one = (accuracy: number, phonemes: Array<[string, number]>): AssessResponse => ({
    recognized: 's',
    accuracy,
    words: [{ word: 's', accuracy, phonemes: phonemes.map(([ipa, a]) => ({ ipa, accuracy: a })) }],
  });

  it('misses a letter whose score hides a sound at 0 (M said for S)', () => {
    const j = judgeSpelling(one(72, [['ɛ', 78], ['s', 0]]), 'S', 'gentle');
    expect(j).toMatchObject({ kind: 'miss', weakLetter: 'S' });
  });

  it('passes a right letter (S said for S)', () => {
    expect(judgeSpelling(one(98, [['ɛ', 100], ['s', 96]]), 'S', 'normal').kind).toBe('pass');
  });

  it('uses the sound floor of the level', () => {
    expect(judgeSpelling(one(80, [['ɛ', 90], ['s', 40]]), 'S', 'gentle').kind).toBe('pass');
    expect(judgeSpelling(one(80, [['ɛ', 90], ['s', 40]]), 'S', 'normal').kind).toBe('miss');
  });
});

describe('lettersHeard: what the unguided listen wrote down, as letters', () => {
  it('reads single letters and spoken letter names', () => {
    expect(lettersHeard('c o t')).toEqual(['C', 'O', 'T']);
    expect(lettersHeard('C. A. T.')).toEqual(['C', 'A', 'T']);
    expect(lettersHeard('see oh tee')).toEqual(['C', 'O', 'T']);
    expect(lettersHeard('you pea')).toEqual(['U', 'P']);
    expect(lettersHeard('ess')).toEqual(['S']);
    expect(lettersHeard('double u')).toEqual(['W']);
  });

  it('a whole word or anything else: cannot tell, null', () => {
    expect(lettersHeard('cat')).toBeNull();
    expect(lettersHeard('yes')).toBeNull();
    expect(lettersHeard('')).toBeNull();
    expect(lettersHeard(undefined)).toBeNull();
  });
});

describe('the unguided listen overrides a pass', () => {
  const pass = (heard?: string): AssessResponse => ({
    ...res([['c', 97], ['a', 91], ['t', 97]]),
    heard,
  });

  it('a wrong letter (C-O-T for CAT): miss on A', () => {
    expect(judgeSpelling(pass('c o t'), 'CAT', 'gentle')).toMatchObject({ kind: 'miss', weakIndex: 1, weakLetter: 'A' });
  });

  it('an extra letter at the end (C-A-T-S): miss, last slot lit', () => {
    expect(judgeSpelling(pass('c a t s'), 'CAT', 'gentle')).toMatchObject({ kind: 'miss', weakIndex: 2 });
  });

  it('a skipped letter (C-T): miss on A, marked missing', () => {
    const j = judgeSpelling(pass('c t'), 'CAT', 'gentle');
    expect(j).toMatchObject({ kind: 'miss', weakIndex: 1 });
    expect(statuses(j)).toEqual(['ok', 'missing', 'ok']);
  });

  it('an extra letter in the middle (C-A-A-T): miss', () => {
    expect(judgeSpelling(pass('c a a t'), 'CAT', 'gentle').kind).toBe('miss');
  });

  it('the same letters, a whole word, or nothing heard: the pass stands', () => {
    expect(judgeSpelling(pass('see a tee'), 'CAT', 'gentle').kind).toBe('pass');
    expect(judgeSpelling(pass('cat'), 'CAT', 'gentle').kind).toBe('pass');
    expect(judgeSpelling(pass(undefined), 'CAT', 'gentle').kind).toBe('pass');
  });

  it('a miss stays the guided miss (its letter detail is better)', () => {
    const r = { ...res([['c', 97], ['a', 20], ['t', 97]]), heard: 'c a t' };
    expect(judgeSpelling(r, 'CAT', 'gentle')).toMatchObject({ kind: 'miss', weakIndex: 1 });
  });
});

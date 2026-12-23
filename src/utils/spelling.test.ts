import { describe, expect, it } from 'vitest';
import type { AssessResponse } from './pronunciation';
import { judgeSpelling, spellRecordingLimits } from './spelling';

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

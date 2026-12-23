import { afterEach, describe, expect, it, vi } from 'vitest';
import { assessPronunciation, type AssessResponse } from './pronunciation';

const URL = 'https://assess.test/api/assess';
const wav = new ArrayBuffer(8);
const good: AssessResponse = {
  recognized: 'cat',
  accuracy: 71,
  words: [{ word: 'cat', accuracy: 71, phonemes: [{ ipa: 'k', accuracy: 35 }] }],
};

describe('assessPronunciation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('posts the WAV with the target word and returns the scores', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(good), { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(assessPronunciation(wav, 'Cat', { url: URL })).resolves.toEqual(good);
    const [calledUrl, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(calledUrl).toBe(`${URL}?text=Cat`);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('audio/wav');
    expect(init.body).toBe(wav);
  });

  it.each([429, 500, 502])('is unavailable when the server answers %i', async (status) => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status }))));
    await expect(assessPronunciation(wav, 'Cat', { url: URL })).resolves.toBe('unavailable');
  });

  it('is unavailable when offline', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(assessPronunciation(wav, 'Cat', { url: URL })).resolves.toBe('unavailable');
  });

  it('is unavailable after 8 seconds without an answer', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init: RequestInit) =>
        new Promise((_r, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
      )
    );
    const pending = assessPronunciation(wav, 'Cat', { url: URL, timeoutMs: 8000 });
    await vi.advanceTimersByTimeAsync(8000);
    await expect(pending).resolves.toBe('unavailable');
  });

  it('asks for spell mode when spelling', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify(good), { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    await assessPronunciation(wav, 'CAT', { url: URL, mode: 'spell' });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(`${URL}?text=CAT&mode=spell`);
  });

  it('is unavailable when no server is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(assessPronunciation(wav, 'Cat', { url: '' })).resolves.toBe('unavailable');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

import { ALPHABET_DATA, JOIN_STROKE_PAIRS, WORD_CURRICULUM } from '../data/curriculum';
import {
  alignGraphemes,
  judgeAttempt,
  phonemeCount,
  targetForJoin,
  targetForLetter,
  targetForWord,
  type SpeechTarget,
} from './pronunciation';

const ph = (...pairs: [string, number][]) => pairs.map(([ipa, accuracy]) => ({ ipa, accuracy }));
const res = (accuracy: number, phonemes: { ipa: string; accuracy: number }[], recognized = 'x'): AssessResponse => ({
  recognized,
  accuracy,
  words: [{ word: recognized, accuracy, phonemes }],
});
const word = (w: string) => WORD_CURRICULUM.find((x) => x.word === w)!;
const letter = (l: string) => ALPHABET_DATA.find((x) => x.letter === l)!;

describe('speech targets', () => {
  it('checks every sound of a word', () => {
    expect(targetForWord(word('CAT'), 'word')).toEqual({
      word: 'CAT', graphemes: ['c', 'a', 't'], check: 'all', source: 'word',
    });
  });

  it('checks the first sound of a letter example word, and the last for X', () => {
    expect(targetForLetter(letter('C'))).toEqual({ word: 'Cat', graphemes: ['c'], check: 'first', source: 'letter' });
    expect(targetForLetter(letter('X'))).toEqual({ word: 'Box', graphemes: ['x'], check: 'last', source: 'letter' });
  });

  it('checks every sound of a Join sample word', () => {
    expect(targetForJoin(JOIN_STROKE_PAIRS.find((p) => p.sampleWord === 'chat')!).graphemes).toEqual(['ch', 'a', 't']);
  });

  it('knows how many sounds every curriculum word has', () => {
    // Phoneme counts Azure returned for Jenny saying each word (Task 8 round trip).
    const expected: Record<string, number> = { STAR: 3, TREE: 3, FOX: 4, APPLE: 4, SMILE: 4, MUSIC: 5, HOUSE: 3, PLANT: 5, GRAPE: 4 };
    for (const [w, n] of Object.entries(expected)) {
      const t = targetForWord(word(w), 'word');
      expect(t.graphemes.reduce((sum, g, i) => sum + phonemeCount(t, i), 0), w).toBe(n);
    }
  });
});

describe('alignGraphemes', () => {
  const cat = targetForWord(word('CAT'), 'word');

  it('scores each sound of cat', () => {
    expect(alignGraphemes(cat, ph(['k', 35], ['æ', 90], ['t', 88]))).toEqual([35, 90, 88]);
  });

  it('takes the weakest phoneme of a two-sound spelling', () => {
    expect(alignGraphemes(targetForWord(word('TREE'), 'word'), ph(['t', 80], ['ɹ', 40], ['i', 90]))).toEqual([40, 90]);
  });

  it('still gives a score per letter when Azure hears one sound too many or too few', () => {
    for (const phonemes of [ph(['k', 50], ['æ', 90], ['t', 88], ['s', 20]), ph(['k', 50], ['æ', 90])]) {
      const scores = alignGraphemes(cat, phonemes);
      expect(scores).toHaveLength(3);
      expect(scores.every((s) => typeof s === 'number' && !Number.isNaN(s))).toBe(true);
    }
  });

  it('scores the first or last sound of a letter example word', () => {
    expect(alignGraphemes(targetForLetter(letter('Q')), ph(['k', 70], ['w', 30], ['i', 90], ['n', 90]))).toEqual([30]);
    expect(alignGraphemes(targetForLetter(letter('X')), ph(['b', 90], ['ɑ', 90], ['k', 80], ['s', 40]))).toEqual([40]);
  });
});

describe('judgeAttempt', () => {
  const cat = targetForWord(word('CAT'), 'word');
  const catPh = ph(['k', 35], ['æ', 90], ['t', 88]);

  it('is silent when nothing was recognized', () => {
    expect(judgeAttempt(res(0, [], ''), cat, 'gentle')).toEqual({ kind: 'silent' });
  });

  it('passes at 60 on Gentle and needs 75 on Normal', () => {
    expect(judgeAttempt(res(65, catPh), cat, 'gentle')).toEqual({ kind: 'pass', accuracy: 65 });
    expect(judgeAttempt(res(65, catPh), cat, 'normal').kind).toBe('miss');
  });

  it('points at the weakest sound on a miss', () => {
    expect(judgeAttempt(res(50, catPh), cat, 'gentle')).toEqual({
      kind: 'miss', accuracy: 50, weakIndex: 0, weakGrapheme: 'c',
    });
  });

  it('judges a letter by its own sound, not the rest of the word', () => {
    const a: SpeechTarget = targetForLetter(letter('A'));
    // Apple: a strong /æ/, a weak ending. The letter's sound is what is being practised.
    const apple = ph(['æ', 85], ['p', 90], ['ə', 20], ['l', 20]);
    expect(judgeAttempt(res(55, apple), a, 'gentle')).toEqual({ kind: 'pass', accuracy: 85 });
    const weakA = ph(['æ', 30], ['p', 90], ['ə', 90], ['l', 90]);
    expect(judgeAttempt(res(80, weakA), a, 'gentle')).toEqual({
      kind: 'miss', accuracy: 30, weakIndex: 0, weakGrapheme: 'a',
    });
  });
});

describe('real Azure answers', () => {
  const cat = targetForWord(word('CAT'), 'word');

  it('lets the a and r of STAR share Azure\'s single "ar" sound', () => {
    const star = targetForWord(word('STAR'), 'word');
    expect(alignGraphemes(star, ph(['s', 90], ['t', 70], ['ɑɹ', 40]))).toEqual([70, 40, 40]);
  });

  it('treats the u of MUSIC as one sound', () => {
    const music = targetForWord(word('MUSIC'), 'word');
    expect(alignGraphemes(music, ph(['m', 90], ['ju', 30], ['z', 80], ['ɪ', 90], ['k', 95]))).toEqual([90, 30, 80, 90, 95]);
  });

  it('does not pass "bat" for cat, though Azure scores the word 81', () => {
    const batForCat = res(81, ph(['k', 0], ['æ', 51], ['t', 100]), 'cat');
    expect(judgeAttempt(batForCat, cat, 'gentle')).toEqual({ kind: 'miss', accuracy: 81, weakIndex: 0, weakGrapheme: 'c' });
  });

  it('does not pass "cat" for bat (word 74)', () => {
    const bat = targetForWord({ ...word('CAT'), word: 'BAT', phonemes: ['b', 'a', 't'] }, 'word');
    expect(judgeAttempt(res(74, ph(['b', 0], ['æ', 9], ['t', 100]), 'bat'), bat, 'gentle').kind).toBe('miss');
  });

  it('passes a good word with one shaky sound on Gentle but not Normal', () => {
    const shaky = res(85, ph(['k', 40], ['æ', 95], ['t', 95]), 'cat');
    expect(judgeAttempt(shaky, cat, 'gentle').kind).toBe('pass');
    expect(judgeAttempt(shaky, cat, 'normal')).toMatchObject({ kind: 'miss', weakGrapheme: 'c' });
  });
});

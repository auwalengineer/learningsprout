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

  it('is unavailable when no server is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(assessPronunciation(wav, 'Cat', { url: '' })).resolves.toBe('unavailable');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const muted = vi.hoisted(() => ({ value: false }));
vi.mock('./audioSettings', () => ({ isMuted: () => muted.value }));

import {
  loadVoiceManifest,
  normalizeVoiceText,
  setGlobalVoiceRate,
  setVoiceManifest,
  speak,
  stopSpeaking,
} from './speech';

/** A stand-in for HTMLAudioElement whose playback the test drives by hand. */
class FakeAudio {
  static instances: FakeAudio[] = [];
  static playResult: () => Promise<void> = () => Promise.resolve();
  src = '';
  playbackRate = 1;
  preservesPitch = false;
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(() => {
    this.paused = false;
    return FakeAudio.playResult();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  constructor() {
    FakeAudio.instances.push(this);
  }
}

function audio(): FakeAudio {
  return FakeAudio.instances[FakeAudio.instances.length - 1];
}

function stubSynth() {
  const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [], speaking: false };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
  );
  return synth;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('normalizeVoiceText', () => {
  it('trims, collapses whitespace and lowercases', () => {
    expect(normalizeVoiceText('  Spell   CAT!\n ')).toBe('spell cat!');
  });
});

describe('speak with recorded clips', () => {
  beforeEach(() => {
    muted.value = false;
    FakeAudio.playResult = () => Promise.resolve();
    vi.stubGlobal('Audio', FakeAudio);
    // speech.ts keeps one shared element; give each test fresh spies on it.
    FakeAudio.instances.forEach((a) => {
      a.play.mockClear();
      a.pause.mockClear();
      a.src = '';
    });
    setVoiceManifest({
      voice: 'test-voice',
      entries: { 'spell cat!': 'aaa.mp3', 'great job!': 'bbb.mp3' },
    });
    setGlobalVoiceRate(0.88);
  });

  afterEach(() => {
    stopSpeaking();
    setVoiceManifest(null);
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
    vi.unstubAllGlobals();
  });

  it('plays the clip for a line in the manifest instead of device TTS', async () => {
    const synth = stubSynth();
    const onStart = vi.fn();
    speak('Spell  cat!', { onStart });
    await flush();
    expect(audio().src).toContain('/voice/aaa.mp3');
    expect(audio().play).toHaveBeenCalled();
    expect(audio().preservesPitch).toBe(true);
    expect(audio().playbackRate).toBeCloseTo(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('maps the voice speed setting onto the playback rate', async () => {
    stubSynth();
    setGlobalVoiceRate(1.1);
    speak('Spell cat!');
    await flush();
    expect(audio().playbackRate).toBeCloseTo(1.1 / 0.88);
  });

  it('falls back to device TTS for a line with no clip', () => {
    const synth = stubSynth();
    speak('Hi Ada! Let us play!');
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak.mock.calls[0][0].text).toBe('Hi Ada! Let us play!');
  });

  it('falls back to device TTS in the same call when play() is rejected', async () => {
    const synth = stubSynth();
    FakeAudio.playResult = () => Promise.reject(new Error('NotAllowedError'));
    speak('Spell cat!');
    await flush();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak.mock.calls[0][0].text).toBe('Spell cat!');
  });

  it('falls back to device TTS when the clip fails to load', async () => {
    const synth = stubSynth();
    speak('Spell cat!');
    await flush();
    audio().onerror?.();
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('calls onEnd when the clip finishes', async () => {
    stubSynth();
    const onEnd = vi.fn();
    speak('Spell cat!', { onEnd });
    await flush();
    expect(onEnd).not.toHaveBeenCalled();
    audio().onended?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('plays nothing while muted and still calls onEnd', () => {
    const synth = stubSynth();
    muted.value = true;
    const onEnd = vi.fn();
    speak('Spell cat!', { onEnd });
    expect(FakeAudio.instances.every((a) => a.play.mock.calls.length === 0)).toBe(true);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a queued clip waits for the current one instead of cutting it off', async () => {
    stubSynth();
    const firstEnd = vi.fn();
    speak('Spell cat!', { onEnd: firstEnd });
    await flush();
    speak('Great job!', { queue: true });
    await flush();
    expect(audio().src).toContain('aaa.mp3');
    expect(audio().pause).not.toHaveBeenCalled();
    audio().onended?.();
    await flush();
    expect(firstEnd).toHaveBeenCalledTimes(1);
    expect(audio().src).toContain('bbb.mp3');
  });

  it('a normal line cuts off the current clip', async () => {
    stubSynth();
    const firstEnd = vi.fn();
    speak('Spell cat!', { onEnd: firstEnd });
    await flush();
    speak('Great job!');
    await flush();
    expect(firstEnd).toHaveBeenCalledTimes(1);
    expect(audio().src).toContain('bbb.mp3');
  });

  it('a queued TTS line waits for the current clip', async () => {
    const synth = stubSynth();
    speak('Spell cat!');
    await flush();
    speak('You have 3 stars!', { queue: true });
    expect(synth.speak).not.toHaveBeenCalled();
    audio().onended?.();
    await flush();
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('stopSpeaking() pauses the clip and drops queued lines', async () => {
    const synth = stubSynth();
    const queuedEnd = vi.fn();
    speak('Spell cat!');
    await flush();
    speak('Great job!', { queue: true, onEnd: queuedEnd });
    stopSpeaking();
    expect(audio().pause).toHaveBeenCalled();
    expect(queuedEnd).toHaveBeenCalledTimes(1);
    expect(synth.cancel).toHaveBeenCalled();
    await flush();
    expect(audio().src).toContain('aaa.mp3');
  });
});

describe('loadVoiceManifest', () => {
  afterEach(() => {
    setVoiceManifest(null);
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
    vi.unstubAllGlobals();
  });

  it('a failed fetch leaves speak() on device TTS', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, json: async () => ({}) })));
    vi.stubGlobal('Audio', FakeAudio);
    FakeAudio.instances.forEach((a) => a.play.mockClear());
    await loadVoiceManifest('/voice/manifest.json');
    const synth = stubSynth();
    speak('Spell cat!');
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(FakeAudio.instances.every((a) => a.play.mock.calls.length === 0)).toBe(true);
  });

  it('a network error leaves speak() on device TTS', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    await expect(loadVoiceManifest()).resolves.toBeUndefined();
    const synth = stubSynth();
    speak('Spell cat!');
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  it('a good manifest is used for lookups', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({ voice: 'v', entries: { 'spell cat!': 'aaa.mp3' } }),
        })
      )
    );
    vi.stubGlobal('Audio', FakeAudio);
    await loadVoiceManifest();
    const synth = stubSynth();
    speak('Spell cat!');
    await flush();
    expect(synth.speak).not.toHaveBeenCalled();
    expect(audio().src).toContain('aaa.mp3');
    stopSpeaking();
  });
});

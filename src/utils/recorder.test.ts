import { afterEach, describe, expect, it, vi } from 'vitest';
import { downsample, encodeWav, recordUtterance } from './recorder';

describe('downsample', () => {
  it('turns one second at 48 kHz into one second at 16 kHz', () => {
    expect(downsample(new Float32Array(48_000), 48_000, 16_000)).toHaveLength(16_000);
  });

  it('keeps the signal level when averaging', () => {
    const out = downsample(new Float32Array(48).fill(0.5), 48_000, 16_000);
    expect(Array.from(out).every((v) => Math.abs(v - 0.5) < 1e-6)).toBe(true);
  });

  it('returns the input unchanged when the rates match', () => {
    const input = new Float32Array([0.1, 0.2]);
    expect(downsample(input, 16_000, 16_000)).toEqual(input);
  });
});

describe('encodeWav', () => {
  it('writes a 16-bit mono PCM WAV header and samples', () => {
    const samples = new Float32Array(160);
    samples[0] = 1;
    samples[1] = -1;
    const buf = encodeWav(samples, 16_000);
    const view = new DataView(buf);
    const text = (o: number) => String.fromCharCode(...new Uint8Array(buf, o, 4));
    expect(buf.byteLength).toBe(44 + 320);
    expect(text(0)).toBe('RIFF');
    expect(text(8)).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(320);
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
  });
});

describe('recordUtterance', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('rejects with mic-unavailable when there is no getUserMedia', async () => {
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: undefined });
    await expect(recordUtterance().result).rejects.toThrow('mic-unavailable');
  });

  it('rejects with mic-unavailable when permission is denied', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: { getUserMedia: () => Promise.reject(new Error('NotAllowedError')) },
    });
    await expect(recordUtterance().result).rejects.toThrow('mic-unavailable');
  });
});

import { createEndpointer } from './recorder';

describe('createEndpointer', () => {
  const loud = 0.1;
  const quiet = 0.001;

  it('keeps going until 0.8 s of quiet follows speech', () => {
    const next = createEndpointer({ silenceMs: 800, maxMs: 4000 });
    expect(next(quiet, 0)).toBe('continue');
    expect(next(loud, 100)).toBe('continue');
    expect(next(quiet, 500)).toBe('continue');
    expect(next(quiet, 1299)).toBe('continue');
    expect(next(quiet, 1300)).toBe('done');
  });

  it('restarts the quiet timer when the child speaks again', () => {
    const next = createEndpointer({ silenceMs: 800, maxMs: 4000 });
    next(loud, 0);
    next(quiet, 500);
    next(loud, 1000);
    expect(next(quiet, 1500)).toBe('continue');
    expect(next(quiet, 2299)).toBe('continue');
    expect(next(quiet, 2300)).toBe('done');
  });

  it('stops at the time limit, reporting whether speech was heard', () => {
    const silent = createEndpointer({ silenceMs: 800, maxMs: 4000 });
    expect(silent(quiet, 0)).toBe('continue');
    expect(silent(quiet, 3999)).toBe('continue');
    expect(silent(quiet, 4000)).toBe('no-speech');
    const talking = createEndpointer({ silenceMs: 800, maxMs: 4000 });
    talking(loud, 0);
    expect(talking(loud, 4000)).toBe('done');
  });
});

describe('recordUtterance when audio never arrives', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('resumes a suspended context and still ends at the time limit, releasing the mic', async () => {
    vi.useFakeTimers();
    const stopTrack = vi.fn();
    const resume = vi.fn(() => Promise.resolve());
    const close = vi.fn(() => Promise.resolve());
    const node = () => ({ connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null });
    class SilentContext {
      sampleRate = 48000;
      currentTime = 0;
      state = 'suspended';
      destination = {};
      resume = resume;
      close = close;
      createMediaStreamSource = node;
      createScriptProcessor = node;
    }
    vi.stubGlobal('AudioContext', SilentContext);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop: stopTrack }] }) },
    });

    const rec = recordUtterance({ maxMs: 4000 });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(rec.result).resolves.toBeNull();
    expect(resume).toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });
});

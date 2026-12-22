/**
 * Records one spoken word from the microphone as a 16 kHz mono 16-bit WAV, stopping by itself
 * shortly after the child stops talking. Used by the pronunciation check.
 */

export const TARGET_RATE = 16_000;
/** A chunk louder than this (RMS) counts as speech. */
const SPEECH_RMS = 0.02;

export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Average the input samples that fall in this output slot (a simple low-pass).
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  str(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => {
    const s = Math.max(-1, Math.min(1, v));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  });
  return buf;
}

export type EndpointState = 'continue' | 'done' | 'no-speech';

/**
 * Decides when a recording is over from the loudness of each chunk: 'done' once speech has been
 * heard and then `silenceMs` of quiet has passed, or at `maxMs`; 'no-speech' at `maxMs` if the
 * child never spoke.
 */
export function createEndpointer(opts: { silenceMs: number; maxMs: number }) {
  let startedAt: number | null = null;
  let heard = false;
  let quietSince: number | null = null;
  return (rms: number, now: number): EndpointState => {
    startedAt ??= now;
    if (rms > SPEECH_RMS) {
      heard = true;
      quietSince = null;
    } else if (heard) {
      quietSince ??= now;
      if (now - quietSince >= opts.silenceMs) return 'done';
    }
    if (now - startedAt >= opts.maxMs) return heard ? 'done' : 'no-speech';
    return 'continue';
  };
}

export interface Recording {
  /** Ends the recording early; `result` still resolves with what was heard. */
  stop: () => void;
  /** The WAV, or null if no speech was heard. Rejects with Error('mic-unavailable'). */
  result: Promise<ArrayBuffer | null>;
}

export function recordUtterance(opts: { maxMs?: number; silenceMs?: number } = {}): Recording {
  const maxMs = opts.maxMs ?? 4000;
  const silenceMs = opts.silenceMs ?? 800;
  let stopRequested = false;
  let finish: (() => void) | null = null;

  const result = (async () => {
    let stream: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no getUserMedia');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      throw new Error('mic-unavailable');
    }

    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    // A context made after the permission prompt can start suspended (no user gesture left).
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const source = ctx.createMediaStreamSource(stream);
    // ScriptProcessor is deprecated but universal, and plenty for a 4-second clip.
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    const endpoint = createEndpointer({ silenceMs, maxMs });
    let heard = false;

    let safety: ReturnType<typeof setTimeout> | undefined;
    const outcome = await new Promise<EndpointState>((resolve) => {
      finish = () => resolve(heard ? 'done' : 'no-speech');
      if (stopRequested) finish();
      // The endpointer only runs when audio arrives; never keep the mic open past the limit.
      safety = setTimeout(() => finish?.(), maxMs + 500);
      processor.onaudioprocess = (e) => {
        const data = new Float32Array(e.inputBuffer.getChannelData(0));
        chunks.push(data);
        const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
        const state = endpoint(rms, ctx.currentTime * 1000);
        if (rms > SPEECH_RMS) heard = true;
        if (state !== 'continue') resolve(state);
      };
      source.connect(processor);
      processor.connect(ctx.destination);
    });

    clearTimeout(safety);
    processor.onaudioprocess = null;
    source.disconnect();
    processor.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close().catch(() => undefined);

    if (outcome === 'no-speech') return null;
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      all.set(c, offset);
      offset += c.length;
    }
    return encodeWav(downsample(all, ctx.sampleRate, TARGET_RATE), TARGET_RATE);
  })();

  return {
    stop: () => {
      stopRequested = true;
      finish?.();
    },
    result,
  };
}

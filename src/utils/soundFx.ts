import { isMuted } from './audioSettings';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14,
  delay = 0
): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playPop(): void {
  playTone(587.33, 0.09, 'sine', 0.12);
}

export function playSnap(): void {
  playTone(523.25, 0.08, 'triangle', 0.14, 0);
  playTone(783.99, 0.12, 'triangle', 0.14, 0.05);
}

export function playStarDing(): void {
  playTone(880, 0.14, 'sine', 0.14, 0);
  playTone(1174.66, 0.22, 'sine', 0.12, 0.09);
}

export function playSuccessChime(): void {
  playTone(523.25, 0.14, 'triangle', 0.14, 0);
  playTone(659.25, 0.14, 'triangle', 0.14, 0.1);
  playTone(783.99, 0.24, 'triangle', 0.16, 0.2);
}

export function playVictoryFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    playTone(n, i === 3 ? 0.38 : 0.15, 'triangle', 0.15, i * 0.11);
  });
}

export function playTryAgainTone(): void {
  playTone(329.63, 0.14, 'sine', 0.1, 0);
  playTone(261.63, 0.2, 'sine', 0.1, 0.12);
}

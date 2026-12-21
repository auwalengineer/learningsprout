import { Capacitor } from '@capacitor/core';
import { QueueStrategy, TextToSpeech } from '@capacitor-community/text-to-speech';
import { isMuted } from './audioSettings';
import type { PhonicsLetter } from '../types';

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  /** Wait for whatever is already playing instead of cutting it off (used for automatic lines). */
  queue?: boolean;
}

let activeVoiceRate = 0.88;

export function setGlobalVoiceRate(rate: number): void {
  activeVoiceRate = Math.min(1.3, Math.max(0.6, rate));
}

function getBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferred = voices.find(
    (v) =>
      v.lang.startsWith('en') &&
      (v.name.includes('Google') ||
        v.name.includes('Natural') ||
        v.name.includes('Samantha') ||
        v.name.includes('Karen'))
  );
  return preferred || voices.find((v) => v.lang.startsWith('en')) || voices[0];
}

// Android's WebView has no window.speechSynthesis, so the native app speaks through the
// device's own text-to-speech engine instead.
const USE_NATIVE_TTS = Capacitor.isNativePlatform();

/* ---------- Recorded voice clips ----------
 * Fixed lines are pre-generated with a neural voice (scripts/voice/generate.ts) and listed in
 * public/voice/manifest.json. A line found there plays from its clip; anything else (names,
 * counts, a missing or broken clip) is spoken by the device's TTS exactly as before. */

export interface VoiceManifest {
  voice: string;
  entries: Record<string, string>;
}

/** The recordings were made at the natural speed, which the app's default rate stands for. */
const NATURAL_RATE = 0.88;

let voiceManifest: VoiceManifest | null = null;

export function normalizeVoiceText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function setVoiceManifest(manifest: VoiceManifest | null): void {
  voiceManifest = manifest && manifest.entries ? manifest : null;
}

export async function loadVoiceManifest(
  url = `${import.meta.env.BASE_URL ?? '/'}voice/manifest.json`
): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const data = (await res.json()) as VoiceManifest;
    if (data && typeof data.entries === 'object') setVoiceManifest(data);
  } catch {
    // No manifest (offline first run, dev without clips): device TTS keeps speaking.
  }
}

function clipUrlFor(text: string): string | null {
  const file = voiceManifest?.entries[normalizeVoiceText(text)];
  if (!file) return null;
  return `${import.meta.env.BASE_URL ?? '/'}voice/${file}`;
}

let sharedAudio: HTMLAudioElement | null = null;
function getAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  // One element for every clip: mobile browsers unlock playback per element.
  if (!sharedAudio) sharedAudio = new Audio();
  return sharedAudio;
}

/* ---------- One queue for clips and device TTS ---------- */

interface SpeechJob {
  text: string;
  options: SpeakOptions;
  ended: boolean;
  /** Stops this job's sound without reporting it as ended. */
  halt: () => void;
}

let currentJob: SpeechJob | null = null;
let pendingJobs: SpeechJob[] = [];

function finishJob(job: SpeechJob): void {
  if (job.ended) return;
  job.ended = true;
  job.options.onEnd?.();
  if (currentJob === job) {
    currentJob = null;
    const next = pendingJobs.shift();
    if (next) startJob(next);
  }
}

function startJob(job: SpeechJob): void {
  currentJob = job;
  const clip = clipUrlFor(job.text);
  const audio = clip ? getAudio() : null;
  if (clip && audio) playClip(job, audio, clip);
  else speakWithDevice(job);
}

function playClip(job: SpeechJob, audio: HTMLAudioElement, url: string): void {
  let started = false;
  let active = true;
  const detach = () => {
    active = false;
    audio.onended = null;
    audio.onerror = null;
  };
  const fallBack = () => {
    if (!active || job.ended) return;
    detach();
    // A clip that broke before the child heard any of it is spoken by the device instead.
    const heardSome = started && (audio.currentTime || 0) > 0.3;
    if (heardSome) {
      audio.pause();
      finishJob(job);
    } else {
      speakWithDevice(job);
    }
  };
  job.halt = () => {
    detach();
    audio.pause();
  };

  audio.onended = () => {
    if (!active) return;
    detach();
    finishJob(job);
  };
  audio.onerror = fallBack;
  audio.src = url;
  audio.playbackRate = (job.options.rate ?? activeVoiceRate) / NATURAL_RATE;
  (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;

  let playing: Promise<void> | undefined;
  try {
    playing = audio.play();
  } catch {
    fallBack();
    return;
  }
  Promise.resolve(playing).then(
    () => {
      if (!active || job.ended) return;
      started = true;
      job.options.onStart?.();
    },
    fallBack
  );
}

function speakWithDevice(job: SpeechJob): void {
  const { text, options } = job;
  if (USE_NATIVE_TTS) {
    let active = true;
    job.halt = () => {
      active = false;
      void TextToSpeech.stop().catch(() => undefined);
    };
    options.onStart?.();
    // speak() resolves when the utterance finishes and rejects if it is interrupted or fails;
    // either way the caller's "speaking" state must end.
    TextToSpeech.speak({
      text,
      lang: 'en-US',
      rate: options.rate ?? activeVoiceRate,
      pitch: options.pitch ?? 1.08,
      queueStrategy: QueueStrategy.Flush,
    })
      .catch(() => undefined)
      .finally(() => {
        if (active) finishJob(job);
      });
    return;
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    finishJob(job);
    return;
  }

  try {
    let active = true;
    job.halt = () => {
      active = false;
      window.speechSynthesis.cancel();
    };
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = getBestEnglishVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = options.rate ?? activeVoiceRate;
    utterance.pitch = options.pitch ?? 1.08;

    utterance.onstart = () => {
      if (active) options.onStart?.();
    };
    utterance.onend = () => {
      if (active) finishJob(job);
    };
    utterance.onerror = () => {
      if (active) finishJob(job);
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    finishJob(job);
  }
}

/** Stops whatever is speaking and drops queued lines, reporting each of them as ended. */
function cancelAll(): void {
  const dropped = pendingJobs;
  pendingJobs = [];
  const job = currentJob;
  currentJob = null;
  if (job) {
    job.halt();
    finishJob(job);
  }
  dropped.forEach((j) => finishJob(j));
}

function stopDeviceSpeech(): void {
  if (USE_NATIVE_TTS) {
    void TextToSpeech.stop().catch(() => undefined);
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}

export function stopSpeaking(): void {
  cancelAll();
  sharedAudio?.pause();
  stopDeviceSpeech();
}

export function speak(text: string, options: SpeakOptions = {}): void {
  if (isMuted()) {
    options.onEnd?.();
    return;
  }

  if (!options.queue) {
    cancelAll();
    stopDeviceSpeech();
  }

  const job: SpeechJob = { text, options, ended: false, halt: () => undefined };
  if (currentJob) pendingJobs.push(job);
  else startJob(job);
}

export function speakPhonicsCue(
  letter: string,
  spokenHint: string,
  exampleWord: string,
  options: SpeakOptions = {}
): void {
  speak(`${letter}. ${spokenHint}. ${letter} is for ${exampleWord}!`, options);
}

/**
 * The letter lesson's one automatic line: the drill prompt ("Tap the A!") folded into the
 * letter's sound cue, so the child hears a single sentence instead of two competing ones.
 */
export function speakLetterLesson(letter: PhonicsLetter, options: SpeakOptions = {}): void {
  speak(
    `Tap the ${letter.letter}! ${letter.spokenHint}. ${letter.letter} is for ${letter.exampleWord}!`,
    options
  );
}

export function speakSpellWord(word: string, options: SpeakOptions = {}): void {
  const letters = word.toUpperCase().split('').join(', ');
  speak(`${word}. Let's spell ${word}: ${letters}. ${word}!`, options);
}

export interface SpeechRecognitionResultData {
  transcript: string;
  matched: boolean;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

const PHONETIC_ALIASES: Record<string, string[]> = {
  a: ['a', 'ay', 'apple', 'ah'],
  b: ['b', 'be', 'bee', 'ball', 'buh'],
  c: ['c', 'see', 'sea', 'cat', 'kuh'],
  d: ['d', 'dee', 'dog', 'duh'],
  e: ['e', 'ee', 'egg', 'eh'],
  f: ['f', 'ef', 'fish', 'fuh'],
  g: ['g', 'gee', 'goat', 'guh'],
  h: ['h', 'aitch', 'hat', 'huh'],
  i: ['i', 'eye', 'igloo', 'ih'],
  j: ['j', 'jay', 'jam', 'juh'],
  k: ['k', 'kay', 'kite', 'kuh'],
  l: ['l', 'el', 'lion', 'luh'],
  m: ['m', 'em', 'moon', 'muh'],
  n: ['n', 'en', 'nest', 'nuh'],
  o: ['o', 'oh', 'octopus', 'ah'],
  p: ['p', 'pee', 'pig', 'puh'],
  q: ['q', 'cue', 'queen', 'kwuh'],
  r: ['r', 'are', 'rabbit', 'ruh'],
  s: ['s', 'ess', 'sun', 'suh'],
  t: ['t', 'tea', 'tee', 'tiger', 'tuh'],
  u: ['u', 'you', 'umbrella', 'uh'],
  v: ['v', 'vee', 'van', 'vuh'],
  w: ['w', 'double u', 'whale', 'wuh'],
  x: ['x', 'ex', 'box', 'fox'],
  y: ['y', 'why', 'yo-yo', 'yuh'],
  z: ['z', 'zee', 'zed', 'zebra', 'zuh'],
};

export function doesTranscriptMatchTarget(transcript: string, targets: string[]): boolean {
  const clean = transcript.toLowerCase().trim().replace(/[^a-z\s]/g, '');
  if (!clean) return false;
  const spokenTokens = clean.split(/\s+/);

  return targets.some((target) => {
    const t = target.toLowerCase().trim();
    if (clean.includes(t)) return true;
    const aliases = PHONETIC_ALIASES[t];
    if (aliases && spokenTokens.some((tok) => aliases.includes(tok))) return true;
    return false;
  });
}

export function startSpeechListener(
  targets: string[],
  callbacks: {
    onResult: (data: SpeechRecognitionResultData) => void;
    onError: (reason: string) => void;
    onEnd: () => void;
  }
): () => void {
  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    callbacks.onError('unsupported');
    callbacks.onEnd();
    return () => {};
  }

  try {
    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    let handled = false;

    recognition.onresult = (event) => {
      handled = true;
      const alternatives: string[] = [];
      const firstResult = event.results[0];
      if (firstResult) {
        for (let i = 0; i < firstResult.length; i++) {
          alternatives.push(firstResult[i].transcript);
        }
      }
      const primary = alternatives[0] || '';
      const matched = alternatives.some((alt) => doesTranscriptMatchTarget(alt, targets));
      callbacks.onResult({ transcript: primary, matched });
    };

    recognition.onerror = (event) => {
      handled = true;
      callbacks.onError(event.error || 'audio-capture');
    };

    recognition.onend = () => {
      if (!handled) {
        callbacks.onError('no-speech');
      }
      callbacks.onEnd();
    };

    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    };
  } catch {
    callbacks.onError('start-failed');
    callbacks.onEnd();
    return () => {};
  }
}

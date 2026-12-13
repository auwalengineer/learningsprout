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

export function stopSpeaking(): void {
  if (USE_NATIVE_TTS) {
    void TextToSpeech.stop().catch(() => undefined);
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}

function speakNative(text: string, options: SpeakOptions): void {
  options.onStart?.();
  // speak() resolves when the utterance finishes and rejects if it is interrupted or fails;
  // either way the caller's "speaking" state must end.
  TextToSpeech.speak({
    text,
    lang: 'en-US',
    rate: options.rate ?? activeVoiceRate,
    pitch: options.pitch ?? 1.08,
    queueStrategy: options.queue ? QueueStrategy.Add : QueueStrategy.Flush,
  })
    .catch(() => undefined)
    .finally(() => options.onEnd?.());
}

export function speak(text: string, options: SpeakOptions = {}): void {
  if (isMuted()) {
    options.onEnd?.();
    return;
  }

  if (USE_NATIVE_TTS) {
    speakNative(text, options);
    return;
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return;
  }

  try {
    if (!options.queue) window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = getBestEnglishVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = options.rate ?? activeVoiceRate;
    utterance.pitch = options.pitch ?? 1.08;

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    options.onEnd?.();
  }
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

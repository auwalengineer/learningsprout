/**
 * Pure logic for POST /api/assess: request checks, the Azure pronunciation-assessment request,
 * and trimming Azure's answer to what the app needs. No @azure/functions import, so it is unit
 * tested from the repo's Vitest run.
 */

export interface AssessResponse {
  recognized: string;
  /** Word accuracy, 0-100. */
  accuracy: number;
  words: {
    word: string;
    accuracy: number;
    /** Spell mode: None, Omission (letter skipped), Insertion (extra letter), Mispronunciation. */
    errorType?: string;
    phonemes: { ipa: string; accuracy: number }[];
  }[];
  /** Spell mode: what an unguided second listen heard (e.g. "c o t"); absent if it failed. */
  heard?: string;
  /** Spell mode: why the second listen gave nothing (`http 429`, `NoMatch`, ...). */
  heardError?: string;
}

/** 'spell': the child says the letter names of `text`, each scored as its own word. */
export type AssessMode = 'word' | 'spell';

export const MAX_BODY_BYTES = 320 * 1024; // 10 s of 16 kHz mono 16-bit audio
const WORD = /^[A-Za-z]{1,20}$/;

export function validateRequest(text: string | null, bodyBytes: number): string | null {
  if (!text || !WORD.test(text)) return 'text must be a single word of 1-20 letters';
  if (bodyBytes <= 0) return 'audio body is empty';
  if (bodyBytes > MAX_BODY_BYTES) return 'audio body is larger than 320 KB';
  return null;
}

export function buildAzureRequest(
  text: string,
  region: string,
  key: string,
  mode: AssessMode = 'word'
): { url: string; headers: Record<string, string> } {
  const spell = mode === 'spell';
  const assessment = {
    ReferenceText: spell ? text.toUpperCase().split('').join(' ') : text,
    GradingSystem: 'HundredMark',
    Granularity: 'Phoneme',
    PhonemeAlphabet: 'IPA',
    ...(spell ? { EnableMiscue: true, Dimension: 'Comprehensive' } : {}),
  };
  return {
    url:
      `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1` +
      '?language=en-US&format=detailed',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
      Accept: 'application/json',
      'Pronunciation-Assessment': Buffer.from(JSON.stringify(assessment), 'utf8').toString('base64'),
    },
  };
}

interface AzureScore {
  PronunciationAssessment?: { AccuracyScore?: number; ErrorType?: string };
  AccuracyScore?: number;
  ErrorType?: string;
}
interface AzurePhoneme extends AzureScore {
  Phoneme?: string;
}
interface AzureWord extends AzureScore {
  Word?: string;
  Phonemes?: AzurePhoneme[];
}
interface AzureResult {
  RecognitionStatus?: string;
  NBest?: (AzureScore & { Lexical?: string; Words?: AzureWord[] })[];
}

const score = (s: AzureScore | undefined) =>
  Math.round(s?.PronunciationAssessment?.AccuracyScore ?? s?.AccuracyScore ?? 0);

/** Azure puts ErrorType under PronunciationAssessment or directly on the word, as with scores. */
const errorType = (w: AzureWord) => w.PronunciationAssessment?.ErrorType ?? w.ErrorType;

/**
 * Spell mode's second listen: plain recognition with no reference text. Told the answer, Azure hears
 * the expected letters ("c a t" for C-O-T); unguided, it writes down what was said.
 */
export function buildPlainRequest(region: string, key: string): { url: string; headers: Record<string, string> } {
  const { url, headers } = buildAzureRequest('x', region, key);
  const { 'Pronunciation-Assessment': _omit, ...plain } = headers;
  return { url, headers: plain };
}

/** What the unguided listen heard, or undefined when it heard nothing. */
export function heardText(json: unknown): string | undefined {
  const r = (json ?? {}) as { RecognitionStatus?: string; DisplayText?: string; NBest?: { Lexical?: string }[] };
  if (r.RecognitionStatus !== 'Success') return undefined;
  return r.NBest?.[0]?.Lexical ?? r.DisplayText ?? undefined;
}

/** The second listen's result for the response: what it heard, or why it heard nothing. */
export function unguidedOutcome(status: number, json: unknown): { heard: string } | { heardError: string } {
  if (status < 200 || status >= 300) return { heardError: `http ${status}` };
  const heard = heardText(json);
  if (heard !== undefined) return { heard };
  return { heardError: ((json ?? {}) as { RecognitionStatus?: string }).RecognitionStatus ?? 'no status' };
}

export function trimAzureResult(json: unknown): AssessResponse {
  const result = (json ?? {}) as AzureResult;
  const best = result.RecognitionStatus === 'Success' ? result.NBest?.[0] : undefined;
  if (!best) return { recognized: '', accuracy: 0, words: [] };
  return {
    recognized: best.Lexical ?? '',
    accuracy: score(best),
    words: (best.Words ?? []).map((w) => ({
      word: w.Word ?? '',
      accuracy: score(w),
      ...(errorType(w) ? { errorType: errorType(w) } : {}),
      phonemes: (w.Phonemes ?? []).map((p) => ({ ipa: p.Phoneme ?? '', accuracy: score(p) })),
    })),
  };
}

/** The Capacitor Android app serves itself from https://localhost. */
const APP_ORIGIN = 'https://localhost';

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && (origin === APP_ORIGIN || allowed.includes(origin))) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

/* Best-effort, per-instance rate limit: 30 requests per sliding minute per IP. */
const WINDOW_MS = 60_000;
const LIMIT = 30;
let hits = new Map<string, number[]>();

export function allowRequest(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 10_000) hits = new Map([[ip, recent]]);
  return true;
}

/** For tests. */
export function resetRateLimit(): void {
  hits = new Map();
}

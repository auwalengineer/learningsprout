/**
 * The pronunciation check: sending a recording to the assess function (server/), and judging the
 * scores it returns against the word the child was asked to say.
 */

/** What the assess function returns (server/src/assess.ts). Redeclared, not imported. */
export interface AssessResponse {
  recognized: string;
  accuracy: number;
  words: { word: string; accuracy: number; phonemes: { ipa: string; accuracy: number }[] }[];
}

const DEFAULT_URL: string = import.meta.env.VITE_ASSESS_URL ?? '';

export function isAssessConfigured(): boolean {
  return DEFAULT_URL.length > 0;
}

/**
 * Scores a WAV against `text`. Anything other than a good answer (no server configured, offline,
 * quota used up, server error, no answer within `timeoutMs`) is 'unavailable', so the caller can
 * fall back without telling the child anything went wrong.
 */
export async function assessPronunciation(
  wav: ArrayBuffer,
  text: string,
  opts: { url?: string; timeoutMs?: number } = {}
): Promise<AssessResponse | 'unavailable'> {
  const url = opts.url ?? DEFAULT_URL;
  if (!url) return 'unavailable';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${url}?text=${encodeURIComponent(text)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: wav,
      signal: controller.signal,
    });
    if (!res.ok) return 'unavailable';
    return (await res.json()) as AssessResponse;
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}

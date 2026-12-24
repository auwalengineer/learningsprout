import { HELD_SOUNDS, INLINE_SOUND_IPA, SLOW_SOUNDS, STANDALONE_SOUND_IPA } from './phonemes';

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const phoneme = (word: string, ipa: string) => {
  const tag = `<phoneme alphabet="ipa" ph="${ipa}">${escapeXml(word)}</phoneme>`;
  return SLOW_SOUNDS.has(word.toLowerCase()) ? `<prosody rate="-50%">${tag}</prosody>` : tag;
};

const soundKey = (text: string) => text.trim().toLowerCase().replace(/[!.?]+$/, '');

/**
 * How much to slow a rendered clip down (an ffmpeg atempo factor), or null to leave it. Only a
 * line that is a lone held sound or vowel is stretched: stretching a clipped sound would drag out
 * its "uh", and stretching a sentence would make Jenny drawl.
 */
export function stretchFor(text: string): number | null {
  const key = soundKey(text);
  return HELD_SOUNDS.has(key) || SLOW_SOUNDS.has(key) ? 0.6 : null;
}

/**
 * The SSML body for one line (without the <speak>/<voice> wrapper):
 * - pure phonics sounds become IPA phonemes;
 * - a lone capital letter is read as a letter name ("A", not the article "uh");
 * - all-caps words ("CAT") are lowercased so they are read as words, not spelled out.
 */
export function lineToSsmlBody(text: string): string {
  const trimmed = text.trim();
  const whole = soundKey(trimmed);
  const standalone = STANDALONE_SOUND_IPA[whole] ?? INLINE_SOUND_IPA[whole];
  if (standalone) return phoneme(trimmed, standalone);

  // Split into words and the separators between them, keeping both.
  return trimmed
    .split(/(\b[A-Za-z]+\b)/)
    .map((part, i, parts) => {
      if (i % 2 === 0) return escapeXml(part);
      const lower = part.toLowerCase();
      const next = parts[i + 1] ?? '';
      if (INLINE_SOUND_IPA[lower]) return phoneme(part, INLINE_SOUND_IPA[lower]);
      if (STANDALONE_SOUND_IPA[lower] && next.startsWith('...')) {
        return phoneme(part, STANDALONE_SOUND_IPA[lower]);
      }
      // Ollie's lines never use the pronoun "I", so a lone I is the letter too.
      if (/^[A-Z]$/.test(part)) {
        return `<say-as interpret-as="characters">${part}</say-as>`;
      }
      if (part.length > 1 && part === part.toUpperCase()) return lower;
      return escapeXml(part);
    })
    .join('');
}

export function buildSsml(text: string, voice: string): string {
  const lang = voice.split('-').slice(0, 2).join('-');
  // Azure pads each clip with ~0.2 s before and ~0.9 s after; trimmed so Ollie answers a tap at
  // once and lesson steps waiting on onEnd don't sit through a second of silence.
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" ` +
    `xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${lang}">` +
    `<voice name="${voice}">` +
    `<mstts:silence type="Leading-exact" value="50ms"/>` +
    `<mstts:silence type="Tailing-exact" value="150ms"/>` +
    `${lineToSsmlBody(text)}</voice></speak>`
  );
}

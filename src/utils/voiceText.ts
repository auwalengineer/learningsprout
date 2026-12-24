/** The key a spoken line is looked up by in the voice manifest: trimmed, single-spaced, lowercase. */
export function normalizeVoiceText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

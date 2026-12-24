/// <reference types="node" />
/**
 * Azure AI Speech text-to-speech over REST. The key and region come only from the developer's
 * environment (AZURE_SPEECH_KEY, AZURE_SPEECH_REGION) and never enter the app or the repo.
 */
export const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

export function azureCredentials(): { key: string; region: string } {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    throw new Error(
      'Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in your shell (or .env.local) before running this.'
    );
  }
  return { key, region };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function synthesize(ssml: string, creds: { key: string; region: string }): Promise<Buffer> {
  const url = `https://${creds.region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': creds.key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': OUTPUT_FORMAT,
        'User-Agent': 'phonics-voice-generator',
      },
      body: ssml,
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 5) {
      throw new Error(`Azure TTS failed (${res.status}): ${await res.text()}\n${ssml}`);
    }
    const retryAfter = Number(res.headers.get('retry-after')) * 1000;
    await sleep(retryAfter || 500 * 2 ** attempt);
  }
}

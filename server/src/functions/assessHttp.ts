import { app, type HttpRequest, type HttpResponseInit } from '@azure/functions';
import {
  MAX_BODY_BYTES,
  allowRequest,
  buildAzureRequest,
  buildPlainRequest,
  corsHeaders,
  unguidedOutcome,
  trimAzureResult,
  validateRequest,
} from '../assess';

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export async function assess(req: HttpRequest): Promise<HttpResponseInit> {
  const cors = corsHeaders(req.headers.get('origin'), allowedOrigins);
  if (req.method === 'OPTIONS') return { status: 204, headers: cors };

  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  if (!allowRequest(ip, Date.now())) {
    return { status: 429, headers: cors, jsonBody: { error: 'too many requests' } };
  }

  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) {
    return { status: 400, headers: cors, jsonBody: { error: 'audio body is larger than 320 KB' } };
  }
  const audio = Buffer.from(await req.arrayBuffer());
  const text = req.query.get('text');
  const invalid = validateRequest(text, audio.byteLength);
  if (invalid) return { status: 400, headers: cors, jsonBody: { error: invalid } };

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    return { status: 500, headers: cors, jsonBody: { error: 'speech service not configured' } };
  }

  const mode = req.query.get('mode') === 'spell' ? 'spell' : 'word';
  const { url, headers } = buildAzureRequest(text!, region, key, mode);
  const res = await fetch(url, { method: 'POST', headers, body: audio });
  if (!res.ok) {
    // 429 means the free monthly quota is used up; the app falls back either way.
    return { status: res.status === 429 ? 429 : 502, headers: cors, jsonBody: { error: 'speech service failed' } };
  }
  const body = trimAzureResult(await res.json());
  if (mode === 'spell' && body.recognized) {
    // After the first request, not alongside it: the free tier allows one request at a time.
    Object.assign(body, await listenUnguided(region, key, audio));
  }
  return { status: 200, headers: cors, jsonBody: body };
}

/** The unguided listen is a bonus: a failure only adds `heardError`. One retry if Azure is busy. */
async function listenUnguided(region: string, key: string, audio: Buffer<ArrayBuffer>) {
  try {
    const plain = buildPlainRequest(region, key);
    let res = await fetch(plain.url, { method: 'POST', headers: plain.headers, body: audio });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 600));
      res = await fetch(plain.url, { method: 'POST', headers: plain.headers, body: audio });
    }
    return unguidedOutcome(res.status, res.ok ? await res.json() : null);
  } catch (e) {
    return { heardError: `exception ${(e as Error).name}` };
  }
}

app.http('assess', { methods: ['POST', 'OPTIONS'], authLevel: 'anonymous', route: 'assess', handler: assess });

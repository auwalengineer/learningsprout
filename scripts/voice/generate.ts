/// <reference types="node" />
/**
 * Renders every fixed line in Ollie's voice into public/voice/ and writes the manifest the app
 * looks clips up in. Re-runs only render new or changed lines and delete clips no longer used.
 *
 *   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=... npm run voice:generate
 *   npm run voice:generate -- --dry-run     # list lines and SSML, call nothing
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeVoiceText } from '../../src/utils/voiceText';
import { azureCredentials, synthesize } from './azure';
import { buildVoiceLines } from './lines';
import { buildSsml, stretchFor } from './ssml';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '../../public/voice');
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8')) as { voice: string };

/**
 * The clip's file name follows its SSML and stretch, so changing the voice, a phoneme or the
 * stretch re-renders it.
 */
export function clipFileName(ssml: string, stretch: number | null = null): string {
  const input = stretch ? `${ssml}|atempo=${stretch}` : ssml;
  return `${createHash('sha1').update(input).digest('hex').slice(0, 16)}.mp3`;
}

/** Slows a clip without changing its pitch (needs ffmpeg on the PATH). */
function stretchAudio(mp3: Buffer, factor: number): Buffer {
  const res = spawnSync(
    'ffmpeg',
    ['-loglevel', 'error', '-f', 'mp3', '-i', 'pipe:0', '-af', `atempo=${factor}`,
      '-ar', '24000', '-ac', '1', '-b:a', '48k', '-f', 'mp3', 'pipe:1'],
    { input: mp3, maxBuffer: 16 * 1024 * 1024 }
  );
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (is it installed?): ${res.stderr?.toString() ?? res.error}`);
  }
  return res.stdout;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const jobs = buildVoiceLines().map((text) => {
    const ssml = buildSsml(text, config.voice);
    const stretch = stretchFor(text);
    return { text, key: normalizeVoiceText(text), ssml, stretch, file: clipFileName(ssml, stretch) };
  });

  if (dryRun) {
    for (const j of jobs) {
      console.log(`${j.file}  ${j.text}${j.stretch ? `  [stretch ${j.stretch}]` : ''}\n    ${j.ssml}`);
    }
    const chars = jobs.reduce((n, j) => n + j.ssml.length, 0);
    console.log(`\n${jobs.length} lines, ${chars} SSML characters, voice ${config.voice}`);
    return;
  }

  const creds = azureCredentials();
  fs.mkdirSync(outDir, { recursive: true });
  const todo = jobs.filter((j) => !fs.existsSync(path.join(outDir, j.file)));
  console.log(`${jobs.length} lines, ${todo.length} to render with ${config.voice}`);

  let done = 0;
  const worker = async () => {
    for (let j = todo.shift(); j; j = todo.shift()) {
      const raw = await synthesize(j.ssml, creds);
      const audio = j.stretch ? stretchAudio(raw, j.stretch) : raw;
      fs.writeFileSync(path.join(outDir, j.file), audio);
      done++;
      if (done % 25 === 0) console.log(`  ${done} rendered`);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  const keep = new Set(jobs.map((j) => j.file));
  for (const name of fs.readdirSync(outDir)) {
    if (name.endsWith('.mp3') && !keep.has(name)) fs.unlinkSync(path.join(outDir, name));
  }

  const entries = Object.fromEntries(
    [...jobs].sort((a, b) => a.key.localeCompare(b.key)).map((j) => [j.key, j.file])
  );
  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify({ voice: config.voice, entries }, null, 1) + '\n'
  );
  const bytes = [...keep].reduce((n, f) => n + fs.statSync(path.join(outDir, f)).size, 0);
  console.log(`Done: ${keep.size} clips, ${(bytes / 1024 / 1024).toFixed(1)} MB in public/voice/`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

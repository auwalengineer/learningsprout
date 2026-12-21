/// <reference types="node" />
/**
 * Renders the same sample lines in each candidate voice into scripts/voice/out/audition/ so a
 * grown-up can pick Ollie's voice. Put the winner in config.json as "voice".
 *
 *   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=... npm run voice:audition
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { azureCredentials, synthesize } from './azure';
import { buildSsml } from './ssml';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'out/audition');
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8')) as {
  candidates: string[];
};

export const AUDITION_LINES = [
  'buh', // a letter sound
  'Rabbit', // a word
  'Awesome! You spelled CAT!', // praise
  'Tap the letter that says kuh, as in Cat!', // an instruction
  'S says sss', // a hissed sound
  'A says ah', // a short vowel
];

async function main() {
  const creds = azureCredentials();
  fs.mkdirSync(outDir, { recursive: true });
  for (const voice of config.candidates) {
    for (const [i, line] of AUDITION_LINES.entries()) {
      const file = path.join(outDir, `${voice}-${i + 1}.mp3`);
      fs.writeFileSync(file, await synthesize(buildSsml(line, voice), creds));
      console.log(`${path.relative(process.cwd(), file)}  "${line}"`);
    }
  }
  console.log('\nListen, then set "voice" in scripts/voice/config.json and run npm run voice:generate.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

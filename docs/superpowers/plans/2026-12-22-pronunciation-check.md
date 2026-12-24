# Pronunciation Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A child's spoken word is scored by Azure pronunciation assessment. Ollie praises a pass, or names the weakest sound and lights up its letter, and every attempt is saved on the child's profile.

**Architecture:**
- The app records ~3 s of 16 kHz WAV in the browser or WebView and POSTs it to an Azure Function, `POST /api/assess?text=WORD`.
- The function calls Azure's short-audio STT endpoint with a `Pronunciation-Assessment` header and returns trimmed per-phoneme scores.
- Judging (pass threshold, mapping the weak phoneme to a grapheme) happens in the app.
- When there's no server, a failure or no microphone, the app falls back to today's behavior.

**Tech Stack:** React 19, Vite, Vitest. Azure Functions v4 (Node 20, TypeScript, `@azure/functions`). Web Audio API. Firestore.

**Spec:** `docs/superpowers/specs/2026-12-22-pronunciation-check-design.md`

## Global Constraints
- The Azure key lives only in the function's app settings (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`). It never appears in `src/` or the APK.
- The app finds the function at `import.meta.env.VITE_ASSESS_URL`. When it's unset, scoring is off and behavior is exactly as today.
- Audio: WAV, PCM 16-bit, 16 kHz, mono. Recording stops 0.8 s after speech ends, or at 4 s at most. The function rejects bodies over 200 KB and `text` that isn't 1–20 letters (`/^[A-Za-z]{1,20}$/`).
- Azure request: `language=en-US&format=detailed`. Assessment JSON `{ReferenceText, GradingSystem:"HundredMark", Granularity:"Phoneme", PhonemeAlphabet:"IPA"}`, base64-encoded in the `Pronunciation-Assessment` header.
- Pass thresholds on word accuracy: Gentle is 60 (the default), Normal is 75.
- Scoring requests time out after 8 s.
- Rate limit: 30 requests per minute per IP, best-effort and in memory.
- CORS allows `https://localhost` (Capacitor) plus the origins in the app setting `ALLOWED_ORIGINS` (comma-separated).
- Firestore: changes to `firestore.rules`, `firebase-blueprint.json` and `src/types.ts` land in the same task. The new family field `speechCheck` is **optional**, so existing family docs stay valid.
- Spoken text goes only through `src/data/voiceLines.ts`. New lines get clips with `npm run voice:generate`.

## Review Focus
1. **The child stays silent, or the mic picks up only room noise.** Expect the `sayItLine` prompt, no 🤔, and no attempt saved. Test: Task 5, `judgeAttempt` with `recognized: ''`, returns `{ kind: 'silent' }`.
2. **Azure returns a phoneme list that doesn't line up with the expected graphemes** (an extra or missing phoneme). Expect alignment to still pick a grapheme from the checked range and not to crash. Test: Task 5, `alignGraphemes` with one phoneme too many and one too few.
3. **The microphone permission is denied, or `getUserMedia` is missing (old WebView).** Expect the 👍 to show at once and nothing to hang. Test: Task 3, `recordUtterance` rejects with `'mic-unavailable'`.
4. **The function returns 429 or 5xx, or the phone is offline.** Expect a fallback for this attempt and no error shown to the child. Test: Task 4, `assessPronunciation` resolves `'unavailable'` for 429, 500, network error and timeout.
5. **The child taps 🎤 twice quickly, or leaves the screen mid-recording.** Expect the first recording to stop, the mic to be released, and no state update after unmount. Test: Task 7, SpeakRepeatBox unmount during recording calls the recorder's `stop()`.

---

### Task 1: Assess function (pure logic + handler)

**Files:**
- Create: `server/package.json` (deps `@azure/functions@^4`, dev `typescript`, scripts `build`, `start: func start`), `server/host.json`, `server/tsconfig.json`, `server/local.settings.example.json`, `server/README.md` (deploy commands; see Step 6)
- Create: `server/src/assess.ts` (pure, no `@azure/functions` import), `server/src/functions/assessHttp.ts` (registers `app.http('assess', { methods: ['POST','OPTIONS'], authLevel: 'anonymous', route: 'assess' })`)
- Test: `server/src/assess.test.ts`
- Modify: `vitest.config.ts` (include `server/**/*.test.ts`), root `tsconfig.json` (`exclude` add `server`, since it has its own)

**Interfaces:**
- Produces (also copied by Task 4 as the client's response type):
  ```ts
  export interface AssessResponse {
    recognized: string;
    accuracy: number; // word accuracy 0-100
    words: { word: string; accuracy: number; phonemes: { ipa: string; accuracy: number }[] }[];
  }
  export function validateRequest(text: string | null, bodyBytes: number): string | null; // error message or null
  export function buildAzureRequest(text: string, region: string, key: string): { url: string; headers: Record<string, string> };
  export function trimAzureResult(json: unknown): AssessResponse; // recognized '' when RecognitionStatus != 'Success'
  export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string>;
  export function allowRequest(ip: string, now: number): boolean; // 30/min sliding window
  ```

- [ ] **Step 1: Write failing tests** in `server/src/assess.test.ts`:
  - `validateRequest('cat', 1000)` → `null`; `('ca t', 1000)`, `('', 1000)`, `(null, 1000)` and `('a'.repeat(21), 1000)` → an error string; `('cat', 200 * 1024 + 1)` → an error string.
  - `buildAzureRequest('Cat','eastus','k')`:
    - `url` is `https://eastus.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;
    - headers include `Ocp-Apim-Subscription-Key: 'k'` and `Content-Type: 'audio/wav; codecs=audio/pcm; samplerate=16000'`;
    - `JSON.parse(atob(headers['Pronunciation-Assessment']))` equals `{ReferenceText:'Cat', GradingSystem:'HundredMark', Granularity:'Phoneme', PhonemeAlphabet:'IPA'}`.
  - `trimAzureResult` on this fixture (a real Azure detailed-response shape):
    ```json
    {"RecognitionStatus":"Success","DisplayText":"Cat.","NBest":[{"Lexical":"cat","PronunciationAssessment":{"AccuracyScore":71},"Words":[{"Word":"cat","PronunciationAssessment":{"AccuracyScore":71},"Phonemes":[{"Phoneme":"k","PronunciationAssessment":{"AccuracyScore":35}},{"Phoneme":"æ","PronunciationAssessment":{"AccuracyScore":90}},{"Phoneme":"t","PronunciationAssessment":{"AccuracyScore":88}}]}]}]}
    ```
    returns `{recognized:'cat', accuracy:71, words:[{word:'cat', accuracy:71, phonemes:[{ipa:'k',accuracy:35},{ipa:'æ',accuracy:90},{ipa:'t',accuracy:88}]}]}`. With `{"RecognitionStatus":"NoMatch"}` it returns `{recognized:'', accuracy:0, words:[]}`.
  - `corsHeaders('https://localhost', [])` has `Access-Control-Allow-Origin: 'https://localhost'`; `corsHeaders('https://evil.test', ['https://app.test'])` has no `Access-Control-Allow-Origin`.
  - `allowRequest`: 30 calls at `now=0` → true, the 31st → false, a call at `now=60_001` → true.
- [ ] **Step 2:** Run `npx vitest run server`. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement `server/src/assess.ts`.** Then implement the handler `assessHttp.ts`:
  - OPTIONS → 204 with CORS headers.
  - POST: `allowRequest(ip)` else 429. `validateRequest` else 400. `fetch` to Azure with the body bytes. On a non-OK Azure response, pass its status through (429 stays 429, everything else becomes 502). Success → 200 JSON `trimAzureResult`.
  - The IP comes from `x-forwarded-for` (first entry).
- [ ] **Step 4:** Run `npx vitest run server`. Expected: PASS. Then `cd server && npm install && npm run build`. Expected: no TS errors.
- [ ] **Step 5: Real round trip from this session.**
  - Needs `eastus.stt.speech.microsoft.com` allowed. Propose it with `update_environment` on the `learningsprout` environment, and have the user add that host to the existing Azure network secret's "Allowed websites".
  - Make a WAV of Jenny saying "cat": `ffmpeg -i public/voice/<cat clip> -ar 16000 -ac 1 -c:a pcm_s16le /tmp/.../cat.wav`.
  - Run a tiny tsx script that calls `buildAzureRequest` + `fetch` + `trimAzureResult` with `NODE_USE_ENV_PROXY=1` and a placeholder key.
  - Expected: `accuracy` ≥ 80 for `Cat`, and lower for reference `Bat`. Record the actual IPA symbols Azure returns for `cat`, `ship`, `tree`, `box` in the commit message; Task 5's table must match them.
- [ ] **Step 6: Write `server/README.md`**, with exactly the parent's deploy steps:
  1. Install the Azure CLI and Functions Core Tools v4.
  2. `az login`.
  3. `az group create -n phonics -l eastus` (skip it if the group exists).
  4. `az storage account create -n <unique> -g phonics -l eastus --sku Standard_LRS`.
  5. `az functionapp create -n <app-name> -g phonics --storage-account <unique> --consumption-plan-location eastus --runtime node --runtime-version 20 --functions-version 4`.
  6. `az functionapp config appsettings set -n <app-name> -g phonics --settings AZURE_SPEECH_KEY=<KEY 1> AZURE_SPEECH_REGION=eastus ALLOWED_ORIGINS=<pwa origin>`.
  7. `cd server && npm install && npm run build && func azure functionapp publish <app-name>`.
  8. Put `VITE_ASSESS_URL=https://<app-name>.azurewebsites.net/api/assess` in `.env.local`, then rebuild the app or APK.
- [ ] **Step 7: Commit:** `git add server vitest.config.ts tsconfig.json && git commit -m "Add the pronunciation assess function"`

### Task 2: Grapheme data and "Listen:" lines

**Files:**
- Modify: `src/types.ts` (`JoinStrokePair.sampleGraphemes: string[]`), `src/data/curriculum.ts` (fill it: cab `['c','a','b']`, cat `['c','a','t']`, chat `['ch','a','t']`, ship `['sh','i','p']`, thumb `['th','u','mb']`, bee `['b','ee']`, pin `['p','i','n']`, moon `['m','oo','n']`)
- Modify: `src/data/voiceLines.ts` (new helper; `GRAPHEME_SOUNDS` add `mb: 'muh'`), `scripts/voice/lines.ts`, `scripts/voice/voice.test.ts`

**Interfaces:**
- Produces: `listenSoundLine(sound: string, word: string): string` → `` `Listen: ${sound}... ${word}!` ``.

- [ ] **Step 1: Failing test** in `scripts/voice/voice.test.ts`, `it('covers the Listen line for every checked sound')`. For every `WORD_CURRICULUM` word and every grapheme: `has(listenSoundLine(graphemeSound(g), w.word))`. For every letter: `has(listenSoundLine(l.soundCue, l.exampleWord))`. For every Join pair and each of its `sampleGraphemes`: `has(listenSoundLine(graphemeSound(g), pair.sampleWord))`.
- [ ] **Step 2:** Run `npx vitest run scripts`. Expected: FAIL.
- [ ] **Step 3:** Add the helper, the data and the inventory loops.
- [ ] **Step 4:** Run `npx vitest run scripts` (PASS). Then `NODE_USE_ENV_PROXY=1 AZURE_SPEECH_KEY=placeholder AZURE_SPEECH_REGION=eastus npm run voice:generate`. Expected: about 150 new clips rendered.
- [ ] **Step 5: Commit** `src scripts public/voice` with the message "Add Ollie's Listen lines for pronunciation feedback".

### Task 3: Recorder

**Files:**
- Create: `src/utils/recorder.ts`
- Test: `src/utils/recorder.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array;
  export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer; // PCM16 mono
  export interface Recording { stop: () => void; result: Promise<ArrayBuffer | null> } // null = no speech heard
  export function recordUtterance(opts?: { maxMs?: number; silenceMs?: number }): Recording;
  // result rejects with Error('mic-unavailable') when getUserMedia is missing or denied
  ```

- [ ] **Step 1: Failing tests:**
  - `downsample` of 48 000 samples at 48 kHz to 16 kHz has length 16 000.
  - `encodeWav(new Float32Array(160), 16000)`: byteLength 44+320; bytes 0–3 are `RIFF` and 8–11 are `WAVE`; the sample rate at offset 24 is 16000; bits per sample at offset 34 is 16; a sample of 1.0 encodes as 32767 and -1.0 as -32768.
  - With `navigator.mediaDevices` undefined, `recordUtterance().result` rejects with message `'mic-unavailable'`.
- [ ] **Step 2:** Run `npx vitest run src/utils/recorder.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})`, then an `AudioContext` and a `ScriptProcessorNode(4096,1,1)` collecting Float32 chunks. AudioWorklet isn't needed for a 4 s clip.
  - Speech detection: a chunk's RMS > 0.02 marks speech. Stop when speech has been seen and then `silenceMs` (800) passes below the threshold, or at `maxMs` (4000).
  - If no speech was ever seen, resolve `null`.
  - Always stop the tracks and close the context.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Commit:** "Record a spoken word as 16 kHz WAV".

### Task 4: Assess client

**Files:**
- Create: `src/utils/pronunciation.ts` (client half only in this task)
- Test: `src/utils/pronunciation.test.ts`
- Modify: `.env.example` (add `VITE_ASSESS_URL=`), `src/vite-env.d.ts` or an existing env typing (`VITE_ASSESS_URL?: string`)

**Interfaces:**
- Consumes: the `AssessResponse` shape from Task 1, redeclared in `src/utils/pronunciation.ts`. Don't import from `server/`.
- Produces: `isAssessConfigured(): boolean`, and `assessPronunciation(wav: ArrayBuffer, text: string, opts?: { url?: string; timeoutMs?: number }): Promise<AssessResponse | 'unavailable'>`.

- [ ] **Step 1: Failing tests** with `fetch` stubbed:
  - 200 JSON → the parsed object.
  - The request is a POST to `${url}?text=Cat` with `Content-Type: audio/wav`.
  - 429, 500, rejected fetch, and a fetch that never resolves (using fake timers, `timeoutMs: 8000`) each → `'unavailable'`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement it with `AbortController`; the default url is `import.meta.env.VITE_ASSESS_URL`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit:** "Send recordings to the assess function".

### Task 5: Judging and pointing at the sound

**Files:**
- Modify: `src/utils/pronunciation.ts`
- Test: `src/utils/pronunciation.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type SpeechCheckLevel = 'gentle' | 'normal';
  export const PASS_THRESHOLD: Record<SpeechCheckLevel, number> = { gentle: 60, normal: 75 };
  export interface SpeechTarget { word: string; graphemes: string[]; check: 'all' | 'first' | 'last'; source: 'letter' | 'word' | 'join' | 'quiz' }
  export function targetForWord(w: WordItem, source: 'word' | 'quiz'): SpeechTarget;
  export function targetForLetter(l: PhonicsLetter): SpeechTarget; // word = exampleWord; graphemes = [l.lowercase]; check 'first', but 'last' for X
  export function targetForJoin(p: JoinStrokePair): SpeechTarget;
  export const GRAPHEME_IPA: Record<string, string[]>; // e.g. c:['k'], sh:['ʃ'], tr:['t','ɹ'], ee:['i'], le:['ə','l'], x:['k','s']
  export function alignGraphemes(target: SpeechTarget, phonemes: { ipa: string; accuracy: number }[]): number[]; // score per grapheme
  export type Judgement =
    | { kind: 'silent' }
    | { kind: 'pass'; accuracy: number }
    | { kind: 'miss'; accuracy: number; weakIndex: number; weakGrapheme: string };
  export function judgeAttempt(res: AssessResponse, target: SpeechTarget, level: SpeechCheckLevel): Judgement;
  ```

- [ ] **Step 1: Failing tests:**
  - `alignGraphemes` for `cat` with the Task 1 fixture phonemes → `[35, 90, 88]`.
  - For `TREE` (`['tr','ee']`) with phonemes t 80, ɹ 40, i 90 → `[40, 90]`, since a grapheme takes the min of its phonemes.
  - Phoneme count off by one each way (Review Focus 2) → an array of length `graphemes.length` with every entry a number.
  - `judgeAttempt`:
    - `recognized:''` → `silent`;
    - accuracy 65 gentle → `pass`; accuracy 65 normal → `miss`;
    - a `cat` miss with the fixture → `weakGrapheme 'c'`, `weakIndex 0`;
    - `targetForLetter(X)` (Box) → weak index is the last grapheme `x`;
    - `targetForLetter(A)` (Apple), check 'first' → `weakIndex 0` even if a later phoneme is lower.
  - Use the IPA symbols recorded in Task 1 Step 5 in `GRAPHEME_IPA`.
  - `targetForLetter` derives the example word's graphemes as `[l.lowercase, ...rest]` only for the checked position; `alignGraphemes` maps the first (or last) grapheme to the first (or last) N phonemes, where N = `GRAPHEME_IPA[g].length`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Alignment walks graphemes in order and takes `GRAPHEME_IPA[g].length` phonemes each. Leftover phonemes are ignored; missing phonemes score 0.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5: Commit:** "Judge a spoken word and find its weakest sound".

### Task 6: Speaking-check setting and saved attempts

**Files:**
- Modify: `src/types.ts` (`FamilyAccount.speechCheck?: 'gentle' | 'normal'`; new `SpeechAttempt { id; profileId; ownerId; target: string; accuracy: number; weakGrapheme: string | null; passed: boolean; source: 'letter'|'word'|'join'|'quiz'; createdAt }`)
- Modify: `firestore.rules`:
  - `isValidFamily`: `speechCheck` is in `hasOnly` but not in `hasAll`, and when present is in `['gentle','normal']`;
  - the family update `affectedKeys` adds `speechCheck`;
  - a new `match /speechAttempts/{attemptId}` under profiles, mirroring `quizResults`: exact keys, `target` 1–20 chars, `accuracy` 0–100, `weakGrapheme` null or 1–3 chars, `source` in the list, `createdAt == request.time`, update and delete false.
- Modify: `firebase-blueprint.json` (the same fields), `security_spec.md` (a line for the new collection)
- Modify: `src/context/FamilyContext.tsx`:
  - `updateFamilyPrefs` input gains `speechCheck`;
  - new `recordSpeechAttempt(a: Omit<SpeechAttempt,'id'|'profileId'|'ownerId'|'createdAt'>): Promise<void>`. Signed-in, it writes to Firestore with `serverTimestamp()`. As a guest, it keeps the last 200 per profile in localStorage under `phonics.speechAttempts.<profileId>`.
- Modify: `src/components/ParentArea.tsx` (a two-button "Speaking check: Gentle / Normal" control beside voice speed; default gentle)
- Test: `src/context/FamilyContext.speech.test.tsx`, and extend `ParentArea`'s test if one exists, else add a case in `src/AppShell.test.tsx`

- [ ] **Step 1: Failing tests:**
  - Guest `recordSpeechAttempt` ×201 → localStorage holds 200, with the newest last.
  - `familyPrefs.speechCheck` defaults to `'gentle'` when absent.
  - In the parent area, tapping Normal calls `updateFamilyPrefs` with `speechCheck: 'normal'`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the context, the UI and the rules.
- [ ] **Step 4:** Run `npx vitest run` and `npx eslint firestore.rules`. Expected: both pass.
- [ ] **Step 5: Commit:** "Save speaking attempts and add the speaking-check setting".

### Task 7: SpeakRepeatBox uses scoring

**Files:**
- Modify: `src/components/SpeakRepeatBox.tsx`
- Modify the callers to pass a target:
  - `StagesView.tsx`: letter → `targetForLetter(activeLetter)`; spelling → `targetForWord(currentWord,'word')`;
  - `JoinAlphabetsView.tsx`: `targetForJoin(activePair)`;
  - `QuizArenaView.tsx`: `targetForWord(word,'quiz')`. The quiz target is a word string, so look the `WordItem` up in `WORD_CURRICULUM` by `word`.
- Test: `src/components/SpeakRepeatBox.test.tsx` (new), plus keep `StagesView.lesson.test.tsx` passing

**Interfaces:**
- Consumes: `recordUtterance` (Task 3); `isAssessConfigured`, `assessPronunciation`, `judgeAttempt`, `SpeechTarget` (Tasks 4–5); `useFamily().recordSpeechAttempt` and `familyPrefs.speechCheck` (Task 6); `listenSoundLine`, `graphemeSound` (Task 2).
- Produces: the prop `speechTarget?: SpeechTarget`. Without it, or when `!isAssessConfigured()`, the box behaves exactly as today.

- [ ] **Step 1: Failing tests**, with recorder and assess mocked:
  - Pass → 😄, `speak(greatSayingLine(word))`, `onSuccess` called, attempt saved with `passed:true`.
  - Miss on `cat` → 🤔, `speak(listenSoundLine('kuh','Cat'))`, tiles `C A T` rendered with the `C` tile marked `data-weak="true"`, the 👍 shown, attempt saved with `weakGrapheme:'c'`.
  - Silent (the recorder resolves null) → `speak(sayItLine(word))` and no attempt saved.
  - Assess `'unavailable'` → falls back to `startSpeechListener` when supported, else 👍.
  - Recorder rejects `'mic-unavailable'` → 👍 status `unavailable`.
  - Unmount while recording → the recording's `stop` is called (Review Focus 5).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The weak-sound tiles: one tile per grapheme of `speechTarget.word`'s graphemes. For letter targets, show the example word's letters and highlight the first (or last) letter.
  - The weak tile gets `ring-4 ring-amber-400 animate-pulse` and `data-weak="true"`.
- [ ] **Step 4:** Run `npx vitest run` and `npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5: Commit:** "Score speaking practice and point at the weak sound".

### Task 8: Verify end to end

- [ ] **Step 1:** `npx tsc --noEmit && npx vitest run && npx vite build`. Expected: all pass.
- [ ] **Step 2: Browser check.** Run the function locally (`cd server && func start` if Core Tools can be installed here; otherwise a small Node wrapper around `assess.ts` on port 7071).
  - Build the app with `VITE_ASSESS_URL=http://localhost:7071/api/assess`.
  - In Playwright Chromium, use `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<cat.wav>`. On a spelling lesson for CAT, tap 🎤 and expect 😄.
  - With a `bat.wav` fake capture, expect 🤔 and the C tile glowing.
- [ ] **Step 3:** Update CLAUDE.md (a short "Pronunciation check" bullet: the function lives in `server/`, `VITE_ASSESS_URL`, deploy steps in `server/README.md`), then commit and push.

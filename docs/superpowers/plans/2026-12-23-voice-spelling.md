# Voice Spelling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the Stage 3–5 spelling studio, the child spells the word out loud with letter names; Ollie fills the slots, praises a right spelling, or lights the wrong letter and spells it correctly.

**Architecture:** The existing assess function gets `mode=spell`: the reference text becomes the spaced letters (`C A T`) with Azure miscue detection, and each word in the answer carries its `errorType`. The app records with longer pauses allowed, judges per letter in a new `src/utils/spelling.ts`, and a new `VoiceSpellBox` drives the studio, falling back to today's tiles.

**Tech Stack:** React 19, Vite, Vitest, Azure Functions v4 (Node 22), Firestore.

**Spec:** `docs/superpowers/specs/2026-12-23-voice-spelling-design.md`

## Global Constraints
- Letter names only. Reference text: the word's letters, uppercase, single spaces (`CAT` → `C A T`). `EnableMiscue: true` only for `mode=spell`.
- Without `mode`, the function behaves exactly as now.
- Function body limit: 320 KB (`320 * 1024`) for all modes. `text` stays `/^[A-Za-z]{1,20}$/`.
- Recording for spelling: `silenceMs` 1500; `maxMs` = min(2000 + 1200 × letters, 8000).
- Letter threshold: Gentle 50, Normal 65 (starting values; Task 5 checks them against real Azure answers).
- Pass = every letter ok and no insertion. Weak letter = first non-ok letter.
- Rewards on a voice pass are exactly the tile ones: `recordProgress({ starsDelta: 2, xpDelta: 20, completedLessonId: word.id, masteredWord: word.word, ... })` as `handlePlaceTile` does today.
- Tiles appear after 2 misses on the same word, and replace the mic whenever scoring is not configured, the mic is unavailable, or scoring answers `'unavailable'`.
- Saved attempt: `source: 'spell'`, `target` = word, `weakGrapheme` = first wrong letter lowercase or null, `accuracy` = lowest letter score (missing = 0). Silent attempts are not saved.
- Firestore: `firestore.rules`, `firebase-blueprint.json`, `src/types.ts`, `security_spec.md` change in the same task.
- New spoken text only through `src/data/voiceLines.ts`, with clips generated.

## Review Focus
1. **The child says the letters with long gaps ("C … … A … T").** Expect recording to continue through pauses up to 1.5 s and the spelling judged whole. Test: Task 2, `spellRecordingLimits('CAT')` returns `{ silenceMs: 1500, maxMs: 5600 }`, and 5-letter words cap at 8000.
2. **The child skips a letter, or says an extra one.** Expect the missing letter's slot lit, or for an extra letter the slot after which it was said (last slot if at the end), and a miss. Test: Task 2, `judgeSpelling` with an `Omission` and with an `Insertion`.
3. **The child says the word instead of spelling it ("cat").** Expect a miss, not a pass and not a crash. Test: Task 2, `judgeSpelling` on a response whose words don't match the letter count still returns one status per letter.
4. **Scoring is unavailable mid-lesson (offline, quota).** Expect the tiles to appear at once and still award the same stars. Test: Task 4, `VoiceSpellBox` shows tiles after `'unavailable'`.
5. **The child moves to the next word mid-recording, or leaves the lesson.** Expect the recording stopped and no late result applied to the new word. Test: Task 4, changing `word` while recording calls the recorder's `stop()` and ignores the late result.

---

### Task 1: Spell mode in the assess function

**Files:**
- Modify: `server/src/assess.ts`, `server/src/functions/assessHttp.ts`, `server/README.md`
- Test: `server/src/assess.test.ts`

**Interfaces:**
- Produces: `buildAzureRequest(text: string, region: string, key: string, mode?: 'word' | 'spell')`; `AssessResponse.words[].errorType?: string`; `MAX_BODY_BYTES = 320 * 1024`; query parameter `mode=spell`.

- [ ] **Step 1: Write the failing tests** in `server/src/assess.test.ts`:
  - `buildAzureRequest('cat', 'eastus', 'k', 'spell')`: decoding the `Pronunciation-Assessment` header gives `ReferenceText: 'C A T'` and `EnableMiscue: true`; with no mode, `ReferenceText: 'cat'` and no `EnableMiscue` key.
  - `trimAzureResult` passes `Words[].PronunciationAssessment.ErrorType` through as `errorType` (`'Omission'` on an omitted word with no phonemes); absent → `errorType` omitted.
  - `validateRequest('cat', 300 * 1024)` is `null`; `validateRequest('cat', 321 * 1024)` is an error.
- [ ] **Step 2:** Run `npx vitest run server`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The handler reads `req.query.get('mode') === 'spell' ? 'spell' : 'word'` and passes it on. Update the size error text to "320 KB" and the README (request shape, `mode=spell`, redeploy with `bash server/deploy.sh`).
- [ ] **Step 4:** Run `npx vitest run server && (cd server && npm run build)`. Expected: PASS and a clean build.
- [ ] **Step 5: Commit** "Add a spelling mode to the assess function".

### Task 2: Spelling client and judging

**Files:**
- Modify: `src/utils/pronunciation.ts` (client option and response type only)
- Create: `src/utils/spelling.ts`
- Test: `src/utils/spelling.test.ts`, `src/utils/pronunciation.test.ts`

**Interfaces:**
- Consumes: Task 1's `errorType` and `mode=spell`.
- Produces:
  - `assessPronunciation(wav, text, opts: { url?; timeoutMs?; mode?: 'spell' })` appends `&mode=spell`.
  - `AssessResponse.words[].errorType?: string`.
  - In `spelling.ts`: `LETTER_THRESHOLD: Record<SpeechCheckLevel, number>` = `{ gentle: 50, normal: 65 }`; `spellRecordingLimits(word: string): { silenceMs: number; maxMs: number }`; `type SpellStatus = 'ok' | 'wrong' | 'missing'`; `interface SpellLetter { letter: string; status: SpellStatus; accuracy: number }`; `type SpellJudgement = { kind: 'silent' } | { kind: 'pass'; letters: SpellLetter[] } | { kind: 'miss'; letters: SpellLetter[]; weakIndex: number; weakLetter: string; accuracy: number }`; `judgeSpelling(res: AssessResponse, word: string, level: SpeechCheckLevel): SpellJudgement`.

- [ ] **Step 1: Write the failing tests.**
  - `assessPronunciation(wav, 'CAT', { url, mode: 'spell' })` calls `${url}?text=CAT&mode=spell`.
  - `spellRecordingLimits('CAT')` → `{ silenceMs: 1500, maxMs: 5600 }`; `('APPLE')` → `{ silenceMs: 1500, maxMs: 8000 }`.
  - `judgeSpelling`, with words `C`/`A`/`T` (`errorType` `'None'`):
    - all at 90 → `pass`, every letter `ok`;
    - `A` at 40 on gentle → `miss`, `weakIndex: 1`, `weakLetter: 'A'`, `letters[1].status: 'wrong'`; `A` at 55 passes gentle and misses normal;
    - `A` as `Omission` → `letters[1]` `{ status: 'missing', accuracy: 0 }`, `miss`, `weakIndex: 1`;
    - an extra `S` with `errorType: 'Insertion'` after `T` → `miss`, all three letters `ok`, `weakIndex: 2`; an insertion between `C` and `A` → `weakIndex: 0`;
    - `recognized: ''` → `{ kind: 'silent' }`;
    - one word `cat` at 95 (the child said the word) → `miss` with three letters, `letters[1]` and `letters[2]` `missing`.
  - `accuracy` on a miss is the lowest letter score.
- [ ] **Step 2:** Run `npx vitest run src/utils`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.** Alignment walks Azure's words in order: an `Insertion` is not a letter (it marks the slot of the last aligned letter, or slot 0 if none); every other word takes the next letter; `Omission` → `missing`; a word whose text is not that letter (case-insensitive), or below `LETTER_THRESHOLD`, → `wrong`; letters left over → `missing`.
- [ ] **Step 4:** Run `npx vitest run src/utils && npx tsc --noEmit`. Expected: PASS, lint clean.
- [ ] **Step 5: Commit** "Judge a spoken spelling letter by letter".

### Task 3: Saved spelling attempts and spoken lines

**Files:**
- Modify: `src/types.ts`, `firestore.rules`, `firebase-blueprint.json`, `security_spec.md`, `src/data/voiceLines.ts`, `scripts/voice/lines.ts`, `public/voice/*`
- Test: `src/utils/speechAttempts.test.ts`, `scripts/voice/voice.test.ts`

**Interfaces:**
- Produces: `SpeechAttemptInput.source` includes `'spell'`; `spellItLine(word: string): string` → `"Spell CAT!"`; `almostSpellLine(word: string): string` → `"Almost! C, A, T."`.

- [ ] **Step 1: Write the failing tests:** `sanitizeAttempt({ ..., source: 'spell' })` keeps `'spell'`; `spellItLine('CAT') === 'Spell CAT!'`; `almostSpellLine('CAT') === 'Almost! C, A, T.'`; `buildVoiceLines()` contains both lines for every `WORD_CURRICULUM` word.
- [ ] **Step 2:** Run `npx vitest run src/utils scripts`. Expected: FAIL.
- [ ] **Step 3: Implement**, adding `'spell'` to the rules' `source in [...]`, the blueprint enum and the security spec line.
- [ ] **Step 4:** Run `npx vitest run && npx tsc --noEmit && npx eslint firestore.rules`. Then `NODE_USE_ENV_PROXY=1 AZURE_SPEECH_KEY=placeholder AZURE_SPEECH_REGION=eastus npm run voice:generate`. Expected: PASS, and about 52 new clips (2 per word) rendered.
- [ ] **Step 5: Commit** "Save spelling attempts and add the spelling lines".

### Task 4: VoiceSpellBox in the spelling studio

**Files:**
- Create: `src/components/VoiceSpellBox.tsx`
- Modify: `src/components/StagesView.tsx`
- Test: `src/components/VoiceSpellBox.test.tsx`, `src/components/StagesView.lesson.test.tsx` (still passes)

**Interfaces:**
- Consumes: `recordUtterance(opts)`, `assessPronunciation(..., { mode: 'spell' })`, `isAssessConfigured()`, `judgeSpelling`, `spellRecordingLimits`, `speechCheckLevel`, `recordSpeechAttempt`, `spellItLine`, `almostSpellLine`, `spelledWordLine`.
- Produces: `VoiceSpellBox` props `{ word: WordItem; onSpelled: () => void; onNeedTiles: () => void }`. `StagesView` renders it above the slots when `isAssessConfigured()`, shows the tiles only after `onNeedTiles`, and reuses its existing completion code for `onSpelled`.

- [ ] **Step 1: Write the failing tests** (recorder, scoring and family context mocked as in `SpeakRepeatBox.test.tsx`):
  - On mount it speaks `spellItLine('CAT')`, and the 🔊 button (`aria-label="Listen"`) speaks it again.
  - Tapping 🎤 (`aria-label="Spell it"`) records with `spellRecordingLimits('CAT')` and posts with `mode: 'spell'`.
  - Pass → slot texts `C`,`A`,`T`, `onSpelled` called once, an attempt saved `{ target: 'CAT', source: 'spell', passed: true, weakGrapheme: null }`.
  - Miss on `A` → 🤔, slot 1 has `data-weak="true"`, `speak(almostSpellLine('CAT'))`, an attempt saved with `weakGrapheme: 'a'`; a second miss calls `onNeedTiles`.
  - Silence → `speak(spellItLine('CAT'))`, nothing saved.
  - `'unavailable'` or mic rejection → `onNeedTiles` called at once.
  - Rerendering with another word mid-recording calls `stop()`, and a late result does not change the new word's slots.
- [ ] **Step 2:** Run `npx vitest run src/components/VoiceSpellBox.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse the attempt-token pattern from `SpeakRepeatBox`. Slots fill one by one (about 150 ms apart) from the judged letters. The miss counter resets when `word.id` changes.
- [ ] **Step 4:** Run `npx vitest run && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** "Spell words out loud in the spelling studio".

### Task 5: Verify with real Azure and ship

- [ ] **Step 1:** `npx tsc --noEmit && npx vitest run && npx vite build`. Expected: all pass.
- [ ] **Step 2:** Ask the user to redeploy (`bash server/deploy.sh`), then record Jenny spelling `C. A. T.`, `C. O. T.` (wrong letter), `C. T.` (skipped), `C. A. T. S.` (extra) and the word `cat`, and send them through the deployed function with `mode=spell`. Expected: the right spelling passes and each wrong one misses on the expected letter. Record Azure's letter scores; adjust `LETTER_THRESHOLD` if a right spelling scores under 65 or a wrong letter over 50, with a ledger ruling.
- [ ] **Step 3:** Browser check with Chromium's fake microphone on a production build: unlock Stage 3 by seeding the guest profile's stars in `localStorage`, spell CAT, expect 😄 and the next-word button; with the `C. O. T.` recording, expect 🤔 and slot 1 lit.
- [ ] **Step 4:** Update CLAUDE.md (one bullet: voice spelling, `mode=spell`, tiles fallback), rebuild the APK, commit and push.

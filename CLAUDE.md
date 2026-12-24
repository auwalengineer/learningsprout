# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

PhonicsSprout: a kids' phonics/spelling PWA (React 19 + Vite + Tailwind v4 + `motion`), backed by Firebase Auth (Google sign-in) and Firestore. It was scaffolded in Google AI Studio, which explains the `metadata.json`, `firebase-applet-config.json`, and the AI Studio comments in `vite.config.ts`.

## Commands

Bun is the package manager (`bun.lock`).

```bash
bun install
bun run dev        # Vite dev server on http://localhost:3000 (PWA service worker enabled in dev)
bun run build      # production build to dist/
bun run preview
bun run lint       # type-check only: tsc --noEmit
bun run test       # Vitest (src/**/*.test.ts(x) and scripts/**/*.test.ts)
npx eslint firestore.rules   # lints Firestore rules (@firebase/eslint-plugin-security-rules)
```

Vitest + Testing Library cover the components and utils. `firestore.rules.test.ts` holds only the "Dirty Dozen" adversarial cases as data, meant for a future `@firebase/rules-unit-testing` + emulator setup that isn't wired up yet.

## Architecture

- **Single-screen tab app.** `src/App.tsx` owns `activeTab` (`AppTab` in `src/types.ts`) and switches between the five view components in `src/components/` (Stages, Join ABC, Quiz, Games, Rewards). There is no router. Desktop uses a top nav bar; mobile uses a fixed bottom tab bar.
- **All state lives in `src/context/FamilyContext.tsx`** (`useFamily()`). It runs in two modes:
  - **Guest/local mode** (not signed in): profiles and family prefs are kept in `localStorage`.
  - **Signed-in mode**: it bootstraps `families/{uid}` plus a starter profile if missing, then subscribes to `families/{uid}/profiles` with `onSnapshot`.
  Views never write to Firestore directly. They call context actions, mainly `recordProgress(ProgressRewardInput)`, which computes stars/XP/stage unlocks/badges client-side, updates the profile, and optionally writes an immutable `quizResults` record.
- **Firestore data model**: `families/{uid}` → `profiles/{profileId}` → `quizResults/{resultId}`. Types are in `src/types.ts`, the JSON-schema blueprint is in `firebase-blueprint.json`, and the invariants are in `security_spec.md`.
- **Security rules are strict.** `firestore.rules` enforces exact key sets (no extra fields), `ownerId == auth.uid`, verified email, `createdAt`/`updatedAt == request.time` (always use `serverTimestamp()`), string length and array size caps (lessons ≤200, badges ≤50, words ≤300), and immutable quiz results. **When you add or rename a field on any document, update `firestore.rules`, `firebase-blueprint.json`, and `src/types.ts` together.** The clamping in `recordProgress` mirrors the rule bounds. `DRAFT_firestore.rules` is an earlier draft; `firestore.rules` is the live one.
- **Firestore errors** go through `handleFirestoreError` in `src/firebase.ts`, which throws a JSON-encoded error with auth context.
- **Curriculum is static data** in `src/data/curriculum.ts`: stages, alphabet/phonemes, letter-join stroke paths, word list, badges, and avatars.
- **Audio**: `src/utils/speech.ts` wraps the Web Speech API, for both TTS (`speak`, with a global voice rate taken from family prefs) and speech recognition (`startSpeechListener`, `doesTranscriptMatchTarget`). `src/utils/soundFx.ts` synthesizes UI sounds with WebAudio, so there are no audio files.
- **Recorded voice**: fixed lines play pre-generated neural-voice MP3s from `public/voice/` (looked up by normalized text in `public/voice/manifest.json`); anything else, or a failed clip, falls back to device TTS. Build spoken text only through `src/data/voiceLines.ts`, then run `npm run voice:generate` (needs `AZURE_SPEECH_KEY`/`AZURE_SPEECH_REGION` in your shell; `-- --dry-run` needs neither). Phonics sounds are mapped to IPA in `scripts/voice/phonemes.ts`; pick the voice with `npm run voice:audition` and `scripts/voice/config.json`.
- **Pronunciation check**: with `VITE_ASSESS_URL` set, `SpeakRepeatBox` records the child (`src/utils/recorder.ts`, 16 kHz WAV), posts it to the Azure Function in `server/` (Azure pronunciation assessment; the speech key lives only in the function's app settings), and judges the scores in the app (`src/utils/pronunciation.ts`: word accuracy Gentle 60 / Normal 75, and every sound at least 30 / 45, weakest sound mapped to its letter; sound counts per spelling were checked against real Azure answers). Attempts are saved to `profiles/{id}/speechAttempts`. Unset URL, no mic, or a failed request falls back to the device recognizer and the 👍. Deploy steps: `server/README.md`; server tests run in the root `bun run test`.
- **Voice spelling**: in the spelling studio (Stage 3 opens with sounds S A T P I N M D, then AT IN ON UP IT OX, from `SPELL_STARTERS`/`spellStageWords` in `curriculum.ts`), `VoiceSpellBox` takes the letter names out loud when `VITE_ASSESS_URL` is set and posts with `mode=spell`. `src/utils/spelling.ts` judges each letter (`LETTER_THRESHOLD` gentle 50 / normal 65, plus the `SOUND_FLOOR` per sound) and lets the function's unguided second listen (`heard`) overrule a pass when its letters differ. Two misses, no mic or no server switch that word to tiles. Attempts are saved with `source: 'spell'`.
- **Assets**: images are referenced by root-relative `/src/assets/images/...` URLs, not imports. A custom plugin in `vite.config.ts` copies `src/assets` into `dist/` so those URLs work in production. Do not remove it.
- `@` is aliased to the repo root (not `src/`).

## Environment

`.env.example` lists `GEMINI_API_KEY` and `APP_URL`, which AI Studio injects. `@google/genai` and `express` are dependencies, but nothing in `src/` uses them yet. Setting `DISABLE_HMR=true` turns off HMR and file watching (AI Studio sets this).

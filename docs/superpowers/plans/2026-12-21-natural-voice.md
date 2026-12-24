# Natural Voice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fixed lines play pre-generated Azure neural MP3 clips. Dynamic lines, and any line that has no clip, fall back to device TTS.

**Spec:** `docs/superpowers/specs/2026-12-21-natural-voice-design.md`

## Global Constraints
- No API key in client or APK code. The scripts read `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` from the environment only.
- Clips go to `public/voice/<sha1(normalized+voice)>.mp3`. The manifest is `public/voice/manifest.json` as `{ voice, entries }`.
- Normalize: trim, collapse whitespace, lowercase.
- Playback rate: `activeVoiceRate / 0.88`, with `preservesPitch` true.
- A missing or empty manifest must leave behavior exactly as it is today.

## Review Focus
- A manifest fetch failure or a 404 leaves speak() on device TTS.
- A play() rejection, for example from autoplay policy, falls back to TTS in the same call.
- stopSpeaking() halts the clip as well as TTS.
- A queued clip waits for the current one instead of cutting it off.
- A muted app plays nothing and still calls onEnd.

### Task 1: Clip playback in speech.ts (TDD)
- Tests: normalizeVoiceText; a manifest hit plays the clip; a miss falls back; a play() rejection falls back; mute; queue vs flush; onEnd; stopSpeaking pauses the clip.
- Exports: `normalizeVoiceText(s)`, `loadVoiceManifest(url?)`, `setVoiceManifest(m|null)` (for tests).

### Task 2: Shared line templates
- New `src/data/voiceLines.ts` holds the fixed lines and template functions. Components import from it.

### Task 3: Scripts
- `scripts/voice/{lines,phonemes,ssml,generate,audition}.ts`, `config.json` and npm scripts. Add `scripts/voice/out/` to .gitignore.
- Inventory test: every curriculum letter and word is included, and the SSML escapes text and applies the phonemes.

### Task 4: Precache and verify
- Add `voice/**` mp3 and json to the workbox globPatterns. Then run lint, test and build.

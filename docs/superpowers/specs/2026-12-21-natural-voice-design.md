# Natural Voice for Ollie: Design

Sub-project 1 of 4 in the AI upgrade. The others are pronunciation checking, Claude as tutor, and AI games.

## Intent

Parents say Ollie's voice "doesn't sound real". Today every line comes from the device's built-in TTS: `@capacitor-community/text-to-speech` on Android and the Web Speech API on the web. Quality depends on the phone, and it is often robotic. Phonics makes this worse, because children copy the sound they hear. A muddy /b/ or a "buh-ee" for a short vowel teaches the wrong sound. The aim is a warm, clear, natural voice that says pure phonics sounds correctly, so a child can learn pronunciation by listening.

## Goals

- Every fixed line Ollie says plays from a high-quality neural voice recording: letters, phonics sounds, words, prompts, praise and hints.
- Phoneme sounds are pronounced correctly, for example /s/ as a hiss, not "ess" or "suh".
- It works offline once installed, on both the Android APK and the PWA.
- The global voice-speed setting (family prefs) still applies.
- No API key ships in the app or the APK.
- The parent picks the voice from a few samples before everything is generated.

## Non-goals

- Pronunciation checking (sub-project 2).
- Claude-generated speech or dynamic lessons (sub-project 3). Lines Claude writes later will need live TTS through a backend, which arrives with #3.
- Several selectable voices in the app. There is one voice, chosen once.
- Translating into other languages.

## Anti-goals

- A voice that is "natural" but says phonemes wrongly. Correct phonics beats polish.
- Lag before Ollie speaks. A tap must play at once, as it does now.
- Silence. If a clip is missing or fails, the device voice must still speak.
- An APK that grows huge (budget: under about 25 MB of audio).

## Constraints

- Stack: React 19 + Vite PWA, wrapped by Capacitor for Android. Audio must play inside the Android WebView.
- `speak()` in `src/utils/speech.ts` is the single choke point for all TTS. Every view calls it directly or through `speakPhonicsCue`, `speakLetterLesson`, `speakSpellWord`, `useSpeakOnce` or `PictureButton`.
- Mute (`isMuted`), queue semantics (`queue: true` adds, the default flushes), `onStart`/`onEnd` callbacks and `stopSpeaking()` must keep working, because the UI depends on them (for example the speaking animation and the auto-advance after a prompt).
- The user approved paid cloud services.

## Approaches

**A. Pre-record everything.** Generate every line ahead of time, including dynamic ones, by pre-recording names and number fragments and stitching them together. Fully offline and consistent. But names are open-ended, and stitched numbers sound choppy.

**B. Live cloud TTS for every line.** Call a TTS service at runtime through a backend proxy. It covers everything, but it needs a backend now, needs the network (no offline use), adds latency to every tap and costs money per play.

**C. Hybrid (chosen).** Pre-generate every fixed line with a neural cloud voice at build time and bundle the clips. Dynamic lines with names, counts or scores fall back to the device voice for now, and later move to live cloud TTS once the #3 backend exists. Fixed lines play instantly and offline, cost is a one-time generation, and no backend is needed yet.

The user picked **C**.

## Design

### Voice provider (my call)

Azure AI Speech neural TTS. Its SSML supports `<phoneme alphabet="ipa">` for exact phonics sounds and has prosody control, it offers a child voice (`en-US-AnaNeural`) as well as warm adult voices, and its free tier (0.5M characters a month) covers generating the whole curriculum several times over. The builder may swap in another provider with SSML phoneme support if Azure is blocked. The design doesn't depend on Azure-specific features beyond SSML.

### 1. Voice audition (first step)

A script, `scripts/voice/audition.ts`, renders the same 6 sample lines with 4 candidate voices into `scripts/voice/out/audition/`. The lines are one letter sound, one word, one praise line, one instruction, "s says sss" and a short-vowel sound. The candidates are `en-US-AnaNeural` (child), `en-US-JennyNeural`, `en-US-AriaNeural` and `en-GB-SoniaNeural`. The parent listens and picks one voice, which is stored in `scripts/voice/config.json`.

### 2. Line inventory

`scripts/voice/lines.ts` builds the full list of fixed lines by importing `src/data/curriculum.ts` and the same template functions the app uses, so the text is identical. To stop the app's wording and the script's text drifting apart, move the line templates (`Spell ${word}!`, `Pop the letter X, that says cue!`, `Correct! T!` and so on) out of the components into one module, `src/data/voiceLines.ts`. Components and the script both import from it.

The inventory covers:
- Letters A–Z, each letter's `soundCue`, onset/rime sounds, and `spokenHint`.
- Composite lines such as `speakPhonicsCue` and `speakLetterLesson` for every letter.
- Every word in the word list, plus `Spell W!`, `Awesome! You spelled W!` and `Fuel the rocket! Spell W!`.
- Game lines: `Pop the letter X, that says cue!`, `Correct! T!`, `Say T!` and `Almost! Try saying T.`
- Quiz `spokenPrompt`s, badge titles, `PictureButton` `spokenName`s and `OwlGuide`/`useSpeakOnce` lines.
- Static lines: "Trace from the green dot!", "Ask a grown-up!", "All pairs matched! Amazing memory!" and "Hello! This is how fast my voice sounds!"

### 3. Pronunciation overrides

`scripts/voice/phonemes.ts` maps a pure sound to SSML. For example, the `soundCue` for S becomes `<phoneme alphabet="ipa" ph="sː">s</phoneme>`, and short a becomes `/æ/`. Any line that contains an isolated phonics sound uses the override. The builder fills the table for all 26 letters plus any digraphs in the curriculum, and checks each by ear in the audition output.

### 4. Generation

`scripts/voice/generate.ts`:
- Reads `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` from the developer's environment, never from the repo.
- For each line it computes a key: the SHA-1 of the normalized text (trimmed, collapsed whitespace, lowercased) plus the voice name.
- It calls the Azure TTS REST endpoint with SSML and output format `audio-24khz-48kbitrate-mono-mp3`, and writes `public/voice/<key>.mp3`.
- It skips keys that already exist, so re-runs are cheap, and deletes orphaned files.
- It writes `public/voice/manifest.json` as `{ voice, entries: { "<normalized text>": "<key>.mp3" } }`.

The generated MP3s and the manifest are committed, so a normal `npm run build` needs no Azure key. Run it with `npm run voice:generate`.

Size check: about 600 lines at an average of 1.5 s and 48 kbps is roughly 5–6 MB.

### 5. Playback (`src/utils/speech.ts`)

- `loadVoiceManifest()` fetches `/voice/manifest.json` once at startup and caches it in memory.
- `speak(text, opts)` normalizes the text and looks it up. On a hit, it plays through a shared `HTMLAudioElement` with `playbackRate` set to the global rate (mapped from 0.6–1.3) and `preservesPitch = true`. It honours mute, flush versus queue (a small internal queue), `onStart`/`onEnd`, and `stopSpeaking()`. On a miss or a play error, it uses the existing native or Web Speech path unchanged.
- Pitch: recordings ignore the `pitch` option. That is acceptable because the neural voice is chosen for its natural pitch.
- The service worker precaches `/voice/**` (Workbox `globPatterns` in `vite.config.ts`), so clips work offline in the PWA. In the APK they ship inside the bundled web assets.
- Keep the clips under `public/voice/`, not `src/assets`, so Vite copies them as they are. This doesn't touch the custom `src/assets` copy plugin.

### 6. Dynamic lines (left to the builder)

Lines with names or numbers (`Hi ${name}! Let's play!`, `You have N stars!`, the quiz score summary) miss the manifest and use the device voice. The builder may split a line into a recorded part and a TTS part (for example a recorded "Quiz complete!" followed by the dynamic remainder) where it sounds better. Moving dynamic lines to live cloud TTS is deferred to sub-project 3.

### 7. Testing

- Vitest unit tests for:
  - text normalization and manifest lookup;
  - fallback on a miss and on a play error, using a fake `HTMLAudioElement`;
  - mute, flush versus queue, `onEnd` firing, and `stopSpeaking()` stopping the audio;
  - the inventory covering every curriculum letter and word (the script's line list against the manifest keys).
- Manual: the APK on a physical device plays clips offline in airplane mode, and the speed setting audibly changes the rate.

## What's left to the builder

- The exact IPA for each phoneme and digraph, tuned by ear.
- Whether to split dynamic lines into recorded and TTS parts.
- How to map the speed setting to `playbackRate`, as long as 0.88 ≈ 1.0× stays the natural default.
- Retry and backoff details in the generation script.

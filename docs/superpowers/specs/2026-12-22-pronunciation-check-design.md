# Pronunciation Check: Design

Sub-project 2 of 4 in the AI upgrade (1 natural voice, 2 pronunciation check, 3 Claude tutor and parent view, 4 AI games).

## Intent

When a child says a sound or word, Ollie should know whether it was said right — judged against the intended sounds, not a guess at what was said — and, when it wasn't, point at the sound that went wrong so the child can fix it. The parent reports that today's recognition doesn't understand their children's voices.

What exists today (`src/components/SpeakRepeatBox.tsx`, `startSpeechListener` in `src/utils/speech.ts`):

- On the **Android APK the microphone never listens**: the WebView has no `SpeechRecognition`, so the box goes straight to the 👍 "I said it" button.
- In a phone browser, Chrome's recognizer is a general adult dictation engine. It returns text, which is matched loosely against targets and aliases. It gives yes/no only, and mishears young children.

## Goals

- Score each attempt against the target word with Azure pronunciation assessment, down to each sound (phoneme).
- On a good attempt: 😄 and praise, as now.
- On a near miss: 🤔, then Ollie says the weakest sound and the word in Jenny's voice ("Listen: kuh… Cat!"), and that letter glows in the word.
- Works in the APK and the PWA.
- The Azure key never ships in the app.
- Every attempt is saved on the child's profile for the parent view (sub-project 3).

## Non-goals

- Parent dashboard, adaptive lessons, Claude feedback (sub-project 3).
- Scoring free speech or sentences. Targets are single words.
- Scoring pure isolated sounds ("sss"): Azure is unreliable on them (see Letters below).

## Anti-goals

- A child who said it right being told to try again. Being too strict is worse than too lenient for 3–6-year-olds, so the default is lenient and the 👍 stays.
- A practice screen that hangs or goes silent when offline or when the server is down.
- Surprise Azure bills.

## Approaches

**Scoring path.**
- **A. Server proxy (chosen; builder's call, the parent handed over the how).** The app records ~3 s of 16 kHz mono WAV and POSTs it with the target word to our function. The function calls Azure's short-audio REST endpoint with pronunciation assessment and returns trimmed scores. The key stays server-side, the app needs no SDK, and the function can enforce limits.
- B. Token + Speech SDK in the app. The function only mints 10-minute Azure tokens, and the app streams audio with `microsoft-cognitiveservices-speech-sdk`. Streaming gives lower latency, but adds roughly 1 MB of SDK and hands any caller a token usable for anything until it expires.
- C. Keep Chrome's recognizer. It's free, but has no APK support, no per-sound scores, and is poor with children.

**Where the function runs.**
- **Azure Functions, Node, consumption plan (chosen; builder's call).** Same account as Speech, free at this volume, no new vendor.
- Firebase Functions would need the Firebase project on the Blaze plan.
- Cloudflare Workers would mean another account.

## Design

### 1. Function: `POST /api/assess`
Lives in `server/assess/` (Azure Functions v4, Node 20, TypeScript).

- Request body: raw `audio/wav` (PCM 16 kHz mono 16-bit), plus `?text=<target word>`.
- Rejects bodies over 200 KB (about 6 s). Rejects `text` that isn't 1–20 letters.
- Calls `https://<region>.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed` with:
  - `Ocp-Apim-Subscription-Key` from app settings `AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION`;
  - a `Pronunciation-Assessment` header holding base64 JSON `{ReferenceText, GradingSystem:"HundredMark", Granularity:"Phoneme", PhonemeAlphabet:"IPA"}`.
- Returns `{ recognized, accuracy, words: [{ word, accuracy, phonemes: [{ ipa, accuracy }] }] }`. No audio is stored.
- CORS: allows the PWA origin(s) and the Capacitor origin (`https://localhost`).
- Rate limit: best-effort, in memory, 30 requests per minute per IP.
- Cost: the Speech resource stays on the **Free F0** tier, which hard-caps at 5 audio hours a month (about 6,000 attempts at 3 s), so abuse can only exhaust the quota, never bill. When the cap is hit, Azure returns 429 and the app falls back (see §5).
- Auth: the endpoint is unauthenticated. This is the builder's call: guest mode is the default and sign-in is broken in the APK, and the F0 cap bounds the risk. Revisit with sub-project 3, which also needs a backend.
- Deploying it is the parent's step, with `az login` plus `func azure functionapp publish` on their computer. The plan provides the exact commands. The function URL goes into the app as `VITE_ASSESS_URL`.

### 2. Recording (`src/utils/recorder.ts`)
- `getUserMedia({audio:{channelCount:1, echoCancellation:true, noiseSuppression:true}})`. The Capacitor Android WebView grants this through the declared `RECORD_AUDIO` permission and asks the user at runtime.
- Capture through an `AudioWorklet`, or a `ScriptProcessor` where that's missing, downsample to 16 kHz, and encode a WAV in JS.
- Stops automatically after 0.8 s of quiet following detected speech (a simple energy threshold), or at 4 s at most. Tapping 🎤 again stops it early.
- The 🎤 pulses while recording, as now.

### 3. What gets scored
| Where | Target sent | Sounds checked |
|---|---|---|
| Letter lesson | the example word ("Cat") | first sound only |
| Spelling word, rocket, quiz say-it | the word ("SHIP") | every sound |
| Join pair | sample word ("cab") | every sound |

Letters use the example word because isolated phonemes score unreliably. The first sound of the example word is the letter's sound. "X is for Box" is the exception: the check looks at the last sound for X.

### 4. Judging and pointing at the sound
- **Pass:** word accuracy ≥ threshold. Gentle is 60 (the default), Normal is 75. A new grown-up setting, "Speaking check: Gentle / Normal", sits in the parent area, stored with the other family prefs.
- **Miss:** below threshold, or Azure recognized nothing.
  - The weak sound is the lowest-scoring phoneme among the checked sounds (§3).
  - It's mapped back to a curriculum grapheme. Each grapheme in `WordItem.phonemes` gets its expected IPA from a table, so `tr` gives `t ɹ` and `sh` gives `ʃ`. The Azure phoneme list is aligned to that sequence in order, and a grapheme's score is the minimum over its phonemes.
  - Ollie says `Listen: <graphemeSound>… <word>!` (a new `voiceLines` helper, recorded for every word and grapheme, about 150 new clips).
  - The word appears as letter tiles in the box, with the weak grapheme's tiles glowing. Children can't read yet, but they can see which letter shape glows.
  - The 👍 grown-up override stays.
- **Nothing heard** (silence): a gentle `sayItLine` prompt, as now, and not counted as an attempt.

### 5. Fallbacks
| Situation | Behavior |
|---|---|
| No `VITE_ASSESS_URL` configured | today's behavior: Chrome recognizer if present, else 👍 |
| Offline, network error, 5xx, 429 quota | same as above, for this attempt |
| Microphone permission denied | 👍, as now |

The scoring request times out after 8 s and the fallback kicks in.

### 6. Saving attempts
- Each scored attempt is saved as `{ target, accuracy, weakGrapheme | null, passed, source: 'letter'|'word'|'join'|'quiz', at }`.
- **Signed-in:** a new immutable subcollection `families/{uid}/profiles/{profileId}/speechAttempts/{id}`. Per CLAUDE.md, `firestore.rules`, `firebase-blueprint.json` and `src/types.ts` are updated together, with exact keys, string caps and `at == request.time`. Writes go through a new context action, `recordSpeechAttempt`.
- **Guest:** the last 200 attempts per profile are kept in localStorage.
- Stars and XP are unchanged. A pass still calls the existing `onSuccess`.

### 7. Testing
- **Unit tests:**
  - WAV encoding: header plus downsampling length;
  - phoneme-to-grapheme alignment (cat, ship, tree, apple, box);
  - pass/miss/weak-sound judging on canned Azure JSON;
  - fallback on timeout, 429 and offline;
  - the function's request validation and Azure request shape, with `fetch` mocked;
  - inventory coverage of the new `Listen:` lines.
- **Manual:**
  - from this cloud session: one real round trip of the function with a recorded TTS WAV;
  - on the phone: the parent tries a right and a wrong word with each child.

## What's left to the builder

- The IPA expected for each grapheme, matching what Azure returns for en-US.
- The exact energy threshold and timing for silence detection.
- Whether `AudioWorklet` is needed or `ScriptProcessor` is enough in the Android WebView.
- The function project layout and local test harness.

# Kid-Friendly UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every child-facing screen usable by children who cannot read: pictures and Ollie's voice
give every instruction, sound and animation give feedback, and grown-up settings sit behind a parent lock.

**Architecture:** Restyle the 5 existing screens in place. New shared building blocks live in
`src/components/kid/` (owl guide, picture button, pointer hand, star burst, parent gate) plus
`src/hooks/useSpeakOnce.ts` and `src/utils/audioSettings.ts` (mute). Lesson logic, curriculum data,
progress/reward logic and `FamilyContext` are untouched.

**Tech Stack:** React 19, TypeScript, Tailwind v4, `motion`, lucide-react, Capacitor 9
(`@capacitor-community/text-to-speech` on Android). New dev-only: Vitest + jsdom +
@testing-library/react + @testing-library/jest-dom.

**Spec:** `docs/superpowers/specs/2026-12-13-kid-friendly-ui-design.md`

## Global Constraints

- No reading required on child screens. Words may appear only as small secondary labels for grown-ups; the child's name may stay.
- Every child control: picture (emoji/lucide icon/image), touch target ≥ 64px, keeps an `aria-label`.
- Exactly one automatic utterance per screen/step; where a step already auto-speaks content, Ollie's line is folded into that same utterance.
- All speech goes through `src/utils/speech.ts`; all effects through `src/utils/soundFx.ts`. Both must respect mute.
- Mute stored per device in `localStorage` key `phonicssprout.muted` ("1"/"0"), every access wrapped in try/catch, default unmuted.
- Parent gate: 3000 ms press-and-hold.
- Spoken tab names, exactly: stages `"Letters!"`, join `"Join!"`, quiz `"Quiz!"`, games `"Games!"`, rewards `"Prizes!"`.
- Locked island line, exactly: `` `You need ${needed - have} more stars!` ``.
- No changes to `src/data/curriculum.ts`, `src/context/FamilyContext.tsx`, `firestore.rules`, `src/types.ts`.
- Must keep working in a normal browser (`npm run dev`) and in the Android APK.
- Work on branch `kid-friendly-ui` (never commit to `main` directly).
- npm installs: `npm install --no-package-lock --legacy-peer-deps` (Bun isn't installed; the esbuild optional-peer conflict needs `--legacy-peer-deps`). If `~/.npm` still has root-owned files, add `--cache <a writable folder>`.

## Review Focus

1. **Ollie re-speaking on re-render** (e.g. stars update while on the same step): expect silence until the step key changes. Pinned in Task 2 (`does not speak again when re-rendered with the same key`).
2. **Muting while Ollie is mid-sentence**: expect the voice to stop at once, not finish. Pinned in Task 1 (`setMuted(true) stops current speech`).
3. **localStorage throwing** (private mode, blocked storage, WebView quirks): expect the app to work, defaulting to unmuted. Pinned in Task 1 (`survives localStorage throwing`).
4. **Releasing or sliding off the parent gate early**: expect no unlock. Pinned in Task 3 (`does not unlock if released early`, `does not unlock if the finger slides off`).
5. **Locked island arithmetic**: a child with 3 stars tapping a 12-star island must hear "You need 9 more stars!", not 12. Pinned in Task 5 (`locked island says how many more stars are needed`).

---

### Task 1: Test runner, and mute for speech and sound effects

**Files:**
- Create: `vitest.config.ts`, `src/test/setup.ts`, `src/utils/audioSettings.ts`, `src/utils/audioSettings.test.ts`
- Modify: `package.json` (devDeps + `"test": "vitest run"`), `src/utils/speech.ts`, `src/utils/soundFx.ts` (tests import `describe/it/expect/vi` from `vitest` explicitly; `tsconfig.json` is not changed)

**Interfaces:**
- Produces (`src/utils/audioSettings.ts`):
  - `isMuted(): boolean`
  - `setMuted(muted: boolean): void`: persists, notifies subscribers, and when `true` calls `stopSpeaking()`
  - `subscribeMuted(listener: (muted: boolean) => void): () => void` (returns unsubscribe)
- `speak()` in `speech.ts`: when muted, calls `options.onEnd?.()` and returns without speaking.
- `playTone()` in `soundFx.ts`: returns immediately when muted.

- [ ] **Step 1: Create branch and install test tooling**

Run: `git switch -c kid-friendly-ui`, then check `npm view vitest peerDependencies` and install the newest Vitest whose `vite` peer range includes 8, plus `jsdom @testing-library/react @testing-library/jest-dom` as devDependencies. Add `"test": "vitest run"` to scripts.
`vitest.config.ts`: `@vitejs/plugin-react`, `environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`; do **not** import `vite.config.ts` (its PWA plugin isn't needed in tests). `src/test/setup.ts` imports `@testing-library/jest-dom/vitest` and clears `localStorage` + `vi.clearAllMocks()` in `afterEach`.

- [ ] **Step 2: Write the failing tests** in `src/utils/audioSettings.test.ts` (mock `./speech` so `stopSpeaking` is a `vi.fn()`):

```ts
it('defaults to unmuted', () => expect(isMuted()).toBe(false));
it('persists mute across module reloads', async () => {
  setMuted(true);
  expect(localStorage.getItem('phonicssprout.muted')).toBe('1');
  vi.resetModules();
  const fresh = await import('./audioSettings');
  expect(fresh.isMuted()).toBe(true);
});
it('setMuted(true) stops current speech', () => {
  setMuted(true);
  expect(stopSpeaking).toHaveBeenCalled();
});
it('notifies subscribers and stops after unsubscribe', () => {
  const fn = vi.fn(); const off = subscribeMuted(fn);
  setMuted(true); expect(fn).toHaveBeenCalledWith(true);
  off(); setMuted(false); expect(fn).toHaveBeenCalledTimes(1);
});
it('survives localStorage throwing', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.resetModules();
  const fresh = await import('./audioSettings');
  expect(fresh.isMuted()).toBe(false);
  expect(() => fresh.setMuted(true)).not.toThrow();
  expect(fresh.isMuted()).toBe(true);
});
```

Add to a new `src/utils/speech.test.ts`: `it('speak() while muted calls onEnd and never speaks')`: with `audioSettings.isMuted` mocked `true` and `window.speechSynthesis` stubbed with a `speak: vi.fn()`, `speak('hi', { onEnd })` → `onEnd` called once, `speechSynthesis.speak` not called.

- [ ] **Step 3: Run to verify failure**: `npm test -- src/utils` → FAIL (module `./audioSettings` not found).

- [ ] **Step 4: Implement** `audioSettings.ts` (module-level `muted` read once from storage at load, a `Set` of listeners) and the two mute checks in `speech.ts` / `soundFx.ts`. Avoid an import cycle by having `audioSettings.ts` import `stopSpeaking` from `speech.ts`, and `speech.ts` import only `isMuted` (ES modules tolerate this; if a cycle error appears, move `stopSpeaking`'s call behind a dynamic `import('./speech')`).

- [ ] **Step 5: Run tests and type-check**: `npm test -- src/utils` → PASS; `npm run lint` → no errors.

- [ ] **Step 6: Commit**: `git add -A package.json vitest.config.ts src/test src/utils && git commit -m "Add Vitest and an app-wide mute for speech and sound effects"`

---

### Task 2: `useSpeakOnce` hook and `OwlGuide`

**Files:**
- Create: `src/hooks/useSpeakOnce.ts`, `src/hooks/useSpeakOnce.test.tsx`, `src/components/kid/OwlGuide.tsx`, `src/components/kid/OwlGuide.test.tsx`

**Interfaces:**
- Consumes: `speak(text, { onStart, onEnd })` from `speech.ts`.
- Produces:
  - `useSpeakOnce(key: string | null, text: string): { isSpeaking: boolean; replay: () => void }`. Speaks `text` when `key` first becomes non-null and every time `key` changes; never on re-render with the same key; `null` = don't auto-speak. `replay()` speaks `text` now.
  - `<OwlGuide line: string; speakKey: string | null; hint?: React.ReactNode; isSpeaking?: boolean />`: Ollie's image (existing mascot `AVATAR_OPTIONS` owl / `mascot_sprout_owl` image) at ≥ 80px with a bubble showing `hint` (emoji/picture), **no sentence text**. Uses `useSpeakOnce(speakKey, line)`; tapping Ollie calls `replay()`. Wobbles while speaking (reuse `MascotGuide`'s motion settings); the `isSpeaking` prop, when given, ORs with the hook's state (for screens that fold Ollie's line into their own utterance and pass `speakKey={null}`). `aria-label` = `line`.

- [ ] **Step 1: Write failing tests** (mock `../utils/speech`):

```tsx
it('speaks once when mounted with a key', () => { renderHook(() => useSpeakOnce('a', 'Hi')); expect(speak).toHaveBeenCalledTimes(1); expect(speak).toHaveBeenCalledWith('Hi', expect.any(Object)); });
it('does not speak again when re-rendered with the same key', () => { const { rerender } = renderHook(({ k }) => useSpeakOnce(k, 'Hi'), { initialProps: { k: 'a' } }); rerender({ k: 'a' }); expect(speak).toHaveBeenCalledTimes(1); });
it('speaks again when the key changes', () => { /* rerender with k: 'b' → 2 calls */ });
it('does not auto-speak with a null key', () => { /* key null → 0 calls */ });
it('replay speaks now', () => { /* result.current.replay() → +1 call */ });
// OwlGuide
it('tapping Ollie replays the line', () => { render(<OwlGuide line="Tap a letter!" speakKey={null} />); fireEvent.click(screen.getByRole('button', { name: 'Tap a letter!' })); expect(speak).toHaveBeenCalledWith('Tap a letter!', expect.any(Object)); });
it('shows no sentence text', () => { render(<OwlGuide line="Tap a letter!" speakKey={null} hint="🔤" />); expect(screen.queryByText('Tap a letter!')).toBeNull(); });
```

- [ ] **Step 2: Run to verify failure**: `npm test -- src/hooks src/components/kid` → FAIL.
- [ ] **Step 3: Implement** both (track the last spoken key in a `useRef`).
- [ ] **Step 4: Run tests + lint** → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Add OwlGuide that speaks once per step" -- src/hooks src/components/kid`

---

### Task 3: `PictureButton`, `PointerHand`, `StarBurst`, `ParentGate`

**Files:**
- Create: `src/components/kid/PictureButton.tsx`, `PointerHand.tsx`, `StarBurst.tsx`, `ParentGate.tsx`, and `src/components/kid/kid.test.tsx`

**Interfaces:**
- Produces:
  - `<PictureButton picture: React.ReactNode; ariaLabel: string; onClick: () => void; spokenName?: string; label?: string; tone?: 'sky' | 'orange' | 'emerald' | 'violet' | 'slate'; size?: 'md' | 'lg'; disabled?: boolean />`: min 64px (`md`) / 96px (`lg`); on click: `playPop()`, `onClick()`, then `speak(spokenName)` if given. `label` renders as a small (≤ 12px) grown-up caption.
  - `<PointerHand visible: boolean />`: absolutely positioned bouncing 👆 (`aria-hidden`); parent supplies `relative`.
  - `<StarBurst trigger: number />`: plays a short star-burst animation whenever `trigger` increments (0 = never); `aria-hidden`.
  - `<ParentGate onUnlock: () => void; holdMs?: number />` (default 3000): small ⚙️ button `aria-label="Grown-ups: press and hold"`; pointerdown starts a timer and a filling ring; pointerup / pointerleave / pointercancel before `holdMs` cancels; a short tap speaks `"Ask a grown-up!"`.

- [ ] **Step 1: Write failing tests** (fake timers; mock `../../utils/speech`, `../../utils/soundFx`):

```tsx
it('PictureButton runs onClick and speaks its name', () => { /* click → onClick called, speak('Quiz!') called */ });
it('PictureButton without spokenName does not speak', () => {});
it('ParentGate unlocks after holding 3 seconds', () => { pointerDown(gate); vi.advanceTimersByTime(2999); expect(onUnlock).not.toHaveBeenCalled(); vi.advanceTimersByTime(1); expect(onUnlock).toHaveBeenCalledTimes(1); });
it('ParentGate does not unlock if released early', () => { pointerDown; advance(1500); pointerUp; advance(5000); expect(onUnlock).not.toHaveBeenCalled(); });
it('ParentGate does not unlock if the finger slides off', () => { pointerDown; advance(1500); pointerLeave; advance(5000); /* not called */ });
it('ParentGate short tap says "Ask a grown-up!"', () => {});
```

- [ ] **Step 2: Run to verify failure** → FAIL.
- [ ] **Step 3: Implement** the four components.
- [ ] **Step 4: Run tests + lint** → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Add picture button, pointer hand, star burst and parent gate" -- src/components/kid`

---

### Task 4: App shell: start screen, header with mute, picture-only navigation

**Files:**
- Create: `src/components/kid/StartScreen.tsx`, `src/components/kid/MuteToggle.tsx`, `src/AppShell.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useFamily().activeProfile`, `isMuted/setMuted/subscribeMuted`, `speak`, `PictureButton`.
- Produces:
  - `<StartScreen childName: string; onStart: () => void />`: full-screen Ollie + one giant ▶️ (`aria-label="Start"`); tap → `speak(`Hi ${childName}! Let's play!`)` then `onStart()`.
  - `<MuteToggle />`: 🔊/🔇 button, `aria-label` "Mute"/"Unmute", synced via `subscribeMuted`.
  - `App.tsx`: shows `StartScreen` until started (state only, not persisted: it appears on every launch). Header: avatar + name + ⭐ count + `MuteToggle`; the wordmark may stay small. Nav items keep their ids but show icons only (`aria-label` kept); tapping calls `speak(TAB_SPOKEN_NAMES[id])` with the exact names from Global Constraints. Also `stopSpeaking()` before switching tabs.

- [ ] **Step 1: Write failing tests** (mock `./context/FamilyContext` → `FamilyProvider` passthrough + `useFamily` returning a fake profile `{ name: 'Mia', stars: 3, avatarId: 'owl', ... }`; mock the five view components to simple stubs; mock speech/soundFx):

```tsx
it('opens on the start screen and greets the child by name', () => { render(<App />); fireEvent.click(screen.getByRole('button', { name: 'Start' })); expect(speak).toHaveBeenCalledWith('Hi Mia! Let\'s play!', expect.anything()); });
it('tab buttons speak their names', () => { /* after start, click the 'Quiz' nav button → speak('Quiz!') */ });
it('nav shows no visible words', () => { /* within the mobile nav, queryByText('Quiz') is null */ });
it('mute toggle flips the label', () => {});
```

- [ ] **Step 2: Run to verify failure** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests + lint** → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Add start screen, mute toggle and picture-only navigation" -- src/App.tsx src/AppShell.test.tsx src/components/kid`

---

### Task 5: Home picture map (Stages tab, no stage selected)

**Files:**
- Modify: `src/components/StagesView.tsx` (the `selectedStageId === null` branch only)
- Create: `src/components/StagesView.home.test.tsx`

**Interfaces:**
- Consumes: `OwlGuide`, `PictureButton`, `PointerHand`, existing `handleOpenStage(stageId)`, `LEARNING_STAGES`, existing unlock rule `stage.id <= 2 || stars >= stage.unlockStars`.
- Produces: island `PictureButton`s with `aria-label` = `stage.title`; default pictures 1 🔤, 2 🔗, 3 🐱, 4 🐠, 5 🚀 (builder may adjust); locked ones greyed with 🔒 overlay. `OwlGuide` line `"Tap an island to play!"`, `speakKey="home"`, `PointerHand` on the highest unlocked island until the first tap. Hero banner, stage descriptions and progress text are removed.

- [ ] **Step 1: Write failing tests** (mock `useFamily` with `stars: 3`; mock speech/soundFx):

```tsx
it('shows five islands', () => { expect(screen.getAllByRole('button', { name: /^Stage \d/ })).toHaveLength(5); });
it('locked island says how many more stars are needed', () => { fireEvent.click(screen.getByRole('button', { name: 'Stage 3: Blend Builders' })); expect(speak).toHaveBeenCalledWith('You need 9 more stars!', expect.anything()); });
it('unlocked island opens the stage', () => { /* click Stage 1 → letter lesson visible (e.g. 'Hear sound' button present) */ });
it('Stage 2 still goes to the Join tab', () => { /* click Stage 2 → onNavigateTab('join') */ });
```

- [ ] **Step 2–4:** run → FAIL, implement, run tests + lint → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Turn the stage list into a picture map" -- src/components/StagesView.tsx src/components/StagesView.home.test.tsx`

---

### Task 6: Lessons inside Stages (letter lesson, spelling stages 3–5) and Speak & Repeat

**Files:**
- Modify: `src/components/StagesView.tsx` (selected-stage branches), `src/components/SpeakRepeatBox.tsx`
- Create: `src/components/StagesView.lesson.test.tsx`

**Interfaces:**
- Consumes: Task 2/3 components; `speakPhonicsCue`, `speakSpellWord`, `speak`; existing `recordProgress` calls unchanged.
- Produces:
  - Letter lesson: the letter's cue auto-plays on open and on letter change (already true via `handleOpenStage`/`handleSelectLetter`); the recognise drill's prompt is folded into that same utterance as `` `Tap the ${letter}! ${cue}` `` via a new `speech.ts` helper `speakLetterLesson(letter: PhonicsLetter, options?: SpeakOptions): void`, and `OwlGuide` gets `speakKey={null}` with `isSpeaking` from the screen. Buttons: 🔊 (`aria-label="Hear sound"`), 🔤 (`aria-label="Spell the word"`), letter tiles, alphabet strip with ✅ on learned letters; `StarBurst` + `playSuccessChime` on a correct tile, `playTryAgainTone` + re-speak on a wrong one.
  - Spelling stages: same pattern (🔊 hear, 🧽 clear, tiles), `StarBurst` on completion.
  - `SpeakRepeatBox`: one big 🎤 (`aria-label="Say it"`), 🔊 (`aria-label="Listen"`); results shown as happy Ollie / try-again animation; the unavailable/retry fallback becomes a 👍 `PictureButton` (`aria-label="I said it"`). Remove the result sentences.

- [ ] **Step 1: Write failing tests:**

```tsx
it('opening Stage 1 speaks one utterance with the prompt folded in', () => { /* open stage 1 → speak called once, text starts with 'Tap the A!' */ });
it('wrong letter tile replays the prompt', () => {});
it('right letter tile records progress', () => { /* recordProgress called with completedLessonId for the letter */ });
it('Speak & Repeat fallback is a thumbs-up button', () => { /* with recognition unsupported, after tapping 'Say it', button 'I said it' exists */ });
```

- [ ] **Step 2–4:** run → FAIL, implement, run all tests + lint → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Make lessons and Speak & Repeat picture- and voice-led" -- src/components/StagesView.tsx src/components/SpeakRepeatBox.tsx src/components/StagesView.lesson.test.tsx src/utils/speech.ts`

---

### Task 7: Join ABC

**Files:**
- Modify: `src/components/JoinAlphabetsView.tsx`
- Create: `src/components/JoinAlphabetsView.test.tsx`

**Interfaces:**
- Consumes: Task 2/3 components.
- Produces: mode tabs as ✏️ (`aria-label="Trace"`) and 🧩 (`aria-label="Snap and blend"`); `OwlGuide` `speakKey` = `` `join-${mode}-${pairIdx}` `` (trace) or `` `blend-${onset}-${rime}` ``; `PointerHand` on the green start dot until the first stroke; ✅ (`aria-label="Done"`) and 🧽 (`aria-label="Clear"`) picture buttons; `StarBurst` on completion. Headings and instruction sentences removed.

- [ ] **Step 1: Write failing tests:** `'speaks the trace instruction once per letter pair'`, `'switching to Snap and blend speaks its instruction'`, `'has no instruction sentences'` (`queryByText(/Trace with your finger/)` is null).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Make Join ABC picture- and voice-led" -- src/components/JoinAlphabetsView.tsx src/components/JoinAlphabetsView.test.tsx`

---

### Task 8: Quiz

**Files:**
- Modify: `src/components/QuizArenaView.tsx`
- Create: `src/components/QuizArenaView.test.tsx`

**Interfaces:**
- Consumes: Task 2/3 components; existing quiz state machine (`phase`, `qIndex`, `answeredState`).
- Produces: `ready` phase = `OwlGuide` (`"Press play for a quiz!"`, `speakKey="quiz-ready"`) + one giant ▶️ (`aria-label="Play quiz"`), defaulting to all mixed stages; the stage-focus chips stay only as small picture chips (builder's call per spec) and the four mode cards are removed. `playing`: progress as 5 dots, not "Question N / 5"; the question is still auto-spoken once per question (existing effect); answer tiles ≥ 96px; `StarBurst` on correct. `summary`: earned stars as ⭐ icons, 🔁 (`aria-label="Play again"`), 🏠 (`aria-label="Back to start"`, resets to the `ready` phase; the quiz screen has no tab-switching prop and the bottom bar already reaches Home).

- [ ] **Step 1: Write failing tests:** `'ready screen has one play button and no mode cards'`, `'each question is spoken exactly once'` (answer correctly → speak count increments by one per new question), `'summary shows play again'`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Simplify the quiz to one play button and picture answers" -- src/components/QuizArenaView.tsx src/components/QuizArenaView.test.tsx`

---

### Task 9: Games

**Files:**
- Modify: `src/components/GameTimeView.tsx`
- Create: `src/components/GameTimeView.test.tsx`

**Interfaces:**
- Produces: menu = `OwlGuide` (`"Pick a game!"`, `speakKey="games-menu"`) + 3 big `PictureButton`s (✨ Bubble Pop, 🚀 Rocket, 🃏 Memory; `spokenName` = the game's name) with no paragraphs; game time as a picture progress bar (⏱️ + bar), no "N / M min" text. In-game prompts unchanged; `StarBurst`/`playSuccessChime` on wins.

- [ ] **Step 1: Write failing tests:** `'menu shows three game buttons that speak their names'`, `'menu has no description paragraphs'`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Turn the games menu into picture tiles" -- src/components/GameTimeView.tsx src/components/GameTimeView.test.tsx`

---

### Task 10: Rewards (child view) and the parent area

**Files:**
- Create: `src/components/ParentArea.tsx`, `src/components/ProfileRewardsView.test.tsx`
- Modify: `src/components/ProfileRewardsView.tsx`

**Interfaces:**
- Consumes: `ParentGate`, `useFamily()` (profiles, sign-in, prefs: unchanged calls).
- Produces:
  - `<ParentArea onClose: () => void />`: full-screen sheet with a big ✖ (`aria-label="Close"`), containing the existing text UI moved verbatim from `ProfileRewardsView`: learner profiles (switch/add/edit/delete), Family Cloud Backup, voice speed + daily game time + Save + Test Voice.
  - `ProfileRewardsView` (child view): big avatar, ⭐ total, sticker shelf (locked greyed; tap speaks `` `${badge.title}! ${badge.requirementText}` ``), mastered words (tap to hear spelled: existing), `ParentGate` in a corner opening `ParentArea`.

- [ ] **Step 1: Write failing tests:** `'child view hides parent controls'` (no `Add Child`, no slider), `'holding the gear for 3 seconds opens the parent area'` (fake timers → `Add Child` visible), `'close returns to the child view'`, `'tapping a sticker speaks it'`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit**: `git commit -m "Move grown-up settings behind a parent lock" -- src/components/ProfileRewardsView.tsx src/components/ParentArea.tsx src/components/ProfileRewardsView.test.tsx`

---

### Task 11: Full check, APK rebuild, emulator walkthrough

**Files:** none new (fixes only, if the walkthrough finds problems).

- [ ] **Step 1:** `npm test` → all PASS; `npm run lint` → no errors; `npm run build` → succeeds.
- [ ] **Step 2:** `npx cap sync android`, then in `android/`: `ANDROID_HOME=~/Library/Android/sdk ./gradlew assembleDebug --no-daemon` → `BUILD SUCCESSFUL`.
- [ ] **Step 3:** Install on the running emulator (`adb install -r`), and walk through: start screen ▶️ → Ollie greets by name; each tab speaks its name; home map → locked island line; Stage 1 lesson → one utterance, correct/wrong tile feedback; Join trace; one full quiz; games menu; Rewards → gear hold → parent area → close; mute stops speech mid-sentence. Capture screenshots; confirm no child screen needs reading.
- [ ] **Step 4:** Check the web build in a browser (`npm run dev`): start screen tap unlocks speech, everything above works.
- [ ] **Step 5: Commit** any fixes: `git commit -m "Fix issues found in the kid UI walkthrough" -- <changed files>`

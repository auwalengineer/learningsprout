# Kid-Friendly UI Redesign: Design

Date: 2026-12-13
Status: approved in conversation (design), pending implementation plan

## Intent

PhonicsSprout's screens currently read like an adult app: text headings, paragraph descriptions,
sentence instructions, and parent settings mixed into the child's screens. The children using it
**cannot read yet**. The redesign makes every child-facing screen usable with **no reading at all**:
pictures show what to do, Ollie Owl's voice says what to do, and sound plus animation give feedback.

Success: a pre-reader can open the app, pick an activity, complete a lesson or quiz, and see their
rewards without an adult reading anything to them.

## Goals

- Every child-facing instruction is **spoken**, and spoken **automatically** when a screen or step
  opens. Tapping Ollie replays it.
- Every child-facing control is a **picture** (emoji/icon/image), large enough for a small thumb,
  and **says its own name** when tapped (if tapping doesn't already speak something more useful).
- A **bouncing pointing hand** shows the next thing to tap; it disappears once the child taps.
- Feedback is **sound + animation**: correct = chime + star burst + happy Ollie; wrong = soft tone +
  Ollie repeats the prompt. No text error/success messages that a child needs to read.
- Grown-up controls live behind a **parent lock**.
- A **mute** button is always available.

## Non-goals

- No change to lesson content, curriculum data, progress/reward logic, Firestore schema, or
  security rules.
- No new lesson types or games.
- No new artwork pipeline; use the existing images plus emoji and lucide icons.
- Google sign-in remains broken in the Android app (separate job).

## Anti-goals (would make this a failure even if it "works")

- Ollie talking over himself, or speaking on every re-render (must speak once per screen/step).
- A child getting stuck because the only way forward is a text-only button.
- A child stumbling into parent settings and changing them.
- The redesign breaking the web version (it must still work in a browser).

## Constraints

- Must work in both the Android app (native TTS via `@capacitor-community/text-to-speech`) and a
  normal browser (`window.speechSynthesis`), both routed through `src/utils/speech.ts`.
- **Browsers block speech until the first user tap.** The app therefore opens on a start screen with
  one big ▶️ button; that tap unlocks audio so later auto-spoken prompts work on the web too.
- Words may remain on screen only as secondary labels for grown-ups (small, never required).
  The child's own name may stay visible (children recognise their name).
- Keep the existing 5 sections and bottom bar: Stages, Join ABC, Quiz, Games, Rewards.
- Touch targets ≥ 64px for child controls.

## Approaches considered

1. **Restyle the 5 existing screens in place, with shared kid building blocks (chosen).**
   Keeps all lesson logic, state and progress code; replaces the text-heavy markup. Shared pieces
   avoid each screen reinventing voice/feedback.
2. **Separate "kid mode" alongside the current screens.** Leaves two UIs to maintain and keep in sync
   for every content change. Rejected.
3. **Rewrite the UI from scratch.** Throws away working lesson logic and content handling for no
   gain. Rejected.

The user handed over the how; approach 1 is the builder's call, stated to and accepted by the user.

## Design

### Shared building blocks (new)

- **`OwlGuide`**: replaces `MascotGuide` on child screens. Shows Ollie (existing mascot image) with a
  speech bubble containing a picture/emoji hint instead of a sentence. Props: the spoken line and a
  key identifying the screen/step. Speaks the line automatically **once per key** (when the key
  changes), not on every render. Tapping Ollie replays. Ollie animates while speaking (existing
  wobble animation).
- **`PictureButton`**: big rounded tile with an emoji/icon (optional tiny grown-up label). On tap it
  runs its action; if the action doesn't speak, it speaks its own spoken name.
- **`PointerHand`**: a bouncing 👆 overlaid on a target element; hides after the first tap on that
  target (per screen visit).
- **Feedback helpers**: `celebrate()` (success chime + star burst + Ollie happy) and `tryAgain()`
  (soft tone + re-speak the current prompt). Existing `soundFx.ts` sounds are reused.
- **Mute toggle**: top-right in the header. Mutes speech and sound effects. Stored per device in
  `localStorage` (wrapped in try/catch); defaults to unmuted.
- **`ParentGate`**: a small ⚙️ that opens the parent area only after a **3-second press-and-hold**,
  with a filling ring as feedback while holding. A short tap does nothing (or Ollie says "Ask a
  grown-up!").
- **Start screen**: on app launch, full screen Ollie + giant ▶️. Tapping it unlocks audio, Ollie says
  hello using the child's name, then the home map opens.

### Header and navigation

- Header: child's avatar + name + ⭐ count (left), mute toggle (right). No "PhonicsSprout" wordmark
  needed for the child (may stay small), no Install button (already hidden in the app).
- Bottom bar (and desktop nav): the same 5 sections as **big icons with no visible words**
  (keep `aria-label`s). Tapping a tab speaks its name ("Letters!", "Join!", "Quiz!", "Games!",
  "Prizes!") and switches.

### Home: picture map (Stages tab, no stage selected)

- Replace the hero banner and text stage cards with **5 picture islands** (emoji per stage, the
  existing stage colours). Unlocked islands are bright; locked ones are greyed with 🔒.
- Tapping an unlocked island speaks its name and opens it. Tapping a locked one: Ollie says how many
  more stars are needed (e.g. "You need 5 stars to open this island!") with a star animation.
- Ollie (OwlGuide) on arrival: "Tap an island to play!"; PointerHand points at the current stage.

### Letter lesson (Stage 1)

- Big letter card + example picture. **The letter's sound plays automatically** when the letter
  opens, and when another letter is chosen.
- Big 🔊 (hear the sound) and 🔤 (spell the word) picture buttons.
- "Recognise the letter" drill: Ollie says "Tap the A!"; three big letter tiles; feedback via
  celebrate/tryAgain.
- Speak & repeat: one big 🎤 button; result shown as animation (happy Ollie / try-again), keep the
  existing "I said it" fallback but as a picture button (👍) rather than text.
- Alphabet strip: big letter tiles, learned ones marked with ✅ (no "2/26 learned" text required).

### Spelling lessons (Stages 3–5) and Join ABC

- Same rules: prompt spoken automatically on each new word/pair, picture-first controls
  (🔊 hear, 🧽 clear, ✅ done), PointerHand on the first step (e.g. the green start dot for tracing),
  celebrate/tryAgain feedback. Trace / Snap & Blend mode switch becomes two picture tabs (✏️ / 🧩).

### Quiz

- Ready screen: Ollie + **one giant ▶️**. Stage focus and mode choices move out of the child's way
  (default: all mixed stages; the focus picker may stay as small picture chips or move to the
  parent area; builder's call).
- Each question is spoken automatically (already true) with big answer tiles; progress shown as
  5 dots/stars, not "Question 1 / 5".
- Summary: star animation, stars earned shown as ⭐ icons, big 🔁 play-again and 🏠 home buttons.

### Games

- Menu: 3 big picture tiles (one per game) with no paragraphs; tapping speaks the game's name and
  starts it. Game time shown as a picture progress bar, not "2 / 25 min".
- In-game: keep existing auto-spoken prompts; apply celebrate/tryAgain.

### Rewards (child view) and parent area

- Child view: big avatar, ⭐ total, sticker/trophy shelf (locked stickers greyed). Tapping a sticker
  speaks what it is / how to earn it. Mastered words: tap to hear spelled (exists today).
- ⚙️ ParentGate opens the **parent area** containing everything grown-up that is in Rewards today:
  learner profiles (switch/add/edit/delete), Family Cloud Backup (sign-in), voice speed, daily game
  time, Test Voice. These keep their current text UI.

## Calls made while writing this up (builder's calls, not discussed)

- **One automatic utterance per step.** A new utterance cuts off the one playing, so where a step
  already speaks content automatically (quiz question, letter sound, game prompt), Ollie's line is
  folded into that same utterance (e.g. "Tap the A! A says ah.") rather than spoken separately.
- **Mute lives in `speech.ts` and `soundFx.ts`** as a module-level flag, so every existing caller
  respects it without changes.
- **Parent area is a full-screen sheet** over the Rewards tab with a big ✖ to close, rather than a
  new tab.

## Left to the builder

- Exact emoji/icon per island, tab and button; exact spoken phrases (short, friendly, ≤ ~8 words).
- Animation details and sizes beyond the ≥ 64px rule.
- Whether the quiz focus picker stays as picture chips or moves to the parent area.
- How to unlock audio when the app resumes from background (start screen is only required on launch).

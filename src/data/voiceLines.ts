/**
 * Every line Ollie speaks, in one place.
 *
 * Components build their spoken text only through these helpers, and scripts/voice/lines.ts
 * calls the same helpers over the whole curriculum to list the lines that get a recorded clip.
 * Keeping the wording here stops the app and the recordings from drifting apart: a line that is
 * reworded in a component without being listed here simply has no clip and falls back to the
 * device voice.
 */
import { ALPHABET_DATA } from './curriculum';
import type { PhonicsLetter, WordItem } from '../types';

/* ---------- Fixed lines ---------- */

export const LINES = {
  homeIntro: 'Tap an island to play!',
  spellTheWord: 'Spell the word!',
  traceFromDot: 'Trace from the green dot!',
  pickTwoBlocks: 'Pick two blocks to make a word!',
  askGrownUp: 'Ask a grown-up!',
  allPairsMatched: 'All pairs matched! Amazing memory!',
  voicePreview: 'Hello! This is how fast my voice sounds!',
  quizReady: 'Press play for a quiz!',
  quizComplete: 'Quiz complete!',
  pickGame: 'Pick a game!',
  gameBubblePop: 'Bubble Pop',
  gameRocket: 'Rocket',
  gameMemory: 'Memory',
} as const;

/** What the bottom tab bar says when a tab is tapped. */
export const TAB_LINES = {
  stages: 'Letters!',
  join: 'Join!',
  quiz: 'Quiz!',
  games: 'Games!',
  rewards: 'Prizes!',
} as const;

/* ---------- Letters ---------- */

export const phonicsCueLine = (letter: string, spokenHint: string, exampleWord: string) =>
  `${letter}. ${spokenHint}. ${letter} is for ${exampleWord}!`;

export const letterLessonLine = (l: Pick<PhonicsLetter, 'letter' | 'spokenHint' | 'exampleWord'>) =>
  `Tap the ${l.letter}! ${l.spokenHint}. ${l.letter} is for ${l.exampleWord}!`;

export const tapLetterLine = (letter: string) => `Tap the ${letter}!`;
export const letterFoundLine = (l: Pick<PhonicsLetter, 'letter' | 'exampleWord'>) =>
  `Yes! That is ${l.letter} for ${l.exampleWord}!`;

/* ---------- Spelling ---------- */

export const spellWordLine = (word: string) => `Spell ${word}!`;
/** Voice spelling: the prompt (same text and clip as spellWordLine). */
export const spellItLine = spellWordLine;
/** Voice spelling, after a miss: the word spelled with letter names. */
export const almostSpellLine = (word: string) => `Almost! ${word.toUpperCase().split('').join(', ')}.`;
/** A single sound on the spelling ladder: the child names the letter that makes it. */
export const whichLetterSaysLine = (sound: string) => `Which letter says ${sound}?`;

/** The spelling studio's prompt: a sound asks for its letter, a word asks to be spelled. */
export function spellPromptLine(item: WordItem): string {
  return item.word.length === 1 ? whichLetterSaysLine(graphemeSound(item.word)) : spellWordLine(item.word);
}

/** After a missed spelling: a sound gets its letter hint ("S says sss"), a word is spelled back. */
export function spellMissLine(item: WordItem): string {
  if (item.word.length === 1) {
    return ALPHABET_DATA.find((l) => l.letter === item.word.toUpperCase())?.spokenHint ?? almostSpellLine(item.word);
  }
  return almostSpellLine(item.word);
}
export const spellWordAloudLine = (word: string) =>
  `${word}. Let's spell ${word}: ${word.toUpperCase().split('').join(', ')}. ${word}!`;
export const spelledWordLine = (word: string) => `Awesome! You spelled ${word}!`;
export const tryAgainLookForLine = (char: string) => `Try again! Look for ${char}`;

/**
 * The sound a phoneme block makes when tapped. Single letters use the letter's sound cue, so the
 * block says "kuh" rather than the letter name "see" (which is what a spelling tile says).
 */
export function graphemeSound(grapheme: string): string {
  const g = grapheme.toLowerCase();
  if (g.length === 1) {
    return ALPHABET_DATA.find((l) => l.lowercase === g)?.soundCue ?? g;
  }
  return GRAPHEME_SOUNDS[g] ?? g;
}

/** Multi-letter graphemes in the word list, written the way the sound cues are. */
export const GRAPHEME_SOUNDS: Record<string, string> = {
  sh: 'shhh',
  ch: 'chuh',
  th: 'thh',
  ee: 'eee',
  oo: 'ooo',
  ou: 'ow',
  ai: 'ay',
  pp: 'puh',
  le: 'ul',
  se: 'sss',
  pe: 'puh',
  mb: 'mmm',
};

/* ---------- Join ---------- */

export const traceIntroLine = (soundCue: string) => `Trace from the green dot! ${soundCue}`;
export const blendRealWordLine = (onsetSound: string, rimeSound: string, word: string, spoken: string) =>
  `${onsetSound}... ${rimeSound}... ${word}! ${spoken}`;
export const blendSoundsLikeLine = (onsetSound: string, rimeSound: string, combined: string) =>
  `${onsetSound} plus ${rimeSound} sounds like ${combined.toLowerCase()}!`;

/* ---------- Speak & repeat ---------- */

/** After a near miss: the sound the child got wrong, then the whole word. */
export const listenSoundLine = (sound: string, word: string) => `Listen: ${sound}... ${word}!`;

export const sayItLine = (target: string) => `Say ${target}!`;
export const greatSayingLine = (target: string) => `Great job saying ${target}!`;
export const almostSayLine = (target: string) => `Almost! Try saying ${target}.`;
/** The grown-up's "they said it" button when the microphone can't be used. */
export const awesomeVoiceLine = (target: string) => `Awesome voice! ${target}!`;

/* ---------- Quiz ---------- */

export const quizLetterSoundPrompt = (l: Pick<PhonicsLetter, 'soundCue' | 'exampleWord'>) =>
  `Tap the letter that says ${l.soundCue}, as in ${l.exampleWord}!`;
export const quizFindWordPrompt = (word: string) => `Tap the card that spells ${word}!`;
export const quizSpellPrompt = (word: string) => `Let's spell ${word}! Tap the letters in order.`;
export const quizStartLetterPrompt = (exampleWord: string) =>
  `What letter starts the word ${exampleWord}?`;
export const quizSayPrompt = (word: string) => `Your turn to speak! Say ${word} clearly!`;
export const correctLine = (target: string) => `Correct! ${target}!`;
export const notQuiteLine = (label: string) => `Not quite, that is ${label}. Try again!`;
export const youSpelledLine = (word: string) => `You spelled ${word}!`;
export const lookForLine = (char: string) => `Look for ${char}`;
/** Follows LINES.quizComplete in the queue; it has a score, so the device voice says it. */
export const quizScoreLine = (correct: number, total: number, stars: number) =>
  `You got ${correct} out of ${total} and earned ${stars} stars!`;

/* ---------- Games ---------- */

export const popLetterLine = (l: Pick<PhonicsLetter, 'letter' | 'soundCue'>) =>
  `Pop the letter ${l.letter}, that says ${l.soundCue}!`;
export const poppedLine = (letter: string) => `Pop! ${letter}!`;
/** "That is X. Find Y!" is said as two clips so 26 × 25 pairs need only 52 recordings. */
export const thatIsLine = (letter: string) => `That is ${letter}.`;
export const findLetterLine = (letter: string) => `Find ${letter}!`;
export const rocketSpellLine = (word: string) => `Fuel the rocket! Spell ${word}!`;
export const rocketSpellShortLine = (word: string) => `Spell ${word}`;
export const blastOffLine = (word: string) => `Blast off! You spelled ${word}!`;
export const needNextLine = (char: string) => `Need ${char} next!`;

/* ---------- Rewards ---------- */

export const badgeLine = (b: { title: string; requirementText: string }) =>
  `${b.title}! ${b.requirementText}`;

/* ---------- Dynamic lines (device voice) ---------- */

export const starsCountLine = (stars: number) => `You have ${stars} stars!`;
export const needMoreStarsLine = (stars: number) => `You need ${stars} more stars!`;
export const greetChildLine = (name: string) => `Hi ${name}! Let's play!`;
export const welcomeProfileLine = (name: string) => `Welcome ${name}! Let's learn phonics together!`;
export const hiProfileLine = (name: string) => `Hi ${name}!`;

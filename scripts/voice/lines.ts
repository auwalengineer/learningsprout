/**
 * The full list of fixed lines that get a recorded clip, built from the curriculum with the
 * same helpers the app uses (src/data/voiceLines.ts), so the text matches what speak() is given.
 */
import {
  ALPHABET_DATA,
  BADGE_CATALOG,
  JOIN_ONSET_TILES,
  JOIN_REAL_WORDS,
  JOIN_RIME_TILES,
  JOIN_STROKE_PAIRS,
  SPELL_STARTERS,
  WORD_CURRICULUM,
} from '../../src/data/curriculum';
import * as V from '../../src/data/voiceLines';
import { normalizeVoiceText } from '../../src/utils/voiceText';

export function buildVoiceLines(): string[] {
  const lines: string[] = [];
  const add = (...texts: string[]) => lines.push(...texts);

  add(...Object.values(V.LINES), ...Object.values(V.TAB_LINES));

  const letters = ALPHABET_DATA.map((l) => l.letter);
  const words = WORD_CURRICULUM.map((w) => w.word);

  for (const l of ALPHABET_DATA) {
    add(
      l.letter, // spelling tiles, quiz answers and memory cards say the letter name
      l.soundCue,
      l.spokenHint,
      l.exampleWord,
      V.phonicsCueLine(l.letter, l.spokenHint, l.exampleWord),
      V.letterLessonLine(l),
      V.tapLetterLine(l.letter),
      V.letterFoundLine(l),
      V.quizLetterSoundPrompt(l),
      V.quizStartLetterPrompt(l.exampleWord),
      V.popLetterLine(l),
      V.poppedLine(l.letter),
      V.thatIsLine(l.letter),
      V.findLetterLine(l.letter),
      V.tryAgainLookForLine(l.letter),
      V.lookForLine(l.letter),
      V.needNextLine(l.letter),
      V.spellWordAloudLine(l.exampleWord), // "Listen again" on a letter lesson
      V.listenSoundLine(l.soundCue, l.exampleWord)
    );
  }

  for (const w of SPELL_STARTERS) {
    add(V.spellPromptLine(w), V.spellMissLine(w), V.spelledWordLine(w.word));
  }

  for (const w of WORD_CURRICULUM) {
    add(
      w.word,
      V.spellWordLine(w.word),
      V.spellWordAloudLine(w.word),
      V.spelledWordLine(w.word),
      V.almostSpellLine(w.word),
      V.quizFindWordPrompt(w.word),
      V.quizSpellPrompt(w.word),
      V.quizSayPrompt(w.word),
      V.youSpelledLine(w.word),
      V.rocketSpellLine(w.word),
      V.rocketSpellShortLine(w.word),
      V.blastOffLine(w.word),
      ...w.phonemes.map(V.graphemeSound),
      ...w.phonemes.map((g) => V.listenSoundLine(V.graphemeSound(g), w.word))
    );
  }

  // Quiz answers are letters or words; speak-and-repeat also uses the Join sample words.
  for (const target of [...letters, ...words]) {
    add(V.correctLine(target), V.notQuiteLine(target));
  }
  const repeatTargets = [...letters, ...words, ...JOIN_STROKE_PAIRS.map((p) => p.sampleWord)];
  for (const target of repeatTargets) {
    add(
      V.sayItLine(target),
      V.greatSayingLine(target),
      V.almostSayLine(target),
      V.awesomeVoiceLine(target)
    );
  }

  for (const pair of JOIN_STROKE_PAIRS) {
    add(
      pair.soundCue,
      V.traceIntroLine(pair.soundCue),
      pair.sampleWord,
      ...pair.sampleGraphemes.map((g) => V.listenSoundLine(V.graphemeSound(g), pair.sampleWord))
    );
  }

  for (const onset of JOIN_ONSET_TILES) {
    add(onset.sound);
    for (const rime of JOIN_RIME_TILES) {
      const combined = `${onset.label}${rime.label}`;
      const info = JOIN_REAL_WORDS[combined];
      add(
        info
          ? V.blendRealWordLine(onset.sound, rime.sound, combined, info.spoken)
          : V.blendSoundsLikeLine(onset.sound, rime.sound, combined)
      );
    }
  }
  add(...JOIN_RIME_TILES.map((r) => r.sound));

  for (const badge of BADGE_CATALOG) add(V.badgeLine(badge));

  // De-duplicate on the same key the app looks clips up by.
  const seen = new Set<string>();
  return lines.filter((text) => {
    const key = normalizeVoiceText(text);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ALPHABET_DATA,
  LEARNING_STAGES,
  spellStageWords,
} from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSnap, playSuccessChime, playTryAgainTone } from '../utils/soundFx';
import {
  speak,
  speakLetterLesson,
  speakPhonicsCue,
  speakSpellWord,
  stopSpeaking,
} from '../utils/speech';
import { OwlGuide } from './kid/OwlGuide';
import { PictureButton } from './kid/PictureButton';
import { PointerHand } from './kid/PointerHand';
import { StarBurst } from './kid/StarBurst';
import { SpeakRepeatBox } from './SpeakRepeatBox';
import type { AppTab, PhonicsLetter, WordItem } from '../types';
import {
  LINES,
  graphemeSound,
  letterFoundLine,
  needMoreStarsLine,
  spellPromptLine,
  spelledWordLine,
  tapLetterLine,
  tryAgainLookForLine,
} from '../data/voiceLines';
import { isAssessConfigured, targetForLetter, targetForWord } from '../utils/pronunciation';
import { VoiceSpellBox } from './VoiceSpellBox';

// One picture per island, so a child who can't read can still tell the stages apart.
const STAGE_PICTURES: Record<number, string> = {
  1: '🔤',
  2: '🔗',
  3: '🐱',
  4: '🐠',
  5: '🚀',
};

interface StagesViewProps {
  onNavigateTab: (tab: AppTab) => void;
}

/** A single sound gets two wrong letters as tiles, so it isn't a one-tile giveaway. */
function tilesFor(word: string, seed: number): Array<{ id: string; char: string }> {
  if (word.length !== 1) return shuffleLetters(word, seed);
  const others = ALPHABET_DATA.map((l) => l.letter).filter((l) => l !== word);
  const start = (word.charCodeAt(0) + seed) % others.length;
  const decoys = [others[start], others[(start + 9) % others.length]];
  return shuffleLetters([word, ...decoys].join(''), seed).map((t, i) => ({ id: `${i}-${t.char}`, char: t.char }));
}

function shuffleLetters(word: string, seed: number): Array<{ id: string; char: string }> {
  const chars = word.split('').map((char, idx) => ({ id: `${idx}-${char}`, char }));
  // Deterministic shuffle per word + seed so it scrambles cleanly
  const copy = [...chars];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (seed * 7 + i * 3) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  if (copy.map((c) => c.char).join('') === word && copy.length > 1) {
    const first = copy.shift();
    if (first) copy.push(first);
  }
  return copy;
}

export const StagesView: React.FC<StagesViewProps> = ({ onNavigateTab }) => {
  const { activeProfile, recordProgress } = useFamily();
  const [selectedStageId, setSelectedStageId] = useState<number | null>(null);
  const [selectedLetterIdx, setSelectedLetterIdx] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  // The pointing hand on the home map disappears after the child's first tap there.
  const [homeTapped, setHomeTapped] = useState(false);
  // Bumped on each success to fire a star burst.
  const [burst, setBurst] = useState(0);

  // Recognition mini-check state for Stage 1
  const [recogniseDone, setRecogniseDone] = useState<Record<string, boolean>>({});
  const [recogniseShake, setRecogniseShake] = useState<string | null>(null);

  // Spelling studio state for Stages 3-5
  const [wordIndex, setWordIndex] = useState(0);
  const [tilePool, setTilePool] = useState<Array<{ id: string; char: string }>>([]);
  const [placedTileIds, setPlacedTileIds] = useState<string[]>([]);
  const [spellingCompleted, setSpellingCompleted] = useState(false);
  const [spellingSeed, setSpellingSeed] = useState(1);
  /** The word for which the voice box handed over to tiles (two misses, no mic, no scoring). */
  const [tilesWordId, setTilesWordId] = useState<string | null>(null);

  const activeLetter: PhonicsLetter = ALPHABET_DATA[selectedLetterIdx] || ALPHABET_DATA[0];

  const stageWords = useMemo(() => {
    if (!selectedStageId || selectedStageId < 3) return [];
    return spellStageWords(selectedStageId);
  }, [selectedStageId]);

  const currentWord: WordItem | undefined = stageWords[wordIndex] || stageWords[0];
  const spellByVoice = Boolean(currentWord) && isAssessConfigured() && tilesWordId !== currentWord?.id;

  useEffect(() => {
    if (currentWord) {
      setTilePool(tilesFor(currentWord.word, spellingSeed + wordIndex));
      setPlacedTileIds([]);
      setSpellingCompleted(false);
    }
  }, [currentWord?.id, spellingSeed, wordIndex]);

  // Options for Stage 1 "Recognise the Letter" quick drill
  const recogniseOptions = useMemo(() => {
    const target = activeLetter;
    const others = ALPHABET_DATA.filter((item) => item.letter !== target.letter);
    const pick1 = others[(selectedLetterIdx + 4) % others.length];
    const pick2 = others[(selectedLetterIdx + 11) % others.length];
    const arr = [target, pick1, pick2];
    const rotate = selectedLetterIdx % 3;
    return [...arr.slice(rotate), ...arr.slice(0, rotate)];
  }, [activeLetter, selectedLetterIdx]);

  const triggerSpeak = (fn: (cb: { onStart: () => void; onEnd: () => void }) => void) => {
    fn({
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleOpenStage = (stageId: number) => {
    playPop();
    if (stageId === 2) {
      onNavigateTab('join');
      return;
    }
    setSelectedStageId(stageId);
    setWordIndex(0);
    // Stages 3-5 announce each word through Ollie (keyed by word), so only Stage 1 speaks here.
    if (stageId === 1) {
      triggerSpeak((cb) => speakLetterLesson(activeLetter, cb));
    }
  };

  const handleSelectLetter = (index: number) => {
    playPop();
    setSelectedLetterIdx(index);
    const item = ALPHABET_DATA[index];
    triggerSpeak((cb) => speakLetterLesson(item, cb));
  };

  const handleRecognisePick = async (chosenLetter: string) => {
    if (chosenLetter === activeLetter.letter) {
      playSuccessChime();
      setRecogniseDone((prev) => ({ ...prev, [activeLetter.letter]: true }));
      setBurst((b) => b + 1);
      speak(letterFoundLine(activeLetter));
      await recordProgress({
        starsDelta: 1,
        xpDelta: 10,
        completedLessonId: `letter-${activeLetter.letter}`,
      });
    } else {
      playTryAgainTone();
      setRecogniseShake(chosenLetter);
      triggerSpeak((cb) => speakLetterLesson(activeLetter, cb));
      setTimeout(() => setRecogniseShake(null), 400);
    }
  };

  /** A word spelled, by tiles or by voice: the same celebration and rewards. */
  const completeSpelling = async () => {
    if (!currentWord) return;
    setSpellingCompleted(true);
    playSuccessChime();
    setBurst((b) => b + 1);
    setTimeout(() => {
      triggerSpeak((cb) => speak(spelledWordLine(currentWord.word), cb));
    }, 250);
    await recordProgress({
      starsDelta: 2,
      xpDelta: 20,
      completedLessonId: currentWord.id,
      masteredWord: currentWord.word,
    });
  };

  const handlePlaceTile = async (tile: { id: string; char: string }) => {
    if (!currentWord || spellingCompleted) return;
    if (placedTileIds.includes(tile.id)) return;

    const nextPosition = placedTileIds.length;
    const expectedChar = currentWord.word[nextPosition];

    if (tile.char === expectedChar) {
      playSnap();
      const updated = [...placedTileIds, tile.id];
      setPlacedTileIds(updated);
      speak(tile.char, { rate: 0.95 });

      if (updated.length === currentWord.word.length) await completeSpelling();
    } else {
      playTryAgainTone();
      speak(tryAgainLookForLine(expectedChar));
    }
  };

  // Home: a picture map of islands. Nothing here needs reading; Ollie says what to do.
  if (selectedStageId === null) {
    const isUnlocked = (stage: (typeof LEARNING_STAGES)[number]) =>
      stage.id <= 2 || activeProfile.stars >= stage.unlockStars;
    const pointedStageId = [...LEARNING_STAGES].reverse().find(isUnlocked)?.id ?? 1;

    return (
      <div className="space-y-6">
        <OwlGuide line={LINES.homeIntro} speakKey="home" hint="🏝️" isSpeaking={isSpeaking} />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
          {LEARNING_STAGES.map((stage, idx) => {
            const unlocked = isUnlocked(stage);
            return (
              <motion.button
                key={stage.id}
                type="button"
                aria-label={stage.title}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.05, duration: 0.25 }}
                onClick={() => {
                  setHomeTapped(true);
                  if (unlocked) {
                    handleOpenStage(stage.id);
                  } else {
                    playTryAgainTone();
                    speak(needMoreStarsLine(stage.unlockStars - activeProfile.stars));
                  }
                }}
                className={`relative aspect-square rounded-[2rem] border-b-8 shadow-md flex items-center justify-center transition active:scale-95 ${
                  idx === LEARNING_STAGES.length - 1 ? 'col-span-2 sm:col-span-1 w-1/2 sm:w-auto mx-auto' : ''
                } ${unlocked ? `${stage.colorClass} border-black/15` : 'bg-slate-200 border-slate-300'}`}
              >
                <span
                  aria-hidden="true"
                  className={`text-7xl sm:text-8xl leading-none ${unlocked ? '' : 'grayscale opacity-40'}`}
                >
                  {STAGE_PICTURES[stage.id] ?? '⭐'}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 left-3 w-9 h-9 rounded-full bg-white/90 text-slate-800 font-display font-extrabold text-lg flex items-center justify-center"
                >
                  {stage.id}
                </span>
                {!unlocked && (
                  <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                    <span className="text-5xl">🔒</span>
                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-base font-extrabold text-amber-700">
                      ⭐ {stage.unlockStars}
                    </span>
                  </span>
                )}
                <PointerHand visible={!homeTapped && stage.id === pointedStageId} />
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  const backButton = (
    <PictureButton
      picture="⬅️"
      ariaLabel="Back to islands"
      onClick={() => {
        stopSpeaking();
        setSelectedStageId(null);
      }}
    />
  );

  // Stage 1: one letter at a time. Ollie says "Tap the A! A says ah…" and the child taps the A.
  if (selectedStageId === 1) {
    const isCompleted = activeProfile.completedLessonIds.includes(`letter-${activeLetter.letter}`);
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          {backButton}
          <OwlGuide
            line={tapLetterLine(activeLetter.letter)}
            speakKey={null}
            hint={activeLetter.emoji}
            isSpeaking={isSpeaking}
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeLetter.letter}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`rounded-3xl border-2 ${activeLetter.accentBg} ${activeLetter.accentBorder} p-5 flex items-center justify-between gap-4`}
          >
            <div className="flex items-center gap-4">
              <span className={`font-display text-7xl font-extrabold ${activeLetter.accentText}`}>
                {activeLetter.letter}
                <span className="text-5xl ml-1 opacity-75">{activeLetter.lowercase}</span>
              </span>
              <span className="text-7xl" aria-hidden="true">
                {activeLetter.emoji}
              </span>
              {isCompleted && (
                <span className="text-4xl" aria-hidden="true">
                  ✅
                </span>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <PictureButton
                picture="🔊"
                ariaLabel="Hear sound"
                tone="sky"
                onClick={() => triggerSpeak((cb) => speakLetterLesson(activeLetter, cb))}
              />
              <PictureButton
                picture="🔤"
                ariaLabel="Spell the word"
                onClick={() =>
                  triggerSpeak((cb) => speakSpellWord(activeLetter.exampleWord, cb))
                }
              />
            </div>
          </motion.div>
        </AnimatePresence>

        {/* The drill: three big letter tiles, one of them is the right one. */}
        <div className="relative grid grid-cols-3 gap-4">
          {recogniseOptions.map((opt) => (
            <motion.button
              key={opt.letter}
              type="button"
              aria-label={opt.letter}
              animate={recogniseShake === opt.letter ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => void handleRecognisePick(opt.letter)}
              className={`min-h-[96px] rounded-3xl border-b-8 font-display text-5xl font-extrabold transition active:scale-95 ${
                recogniseDone[activeLetter.letter] && opt.letter === activeLetter.letter
                  ? 'bg-emerald-500 border-emerald-600 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {opt.letter}
              {opt.lowercase}
            </motion.button>
          ))}
          <StarBurst trigger={burst} />
        </div>

        <SpeakRepeatBox
          promptLabel={activeLetter.letter}
          targets={[activeLetter.letter, activeLetter.exampleWord, activeLetter.soundCue]}
          speechTarget={targetForLetter(activeLetter)}
          onListenAgain={() =>
            triggerSpeak((cb) =>
              speakPhonicsCue(activeLetter.letter, activeLetter.spokenHint, activeLetter.exampleWord, cb)
            )
          }
          onSuccess={() => {
            void recordProgress({
              starsDelta: 1,
              xpDelta: 15,
              completedLessonId: `letter-${activeLetter.letter}`,
              badgeHintId: 'voice-champ',
            });
          }}
        />

        {/* Alphabet strip: tap any letter to go there; ✅ marks learned ones. */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
          {ALPHABET_DATA.map((item, idx) => {
            const selected = idx === selectedLetterIdx;
            const learned = activeProfile.completedLessonIds.includes(`letter-${item.letter}`);
            return (
              <button
                key={item.letter}
                type="button"
                aria-label={`Letter ${item.letter}`}
                aria-current={selected ? 'true' : undefined}
                onClick={() => handleSelectLetter(idx)}
                className={`relative shrink-0 w-16 h-16 rounded-2xl font-display font-extrabold text-2xl flex items-center justify-center transition active:scale-95 ${
                  selected
                    ? 'bg-sky-500 text-white ring-4 ring-sky-300'
                    : learned
                      ? 'bg-emerald-50 text-emerald-800 border-2 border-emerald-200'
                      : 'bg-white text-slate-800 border-2 border-slate-200'
                }`}
              >
                {item.letter}
                {learned && !selected && (
                  <span className="absolute -top-1 -right-1 text-base" aria-hidden="true">
                    ✅
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Stages 3, 4, 5: spell the pictured word with letter tiles.
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        {backButton}
        <OwlGuide
          line={currentWord ? spellPromptLine(currentWord) : LINES.spellTheWord}
          speakKey={currentWord ? `spell-${currentWord.id}` : null}
          hint={currentWord?.emoji}
          isSpeaking={isSpeaking}
        />
      </div>

      {currentWord && (
        <>
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-8xl leading-none" aria-hidden="true">
                {currentWord.emoji}
              </span>
              <PictureButton
                picture="🔊"
                ariaLabel="Hear word"
                tone="sky"
                onClick={() => triggerSpeak((cb) => speak(spellPromptLine(currentWord), cb))}
              />
            </div>

            {/* Sound blocks: tap to hear each part of the word. */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {currentWord.phonemes.map((ph, i) => (
                <button
                  key={`${currentWord.id}-${ph}-${i}`}
                  type="button"
                  aria-label={`Sound ${ph}`}
                  onClick={() => {
                    playPop();
                    speak(graphemeSound(ph), { rate: 0.85 });
                  }}
                  className="min-w-[64px] min-h-[64px] px-4 rounded-2xl bg-sky-50 border-2 border-sky-200 text-sky-800 font-display font-extrabold text-2xl active:scale-95 transition"
                >
                  {/* While spelling by voice the letters would give the answer away. */}
                  {spellByVoice ? '🔊' : ph}
                </button>
              ))}
            </div>

            {spellByVoice ? (
              <div className="relative">
                <VoiceSpellBox
                  word={currentWord}
                  onSpelled={() => void completeSpelling()}
                  onNeedTiles={() => setTilesWordId(currentWord.id)}
                />
                <StarBurst trigger={burst} />
              </div>
            ) : (
            <>
            {/* Slots */}
            <div className="relative flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
              {currentWord.word.split('').map((_, slotIdx) => {
                const tileObj = tilePool.find((t) => t.id === placedTileIds[slotIdx]);
                return (
                  <motion.div
                    key={`${currentWord.id}-slot-${slotIdx}`}
                    animate={tileObj ? { scale: [0.85, 1.08, 1] } : { scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center font-display text-3xl font-extrabold ${
                      tileObj
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : 'bg-white border-dashed border-slate-300'
                    }`}
                  >
                    {tileObj?.char}
                  </motion.div>
                );
              })}
              <StarBurst trigger={burst} />
            </div>

            {/* Tiles */}
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {tilePool.map((tile) => {
                const used = placedTileIds.includes(tile.id);
                return (
                  <motion.button
                    key={tile.id}
                    type="button"
                    aria-label={`Tile ${tile.char}`}
                    whileTap={{ scale: 0.9 }}
                    disabled={used || spellingCompleted}
                    onClick={() => void handlePlaceTile(tile)}
                    className={`min-w-[64px] min-h-[64px] px-4 rounded-2xl font-display text-3xl font-extrabold border-b-4 transition ${
                      used
                        ? 'bg-slate-200 border-slate-200 text-slate-400 opacity-40'
                        : 'bg-orange-500 border-orange-600 text-white'
                    }`}
                  >
                    {tile.char}
                  </motion.button>
                );
              })}
            </div>
            </>
            )}

            <div className="flex items-center justify-center gap-4">
              {!spellByVoice && (
                <PictureButton
                  picture="🧽"
                  ariaLabel="Clear"
                  onClick={() => setSpellingSeed((s) => s + 1)}
                />
              )}
              {spellingCompleted && (
                <PictureButton
                  picture="➡️"
                  ariaLabel="Next word"
                  tone="emerald"
                  size="lg"
                  onClick={() => setWordIndex((i) => (i + 1) % stageWords.length)}
                />
              )}
            </div>
          </div>

          {/* One mic at a time: while spelling by voice, the say-it box waits. A single sound has no
              word to say (Azure would expect the letter name, not the sound). */}
          {!spellByVoice && currentWord.word.length > 1 && <SpeakRepeatBox
            promptLabel={currentWord.word}
            targets={[currentWord.word]}
            speechTarget={targetForWord(currentWord, 'word')}
            onListenAgain={() => triggerSpeak((cb) => speakSpellWord(currentWord.word, cb))}
            onSuccess={() => {
              void recordProgress({
                starsDelta: 1,
                xpDelta: 15,
                masteredWord: currentWord.word,
                badgeHintId: 'voice-champ',
              });
            }}
          />}

          {/* Word strip: pictures of every word in this stage; ✅ marks spelled ones. */}
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
            {stageWords.map((item, idx) => {
              const selected = idx === wordIndex;
              const mastered = activeProfile.masteredWords.includes(item.word);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Word ${item.word}`}
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => {
                    playPop();
                    setWordIndex(idx);
                  }}
                  className={`relative shrink-0 w-16 h-16 rounded-2xl text-4xl flex items-center justify-center transition active:scale-95 ${
                    selected
                      ? 'bg-orange-100 ring-4 ring-orange-400'
                      : mastered
                        ? 'bg-emerald-50 border-2 border-emerald-200'
                        : 'bg-white border-2 border-slate-200'
                  }`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  {mastered && !selected && (
                    <span className="absolute -top-1 -right-1 text-base" aria-hidden="true">
                      ✅
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Lock,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ALPHABET_DATA,
  LEARNING_STAGES,
  STAGE_MAP_BANNER,
  WORD_CURRICULUM,
} from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSnap, playSuccessChime, playTryAgainTone } from '../utils/soundFx';
import { speak, speakPhonicsCue, speakSpellWord } from '../utils/speech';
import { MascotGuide } from './MascotGuide';
import { SpeakRepeatBox } from './SpeakRepeatBox';
import type { AppTab, PhonicsLetter, WordItem } from '../types';

interface StagesViewProps {
  onNavigateTab: (tab: AppTab) => void;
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

  // Recognition mini-check state for Stage 1
  const [recogniseDone, setRecogniseDone] = useState<Record<string, boolean>>({});
  const [recogniseShake, setRecogniseShake] = useState<string | null>(null);

  // Spelling studio state for Stages 3-5
  const [wordIndex, setWordIndex] = useState(0);
  const [tilePool, setTilePool] = useState<Array<{ id: string; char: string }>>([]);
  const [placedTileIds, setPlacedTileIds] = useState<string[]>([]);
  const [spellingCompleted, setSpellingCompleted] = useState(false);
  const [spellingSeed, setSpellingSeed] = useState(1);

  const activeLetter: PhonicsLetter = ALPHABET_DATA[selectedLetterIdx] || ALPHABET_DATA[0];

  const stageWords = useMemo(() => {
    if (!selectedStageId || selectedStageId < 3) return [];
    return WORD_CURRICULUM.filter((w) => w.stage === selectedStageId);
  }, [selectedStageId]);

  const currentWord: WordItem | undefined = stageWords[wordIndex] || stageWords[0];

  useEffect(() => {
    if (currentWord) {
      setTilePool(shuffleLetters(currentWord.word, spellingSeed + wordIndex));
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
    if (stageId === 1) {
      triggerSpeak((cb) =>
        speakPhonicsCue(activeLetter.letter, activeLetter.spokenHint, activeLetter.exampleWord, cb)
      );
    } else {
      const firstW = WORD_CURRICULUM.find((w) => w.stage === stageId);
      if (firstW) {
        triggerSpeak((cb) => speak(`Stage ${stageId}! Let's spell ${firstW.word}!`, cb));
      }
    }
  };

  const handleSelectLetter = (index: number) => {
    playPop();
    setSelectedLetterIdx(index);
    const item = ALPHABET_DATA[index];
    triggerSpeak((cb) => speakPhonicsCue(item.letter, item.spokenHint, item.exampleWord, cb));
  };

  const handleRecognisePick = async (chosenLetter: string) => {
    if (chosenLetter === activeLetter.letter) {
      playSuccessChime();
      setRecogniseDone((prev) => ({ ...prev, [activeLetter.letter]: true }));
      speak(`Yes! That is ${activeLetter.letter} for ${activeLetter.exampleWord}!`);
      await recordProgress({
        starsDelta: 1,
        xpDelta: 10,
        completedLessonId: `letter-${activeLetter.letter}`,
      });
    } else {
      playTryAgainTone();
      setRecogniseShake(chosenLetter);
      speak(`That is ${chosenLetter}. Find ${activeLetter.letter}!`);
      setTimeout(() => setRecogniseShake(null), 400);
    }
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

      if (updated.length === currentWord.word.length) {
        setSpellingCompleted(true);
        playSuccessChime();
        setTimeout(() => {
          triggerSpeak((cb) => speak(`Awesome! You spelled ${currentWord.word}!`, cb));
        }, 250);
        await recordProgress({
          starsDelta: 2,
          xpDelta: 20,
          completedLessonId: currentWord.id,
          masteredWord: currentWord.word,
        });
      }
    } else {
      playTryAgainTone();
      speak(`Try again! Look for ${expectedChar}`);
    }
  };

  // Stage Overview Map
  if (selectedStageId === null) {
    return (
      <div className="space-y-5">
        {/* Hero Banner */}
        <div className="relative rounded-3xl overflow-hidden border border-slate-200 shadow-sm min-h-[190px] sm:min-h-[220px] flex items-end">
          <img
            src={STAGE_MAP_BANNER}
            alt="PhonicsSprout Learning Adventure Hills"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/85 via-slate-900/35 to-transparent" />
          <div className="relative z-10 w-full p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-amber-300">
                {activeProfile.name}'s Learning Path · Stage {activeProfile.currentStage} of 5
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1 text-balance">
                Learn Phonics, Joining & Spelling
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                {activeProfile.completedLessonIds.length} lessons done · {activeProfile.masteredWords.length} words spelled
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenStage(1)}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-orange-500 text-white text-sm font-bold shadow-md hover:bg-orange-600 active:scale-[0.98] transition flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>Start Learning</span>
            </button>
          </div>
        </div>

        <MascotGuide
          avatarId={activeProfile.avatarId}
          message={`Hi ${activeProfile.name}! Pick a stage below to hear letter sounds, join alphabets, and spell words.`}
          isSpeaking={isSpeaking}
          onSpeak={() =>
            triggerSpeak((cb) =>
              speak(
                `Hi ${activeProfile.name}! Pick a stage below to hear letter sounds, join alphabets, and spell words.`,
                cb
              )
            )
          }
          actionLabel="Hear Guide"
        />

        {/* 5 Learning Stages Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {LEARNING_STAGES.map((stage, idx) => {
            const unlocked = stage.id <= 2 || activeProfile.stars >= stage.unlockStars;
            const completedInStage =
              stage.id === 1
                ? activeProfile.completedLessonIds.filter((id) => id.startsWith('letter-')).length
                : stage.id === 2
                  ? activeProfile.completedLessonIds.filter((id) => id.startsWith('join-')).length
                  : activeProfile.completedLessonIds.filter((id) =>
                      WORD_CURRICULUM.some((w) => w.stage === stage.id && w.id === id)
                    ).length;

            const pct = Math.min(100, Math.round((completedInStage / stage.lessonCount) * 100));

            return (
              <motion.button
                key={stage.id}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.25 }}
                onClick={() => {
                  if (unlocked) {
                    handleOpenStage(stage.id);
                  } else {
                    playTryAgainTone();
                    speak(`Earn ${stage.unlockStars} stars to unlock ${stage.title}!`);
                  }
                }}
                className={`text-left rounded-2xl border p-4 sm:p-5 transition relative overflow-hidden flex flex-col justify-between min-h-[168px] ${
                  unlocked
                    ? 'bg-white border-slate-200 hover:border-sky-300 shadow-sm active:scale-[0.99]'
                    : 'bg-slate-100/80 border-slate-200 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`w-9 h-9 rounded-xl ${
                        unlocked ? stage.colorClass : 'bg-slate-400'
                      } text-white font-display font-extrabold text-base flex items-center justify-center shrink-0`}
                    >
                      {stage.id}
                    </span>

                    {unlocked ? (
                      <span className="text-xs font-semibold text-slate-500 tabular-nums">
                        {completedInStage}/{stage.lessonCount} done
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{stage.unlockStars} stars</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 mt-3">{stage.title}</h2>
                  <p className="text-xs font-semibold text-sky-700 mt-0.5">{stage.subtitle}</p>
                  <p className="text-sm text-slate-600 mt-1.5 leading-snug">{stage.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${stage.colorClass} rounded-full transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-0.5 whitespace-nowrap">
                    {unlocked ? 'Open' : 'Locked'}
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  // Stage 1: Interactive A-Z Phonics, Recognition & Repeat
  if (selectedStageId === 1) {
    const isCompleted = activeProfile.completedLessonIds.includes(`letter-${activeLetter.letter}`);
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedStageId(null)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Stages</span>
          </button>
          <div className="text-right">
            <p className="text-xs font-semibold text-sky-700">Stage 1 · Letter Land</p>
            <p className="text-sm font-bold text-slate-900">Tap a letter to hear & repeat</p>
          </div>
        </div>

        {/* Main Interactive Phonics Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeLetter.letter}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={`rounded-2xl border ${activeLetter.accentBg} ${activeLetter.accentBorder} p-5 flex flex-col sm:flex-row items-center justify-between gap-4`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 rounded-2xl bg-white shadow-sm border border-white flex items-center justify-center">
                    <span className={`font-display text-5xl font-extrabold ${activeLetter.accentText}`}>
                      {activeLetter.letter}
                      <span className="text-3xl ml-1 opacity-75">{activeLetter.lowercase}</span>
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <span>Sound {activeLetter.phoneme}</span>
                      <span aria-hidden="true">·</span>
                      <span>"{activeLetter.soundCue}"</span>
                      {isCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-bold">Learned</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                      {activeLetter.emoji} {activeLetter.exampleWord}
                    </h2>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                      {activeLetter.spokenHint}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() =>
                      triggerSpeak((cb) =>
                        speakPhonicsCue(
                          activeLetter.letter,
                          activeLetter.spokenHint,
                          activeLetter.exampleWord,
                          cb
                        )
                      )
                    }
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-sky-700 active:scale-[0.98] transition whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Hear Sound</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerSpeak((cb) => speakSpellWord(activeLetter.exampleWord, cb))
                    }
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 text-orange-500" />
                    <span>Spell {activeLetter.exampleWord}</span>
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Quick Recognition Check */}
            <div className="rounded-2xl border border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Recognise the Letter</p>
                  <p className="text-sm font-bold text-slate-900">
                    Tap the letter "{activeLetter.letter}" to earn a star
                  </p>
                </div>
                {recogniseDone[activeLetter.letter] && (
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Check className="w-4 h-4" /> Great!
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {recogniseOptions.map((opt) => (
                  <motion.button
                    key={opt.letter}
                    type="button"
                    animate={
                      recogniseShake === opt.letter ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }
                    }
                    transition={{ duration: 0.25 }}
                    onClick={() => void handleRecognisePick(opt.letter)}
                    className={`min-h-[56px] rounded-2xl border font-display text-2xl font-extrabold transition active:scale-[0.96] ${
                      recogniseDone[activeLetter.letter] && opt.letter === activeLetter.letter
                        ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-sky-50 hover:border-sky-300'
                    }`}
                  >
                    {opt.letter} {opt.lowercase}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Voice Repeat Challenge */}
            <SpeakRepeatBox
              promptLabel={`Say "${activeLetter.letter}" or "${activeLetter.exampleWord}"`}
              targets={[activeLetter.letter, activeLetter.exampleWord, activeLetter.soundCue]}
              onListenAgain={() =>
                triggerSpeak((cb) =>
                  speakPhonicsCue(
                    activeLetter.letter,
                    activeLetter.spokenHint,
                    activeLetter.exampleWord,
                    cb
                  )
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
          </div>

          {/* A-Z Picker Grid */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">Alphabet A–Z</h3>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {
                  activeProfile.completedLessonIds.filter((id) => id.startsWith('letter-'))
                    .length
                }
                /26 learned
              </span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-7 lg:grid-cols-5 gap-2">
              {ALPHABET_DATA.map((item, idx) => {
                const selected = idx === selectedLetterIdx;
                const learned = activeProfile.completedLessonIds.includes(`letter-${item.letter}`);
                return (
                  <button
                    key={item.letter}
                    type="button"
                    onClick={() => handleSelectLetter(idx)}
                    className={`min-h-[48px] rounded-xl font-display font-bold text-lg relative flex items-center justify-center transition active:scale-[0.95] ${
                      selected
                        ? 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-300'
                        : learned
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.letter}
                    {learned && !selected && (
                      <Check className="w-3 h-3 text-emerald-600 absolute top-1 right-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Stages 3, 4, 5: Interactive Spelling & Sound-Out Studio
  const activeStageMeta = LEARNING_STAGES.find((s) => s.id === selectedStageId);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setSelectedStageId(null)}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Stages</span>
        </button>
        <div className="text-right">
          <p className="text-xs font-semibold text-orange-600">{activeStageMeta?.title}</p>
          <p className="text-sm font-bold text-slate-900">{activeStageMeta?.subtitle}</p>
        </div>
      </div>

      {currentWord && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Spelling Board */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <span className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-4xl flex items-center justify-center shrink-0">
                  {currentWord.emoji}
                </span>
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Word {wordIndex + 1} of {stageWords.length}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    Spell This Word
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">{currentWord.hint}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  triggerSpeak((cb) => speak(`${currentWord.word}. ${currentWord.hint}`, cb))
                }
                className="min-h-[48px] px-4 py-2 rounded-2xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-sky-700 active:scale-[0.97] transition whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>Hear Word</span>
              </button>
            </div>

            {/* Phoneme Sound-Out Buttons */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">
                Tap each sound block to hear how the word joins:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {currentWord.phonemes.map((ph, i) => (
                  <button
                    key={`${currentWord.id}-${ph}-${i}`}
                    type="button"
                    onClick={() => {
                      playPop();
                      speak(ph, { rate: 0.85 });
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 font-display font-bold text-base hover:bg-sky-100 active:scale-[0.96] transition"
                  >
                    {ph.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Spelling Slots */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
                {currentWord.word.split('').map((expectedChar, slotIdx) => {
                  const placedId = placedTileIds[slotIdx];
                  const tileObj = tilePool.find((t) => t.id === placedId);
                  return (
                    <motion.div
                      key={`${currentWord.id}-slot-${slotIdx}`}
                      animate={tileObj ? { scale: [0.85, 1.08, 1] } : { scale: 1 }}
                      transition={{ duration: 0.2 }}
                      className={`w-13 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center font-display text-2xl sm:text-3xl font-extrabold ${
                        tileObj
                          ? 'bg-emerald-500 border-emerald-600 text-white shadow-sm'
                          : 'bg-white border-dashed border-slate-300 text-slate-300'
                      }`}
                    >
                      {tileObj ? tileObj.char : expectedChar === '' ? '' : '?'}
                    </motion.div>
                  );
                })}
              </div>

              {/* Letter Tiles */}
              <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
                {tilePool.map((tile) => {
                  const used = placedTileIds.includes(tile.id);
                  return (
                    <motion.button
                      key={tile.id}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      disabled={used || spellingCompleted}
                      onClick={() => void handlePlaceTile(tile)}
                      className={`min-w-[52px] min-h-[52px] px-4 py-2 rounded-2xl font-display text-2xl font-extrabold border transition ${
                        used
                          ? 'bg-slate-200 border-slate-200 text-slate-400 opacity-40 cursor-default'
                          : 'bg-orange-500 border-orange-600 text-white shadow-sm hover:bg-orange-600'
                      }`}
                    >
                      {tile.char}
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSpellingSeed((s) => s + 1)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Tiles</span>
                </button>

                {spellingCompleted && (
                  <button
                    type="button"
                    onClick={() => setWordIndex((i) => (i + 1) % stageWords.length)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700 transition"
                  >
                    <Star className="w-4 h-4 fill-current" />
                    <span>Next Word</span>
                  </button>
                )}
              </div>
            </div>

            <SpeakRepeatBox
              promptLabel={`Repeat the word "${currentWord.word}"`}
              targets={[currentWord.word]}
              onListenAgain={() => triggerSpeak((cb) => speakSpellWord(currentWord.word, cb))}
              onSuccess={() => {
                void recordProgress({
                  starsDelta: 1,
                  xpDelta: 15,
                  masteredWord: currentWord.word,
                  badgeHintId: 'voice-champ',
                });
              }}
            />
          </div>

          {/* Word Deck List */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-3">Words in This Stage</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {stageWords.map((item, idx) => {
                const selected = idx === wordIndex;
                const mastered = activeProfile.masteredWords.includes(item.word);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playPop();
                      setWordIndex(idx);
                      speak(item.word);
                    }}
                    className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition ${
                      selected
                        ? 'bg-orange-500 border-orange-600 text-white shadow-sm'
                        : mastered
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-display font-bold text-base">
                      <span>{item.emoji}</span>
                      <span>{item.word}</span>
                    </span>
                    {mastered && !selected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

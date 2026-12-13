import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Play, RotateCcw, Star, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { ALPHABET_DATA, WORD_CURRICULUM } from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import {
  playPop,
  playSnap,
  playSuccessChime,
  playTryAgainTone,
  playVictoryFanfare,
} from '../utils/soundFx';
import { speak } from '../utils/speech';
import { MascotGuide } from './MascotGuide';
import { SpeakRepeatBox } from './SpeakRepeatBox';

type QuestionKind = 'recognise-letter' | 'recognise-word' | 'spell-word' | 'speak-repeat';

interface QuizQuestion {
  id: string;
  kind: QuestionKind;
  prompt: string;
  spokenPrompt: string;
  target: string;
  emoji: string;
  options: Array<{ label: string; emoji?: string }>;
}

function buildQuizRound(stageFilter: number, roundSeed: number): QuizQuestion[] {
  const letters = ALPHABET_DATA;
  const words = WORD_CURRICULUM.filter((w) =>
    stageFilter === 0 ? true : w.stage <= Math.max(3, stageFilter)
  );

  const l1 = letters[(roundSeed * 3 + 1) % letters.length];
  const l2 = letters[(roundSeed * 5 + 7) % letters.length];
  const l3 = letters[(roundSeed * 7 + 12) % letters.length];
  const l4 = letters[(roundSeed * 2 + 19) % letters.length];

  const w1 = words[(roundSeed * 2) % words.length];
  const w2 = words[(roundSeed * 3 + 1) % words.length];
  const w3 = words[(roundSeed * 4 + 2) % words.length];
  const w4 = words[(roundSeed * 5 + 3) % words.length];

  const q1Options = [l1, l2, l3, l4]
    .filter((v, i, arr) => arr.findIndex((x) => x.letter === v.letter) === i)
    .slice(0, 4);
  while (q1Options.length < 4) {
    const extra = letters[(q1Options.length + roundSeed) % letters.length];
    if (!q1Options.some((o) => o.letter === extra.letter)) q1Options.push(extra);
  }

  const q2Options = [w1, w2, w3, w4]
    .filter((v, i, arr) => arr.findIndex((x) => x.word === v.word) === i)
    .slice(0, 4);
  while (q2Options.length < 4) {
    const extra = WORD_CURRICULUM[(q2Options.length + roundSeed) % WORD_CURRICULUM.length];
    if (!q2Options.some((o) => o.word === extra.word)) q2Options.push(extra);
  }

  const shuffleArr = <T,>(arr: T[]): T[] => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = (roundSeed * 11 + i * 5) % (i + 1);
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };

  return [
    {
      id: `q1-${roundSeed}`,
      kind: 'recognise-letter',
      prompt: `Which letter says "${l1.soundCue}" as in ${l1.exampleWord}?`,
      spokenPrompt: `Tap the letter that says ${l1.soundCue}, as in ${l1.exampleWord}!`,
      target: l1.letter,
      emoji: l1.emoji,
      options: shuffleArr(q1Options).map((o) => ({ label: o.letter })),
    },
    {
      id: `q2-${roundSeed}`,
      kind: 'recognise-word',
      prompt: `Find the word "${w1.word}"`,
      spokenPrompt: `Tap the card that spells ${w1.word}!`,
      target: w1.word,
      emoji: w1.emoji,
      options: shuffleArr(q2Options).map((o) => ({ label: o.word, emoji: o.emoji })),
    },
    {
      id: `q3-${roundSeed}`,
      kind: 'spell-word',
      prompt: `Spell the word ${w2.word}`,
      spokenPrompt: `Let's spell ${w2.word}! Tap the letters in order.`,
      target: w2.word,
      emoji: w2.emoji,
      options: shuffleArr(w2.word.split('')).map((ch) => ({ label: ch })),
    },
    {
      id: `q4-${roundSeed}`,
      kind: 'recognise-letter',
      prompt: `Tap the starting letter for ${l2.exampleWord}`,
      spokenPrompt: `What letter starts the word ${l2.exampleWord}?`,
      target: l2.letter,
      emoji: l2.emoji,
      options: shuffleArr(q1Options).map((o) => ({ label: o.letter })),
    },
    {
      id: `q5-${roundSeed}`,
      kind: 'speak-repeat',
      prompt: `Say "${w3.word}" out loud!`,
      spokenPrompt: `Your turn to speak! Say ${w3.word} clearly!`,
      target: w3.word,
      emoji: w3.emoji,
      options: [],
    },
  ];
}

export const QuizArenaView: React.FC = () => {
  const { activeProfile, recordProgress } = useFamily();
  const [phase, setPhase] = useState<'ready' | 'playing' | 'summary'>('ready');
  const [stageFilter, setStageFilter] = useState<number>(0);
  const [roundSeed, setRoundSeed] = useState(1);
  const [qIndex, setQIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredState, setAnsweredState] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [spellProgress, setSpellProgress] = useState<number[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [startedAt, setStartedAt] = useState(Date.now());

  const questions = useMemo(
    () => buildQuizRound(stageFilter, roundSeed),
    [stageFilter, roundSeed]
  );

  const currentQ = questions[qIndex];

  useEffect(() => {
    if (phase === 'playing' && currentQ) {
      speak(currentQ.spokenPrompt, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
  }, [phase, qIndex, currentQ?.id]);

  const startQuiz = () => {
    playPop();
    setRoundSeed((s) => s + 1);
    setQIndex(0);
    setCorrectCount(0);
    setAnsweredState('idle');
    setSpellProgress([]);
    setStartedAt(Date.now());
    setPhase('playing');
  };

  const advanceOrFinish = async (wasCorrect: boolean) => {
    const nextCorrect = wasCorrect ? correctCount + 1 : correctCount;
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setAnsweredState('idle');
      setSpellProgress([]);
    } else {
      setPhase('summary');
      playVictoryFanfare();
      const scorePct = Math.round((nextCorrect / questions.length) * 100);
      const starsEarned = Math.max(1, nextCorrect);
      const durationSeconds = Math.max(10, Math.round((Date.now() - startedAt) / 1000));
      speak(`Quiz complete! You got ${nextCorrect} out of ${questions.length} and earned ${starsEarned} stars!`);
      await recordProgress({
        starsDelta: starsEarned,
        xpDelta: starsEarned * 15,
        badgeHintId: 'quiz-whiz',
        quizLog: {
          mode: 'quiz',
          stageId: Math.max(1, stageFilter || activeProfile.currentStage),
          score: scorePct,
          starsEarned,
          durationSeconds,
        },
      });
    }
  };

  const handleOptionPick = (label: string) => {
    if (!currentQ || answeredState === 'correct') return;

    if (label === currentQ.target) {
      playSuccessChime();
      setAnsweredState('correct');
      setCorrectCount((c) => c + 1);
      speak(`Correct! ${currentQ.target}!`);
      setTimeout(() => {
        void advanceOrFinish(true);
      }, 950);
    } else {
      playTryAgainTone();
      setAnsweredState('wrong');
      speak(`Not quite, that is ${label}. Try again!`);
      setTimeout(() => setAnsweredState('idle'), 500);
    }
  };

  const handleSpellTilePick = (optionIdx: number, char: string) => {
    if (!currentQ || answeredState === 'correct') return;
    if (spellProgress.includes(optionIdx)) return;

    const expectedChar = currentQ.target[spellProgress.length];
    if (char === expectedChar) {
      playSnap();
      speak(char, { rate: 0.95 });
      const next = [...spellProgress, optionIdx];
      setSpellProgress(next);

      if (next.length === currentQ.target.length) {
        playSuccessChime();
        setAnsweredState('correct');
        setCorrectCount((c) => c + 1);
        setTimeout(() => {
          speak(`You spelled ${currentQ.target}!`);
        }, 200);
        setTimeout(() => {
          void advanceOrFinish(true);
        }, 1150);
      }
    } else {
      playTryAgainTone();
      speak(`Look for ${expectedChar}`);
    }
  };

  if (phase === 'ready') {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold text-violet-700">Voice-Guided Assessment</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Phonics & Spelling Quiz</h1>
        </div>

        <MascotGuide
          avatarId={activeProfile.avatarId}
          message="Ready for a 5-question challenge? You will recognise letters, spell words, and speak aloud!"
          isSpeaking={isSpeaking}
          onSpeak={() =>
            speak(
              'Ready for a 5-question challenge? You will recognise letters, spell words, and speak aloud!',
              { onStart: () => setIsSpeaking(true), onEnd: () => setIsSpeaking(false) }
            )
          }
        />

        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div>
            <p className="text-sm font-bold text-slate-900 mb-2.5">Choose Quiz Focus</p>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 0, label: 'All Mixed Stages' },
                { id: 1, label: 'Stage 1 · Letters' },
                { id: 3, label: 'Stage 3 · CVC Words' },
                { id: 4, label: 'Stage 4 · Blends' },
                { id: 5, label: 'Stage 5 · Super Words' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playPop();
                    setStageFilter(item.id);
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                    stageFilter === item.id
                      ? 'bg-violet-600 border-violet-700 text-white shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { title: 'Recognise', desc: 'Pick matching letters' },
              { title: 'Word Match', desc: 'Hear & find words' },
              { title: 'Spell It', desc: 'Tap letters in order' },
              { title: 'Speak Up', desc: 'Repeat aloud for stars' },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5"
              >
                <p className="text-sm font-bold text-slate-900">{card.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{card.desc}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={startQuiz}
            className="w-full sm:w-auto min-h-[52px] px-8 py-3 rounded-2xl bg-orange-500 text-white text-base font-extrabold shadow-sm hover:bg-orange-600 active:scale-[0.98] transition flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start 5-Question Quiz</span>
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    const starsEarned = Math.max(1, correctCount);
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm text-center max-w-xl mx-auto space-y-5"
      >
        <div className="w-20 h-20 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <Award className="w-10 h-10" />
        </div>
        <div>
          <p className="text-xs font-bold text-violet-700">Quiz Complete</p>
          <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
            Awesome Job, {activeProfile.name}!
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            You answered {correctCount} out of {questions.length} questions right.
          </p>
        </div>

        <div className="flex items-center justify-center gap-6 py-3 bg-slate-50 rounded-2xl border border-slate-200">
          <div>
            <p className="text-xs font-semibold text-slate-500">Score</p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {Math.round((correctCount / questions.length) * 100)}%
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div>
            <p className="text-xs font-semibold text-slate-500">Stars Earned</p>
            <p className="text-2xl font-extrabold text-amber-600 tabular-nums inline-flex items-center gap-1">
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />+{starsEarned}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={startQuiz}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Another Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('ready')}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold hover:bg-slate-200 transition"
          >
            Change Focus
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Progress Bar */}
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-bold text-slate-600 tabular-nums">
          Question {qIndex + 1} / {questions.length}
        </span>
        <div className="flex-1 h-2.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-violet-600 rounded-full transition-all duration-300"
            style={{ width: `${((qIndex + 1) / questions.length) * 100}%` }}
          />
        </div>
        <span className="text-xs font-bold text-amber-700 tabular-nums inline-flex items-center gap-1">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
          {correctCount}
        </span>
      </div>

      {currentQ && (
        <motion.div
          key={currentQ.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-200 text-4xl flex items-center justify-center shrink-0">
                {currentQ.emoji}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {currentQ.prompt}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => speak(currentQ.spokenPrompt)}
              className="min-h-[48px] min-w-[48px] px-4 py-2 rounded-2xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-sky-700 shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span className="hidden sm:inline">Repeat</span>
            </button>
          </div>

          {(currentQ.kind === 'recognise-letter' || currentQ.kind === 'recognise-word') && (
            <div className="grid grid-cols-2 gap-3">
              {currentQ.options.map((opt) => {
                const isTarget = opt.label === currentQ.target;
                const highlightCorrect = answeredState === 'correct' && isTarget;
                return (
                  <motion.button
                    key={opt.label}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleOptionPick(opt.label)}
                    className={`min-h-[76px] p-4 rounded-2xl border-2 font-display text-2xl sm:text-3xl font-extrabold flex items-center justify-center gap-2 transition ${
                      highlightCorrect
                        ? 'bg-emerald-500 border-emerald-600 text-white shadow-md'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-sky-50 hover:border-sky-300'
                    }`}
                  >
                    {opt.emoji && <span>{opt.emoji}</span>}
                    <span>{opt.label}</span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {currentQ.kind === 'spell-word' && (
            <div className="space-y-5">
              <div className="flex items-center justify-center gap-2.5 flex-wrap bg-slate-50 rounded-2xl p-4 border border-slate-200">
                {currentQ.target.split('').map((_, idx) => {
                  const optIdx = spellProgress[idx];
                  const char = optIdx !== undefined ? currentQ.options[optIdx]?.label : null;
                  return (
                    <div
                      key={`${currentQ.id}-slot-${idx}`}
                      className={`w-13 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex items-center justify-center font-display text-2xl font-extrabold ${
                        char
                          ? 'bg-emerald-500 border-emerald-600 text-white'
                          : 'bg-white border-dashed border-slate-300 text-slate-300'
                      }`}
                    >
                      {char || '?'}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-3 flex-wrap">
                {currentQ.options.map((opt, idx) => {
                  const used = spellProgress.includes(idx);
                  return (
                    <button
                      key={`${currentQ.id}-opt-${idx}`}
                      type="button"
                      disabled={used}
                      onClick={() => handleSpellTilePick(idx, opt.label)}
                      className={`min-w-[54px] min-h-[54px] px-4 py-2 rounded-2xl font-display text-2xl font-extrabold border transition ${
                        used
                          ? 'bg-slate-200 border-slate-200 text-slate-400 opacity-40'
                          : 'bg-orange-500 border-orange-600 text-white hover:bg-orange-600 active:scale-[0.94]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {currentQ.kind === 'speak-repeat' && (
            <SpeakRepeatBox
              promptLabel={`Say "${currentQ.target}" aloud!`}
              targets={[currentQ.target]}
              onListenAgain={() => speak(currentQ.target)}
              onSuccess={() => {
                setAnsweredState('correct');
                setCorrectCount((c) => c + 1);
                setTimeout(() => {
                  void advanceOrFinish(true);
                }, 1100);
              }}
            />
          )}

          {answeredState === 'correct' && (
            <div className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-700">
              <CheckCircle2 className="w-5 h-5" />
              <span>Great job! Moving to next...</span>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};

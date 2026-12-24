import React, { useEffect, useMemo, useState } from 'react';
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
import { OwlGuide } from './kid/OwlGuide';
import { PictureButton } from './kid/PictureButton';
import { StarBurst } from './kid/StarBurst';
import { SpeakRepeatBox } from './SpeakRepeatBox';
import {
  LINES,
  correctLine,
  lookForLine,
  notQuiteLine,
  quizFindWordPrompt,
  quizLetterSoundPrompt,
  quizSayPrompt,
  quizScoreLine,
  quizSpellPrompt,
  quizStartLetterPrompt,
  youSpelledLine,
} from '../data/voiceLines';
import { targetForWord, type SpeechTarget } from '../utils/pronunciation';

// Focus chips on the ready screen; `label` is the accessible name for grown-ups.
const QUIZ_FOCUS = [
  { id: 0, picture: '🌈', label: 'All stages' },
  { id: 1, picture: '🔤', label: 'Stage 1: Letters' },
  { id: 3, picture: '🐱', label: 'Stage 3: Short words' },
  { id: 4, picture: '🐠', label: 'Stage 4: Blends' },
  { id: 5, picture: '🚀', label: 'Stage 5: Super words' },
];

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

export function buildQuizRound(stageFilter: number, roundSeed: number): QuizQuestion[] {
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
      spokenPrompt: quizLetterSoundPrompt(l1),
      target: l1.letter,
      emoji: l1.emoji,
      options: shuffleArr(q1Options).map((o) => ({ label: o.letter })),
    },
    {
      id: `q2-${roundSeed}`,
      kind: 'recognise-word',
      prompt: `Find the word "${w1.word}"`,
      spokenPrompt: quizFindWordPrompt(w1.word),
      target: w1.word,
      emoji: w1.emoji,
      options: shuffleArr(q2Options).map((o) => ({ label: o.word, emoji: o.emoji })),
    },
    {
      id: `q3-${roundSeed}`,
      kind: 'spell-word',
      prompt: `Spell the word ${w2.word}`,
      spokenPrompt: quizSpellPrompt(w2.word),
      target: w2.word,
      emoji: w2.emoji,
      options: shuffleArr(w2.word.split('')).map((ch) => ({ label: ch })),
    },
    {
      id: `q4-${roundSeed}`,
      kind: 'recognise-letter',
      prompt: `Tap the starting letter for ${l2.exampleWord}`,
      spokenPrompt: quizStartLetterPrompt(l2.exampleWord),
      target: l2.letter,
      emoji: l2.emoji,
      options: shuffleArr(q1Options).map((o) => ({ label: o.letter })),
    },
    {
      id: `q5-${roundSeed}`,
      kind: 'speak-repeat',
      prompt: `Say "${w3.word}" out loud!`,
      spokenPrompt: quizSayPrompt(w3.word),
      target: w3.word,
      emoji: w3.emoji,
      options: [],
    },
  ];
}

/** Quiz "say it" questions are curriculum words; score every sound of the word. */
function quizSpeechTarget(word: string): SpeechTarget | undefined {
  const item = WORD_CURRICULUM.find((w) => w.word === word);
  return item ? targetForWord(item, 'quiz') : undefined;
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
  // Bumped on each correct answer to fire a star burst.
  const [burst, setBurst] = useState(0);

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
      speak(LINES.quizComplete);
      speak(quizScoreLine(nextCorrect, questions.length, starsEarned), { queue: true });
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
      setBurst((b) => b + 1);
      setCorrectCount((c) => c + 1);
      speak(correctLine(currentQ.target));
      setTimeout(() => {
        void advanceOrFinish(true);
      }, 950);
    } else {
      playTryAgainTone();
      setAnsweredState('wrong');
      speak(notQuiteLine(label));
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
        setBurst((b) => b + 1);
        setCorrectCount((c) => c + 1);
        setTimeout(() => {
          speak(youSpelledLine(currentQ.target));
        }, 200);
        setTimeout(() => {
          void advanceOrFinish(true);
        }, 1150);
      }
    } else {
      playTryAgainTone();
      speak(lookForLine(expectedChar));
    }
  };

  if (phase === 'ready') {
    return (
      <div className="flex flex-col items-center gap-8 py-4">
        <OwlGuide line={LINES.quizReady} speakKey="quiz-ready" hint="❓" isSpeaking={isSpeaking} />

        <motion.button
          type="button"
          aria-label="Play quiz"
          onClick={startQuiz}
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="w-36 h-36 rounded-full bg-orange-500 border-b-8 border-orange-600 text-white text-7xl flex items-center justify-center shadow-xl active:scale-95"
        >
          <span aria-hidden="true" className="ml-2">
            ▶
          </span>
        </motion.button>

        {/* Optional focus, mostly for grown-ups: small picture chips, all stages by default. */}
        <div className="flex flex-wrap justify-center gap-2">
          {QUIZ_FOCUS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={stageFilter === item.id}
              onClick={() => {
                playPop();
                setStageFilter(item.id);
              }}
              className={`w-16 h-16 rounded-2xl text-3xl flex items-center justify-center border-2 transition active:scale-95 ${
                stageFilter === item.id
                  ? 'bg-violet-100 border-violet-400 ring-4 ring-violet-200'
                  : 'bg-white border-slate-200 opacity-70'
              }`}
            >
              <span aria-hidden="true">{item.picture}</span>
            </button>
          ))}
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
        className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 text-center max-w-xl mx-auto space-y-6"
      >
        <div className="text-7xl" aria-hidden="true">
          🏆
        </div>
        <div
          className="flex flex-wrap items-center justify-center gap-2"
          aria-label={`${starsEarned} stars`}
          role="img"
        >
          {Array.from({ length: starsEarned }, (_, i) => (
            <motion.span
              key={i}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.2 + i * 0.15, type: 'spring' }}
              className="text-5xl"
            >
              ⭐
            </motion.span>
          ))}
        </div>
        <div className="flex items-center justify-center gap-5">
          <PictureButton picture="🔁" ariaLabel="Play again" tone="orange" size="lg" onClick={startQuiz} />
          <PictureButton picture="🏠" ariaLabel="Back to start" size="lg" onClick={() => setPhase('ready')} />
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Progress: one dot per question. */}
      <div className="flex items-center justify-center gap-3">
        {questions.map((q, i) => (
          <span
            key={q.id}
            data-testid="quiz-dot"
            className={`w-5 h-5 rounded-full transition ${
              i < qIndex ? 'bg-emerald-500' : i === qIndex ? 'bg-violet-500 ring-4 ring-violet-200' : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {currentQ && (
        <motion.div
          key={currentQ.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-7 space-y-6"
        >
          <div className="flex items-center justify-center gap-5">
            <motion.span
              aria-hidden="true"
              animate={isSpeaking ? { rotate: [0, -6, 6, 0] } : { rotate: 0 }}
              transition={{ duration: 0.6, repeat: isSpeaking ? Infinity : 0 }}
              className="text-8xl leading-none"
            >
              {currentQ.emoji}
            </motion.span>
            <PictureButton
              picture="🔊"
              ariaLabel="Hear again"
              tone="sky"
              onClick={() =>
                speak(currentQ.spokenPrompt, {
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                })
              }
            />
          </div>

          {(currentQ.kind === 'recognise-letter' || currentQ.kind === 'recognise-word') && (
            <div className="grid grid-cols-2 gap-4">
              {currentQ.options.map((opt) => {
                const highlightCorrect = answeredState === 'correct' && opt.label === currentQ.target;
                return (
                  <motion.button
                    key={opt.label}
                    type="button"
                    aria-label={opt.label}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleOptionPick(opt.label)}
                    className={`min-h-[96px] p-4 rounded-3xl border-b-8 font-display text-4xl font-extrabold flex items-center justify-center gap-2 transition ${
                      highlightCorrect
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {opt.emoji && <span aria-hidden="true">{opt.emoji}</span>}
                    <span>{opt.label}</span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {currentQ.kind === 'spell-word' && (
            <div className="space-y-5">
              <div className="flex items-center justify-center gap-2.5 flex-wrap bg-slate-50 rounded-2xl p-4 border-2 border-slate-200">
                {currentQ.target.split('').map((_, idx) => {
                  const optIdx = spellProgress[idx];
                  const char = optIdx !== undefined ? currentQ.options[optIdx]?.label : null;
                  return (
                    <div
                      key={`${currentQ.id}-slot-${idx}`}
                      className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center font-display text-3xl font-extrabold ${
                        char
                          ? 'bg-emerald-500 border-emerald-600 text-white'
                          : 'bg-white border-dashed border-slate-300'
                      }`}
                    >
                      {char}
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
                      aria-label={`Tile ${opt.label}`}
                      disabled={used}
                      onClick={() => handleSpellTilePick(idx, opt.label)}
                      className={`min-w-[72px] min-h-[72px] px-4 rounded-2xl font-display text-3xl font-extrabold border-b-4 transition ${
                        used
                          ? 'bg-slate-200 border-slate-200 text-slate-400 opacity-40'
                          : 'bg-orange-500 border-orange-600 text-white active:scale-95'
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
              promptLabel={currentQ.target}
              targets={[currentQ.target]}
              speechTarget={quizSpeechTarget(currentQ.target)}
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

          <StarBurst trigger={burst} />
        </motion.div>
      )}
    </div>
  );
};

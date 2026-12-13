import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock, Gamepad2, Rocket, Sparkles, Star, Volume2 } from 'lucide-react';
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

type MiniGameId = 'menu' | 'bubbles' | 'rocket' | 'memory';

const BUBBLE_COLORS = [
  'bg-sky-500 border-sky-600',
  'bg-orange-500 border-orange-600',
  'bg-emerald-500 border-emerald-600',
  'bg-violet-600 border-violet-700',
  'bg-rose-500 border-rose-600',
  'bg-amber-500 border-amber-600',
];

export const GameTimeView: React.FC = () => {
  const { activeProfile, familyPrefs, recordProgress } = useFamily();
  const [activeGame, setActiveGame] = useState<MiniGameId>('menu');
  const [sessionSeconds, setSessionSeconds] = useState(0);

  // Bubble Pop state
  const [bubbleRound, setBubbleRound] = useState(1);
  const [bubbleScore, setBubbleScore] = useState(0);

  // Rocket Word Builder state
  const [rocketWordIdx, setRocketWordIdx] = useState(0);
  const [rocketStep, setRocketStep] = useState(0);
  const [rocketLaunched, setRocketLaunched] = useState(false);

  // Memory Match state
  const [memorySeed, setMemorySeed] = useState(1);
  const [flippedIds, setFlippedIds] = useState<number[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);

  const sessionSecondsRef = useRef(0);
  sessionSecondsRef.current = sessionSeconds;

  // Track game time while inside a mini-game
  useEffect(() => {
    if (activeGame === 'menu') return;
    const timer = setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [activeGame]);

  const exitMiniGame = async () => {
    const elapsed = sessionSecondsRef.current;
    setActiveGame('menu');
    setSessionSeconds(0);
    if (elapsed >= 5) {
      await recordProgress({
        gameTimeDeltaSeconds: elapsed,
        badgeHintId: 'arcade-hero',
      });
    }
  };

  // Bubble Pop setup
  const bubbleData = useMemo(() => {
    const startIdx = (bubbleRound * 5) % ALPHABET_DATA.length;
    const target = ALPHABET_DATA[startIdx];
    const pool = [target];
    for (let i = 1; i < 8; i++) {
      const candidate = ALPHABET_DATA[(startIdx + i * 3) % ALPHABET_DATA.length];
      if (!pool.some((p) => p.letter === candidate.letter)) {
        pool.push(candidate);
      }
    }
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = (bubbleRound * 7 + i * 3) % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return { target, bubbles: shuffled };
  }, [bubbleRound]);

  useEffect(() => {
    if (activeGame === 'bubbles') {
      speak(`Pop the letter ${bubbleData.target.letter}, that says ${bubbleData.target.soundCue}!`);
    }
  }, [activeGame, bubbleRound]);

  const handlePopBubble = async (letter: string) => {
    if (letter === bubbleData.target.letter) {
      playSuccessChime();
      const nextScore = bubbleScore + 1;
      setBubbleScore(nextScore);
      speak(`Pop! ${letter}!`);
      if (nextScore % 3 === 0) {
        await recordProgress({
          starsDelta: 1,
          xpDelta: 15,
          gameTimeDeltaSeconds: sessionSeconds,
          badgeHintId: 'arcade-hero',
        });
        setSessionSeconds(0);
      }
      setTimeout(() => setBubbleRound((r) => r + 1), 450);
    } else {
      playTryAgainTone();
      speak(`That is ${letter}. Find ${bubbleData.target.letter}!`);
    }
  };

  // Rocket Word setup
  const cvcWords = useMemo(() => WORD_CURRICULUM.filter((w) => w.stage === 3), []);
  const rocketWord = cvcWords[rocketWordIdx % cvcWords.length];
  const rocketChoices = useMemo(() => {
    const base = rocketWord.word.split('');
    const extras = ['M', 'R', 'L', 'T'].filter((ch) => !base.includes(ch)).slice(0, 3);
    const all = [...base, ...extras].slice(0, 6);
    const copy = [...all];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (rocketWordIdx * 5 + i * 2) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [rocketWord, rocketWordIdx]);

  useEffect(() => {
    if (activeGame === 'rocket') {
      setRocketStep(0);
      setRocketLaunched(false);
      speak(`Fuel the rocket! Spell ${rocketWord.word}!`);
    }
  }, [activeGame, rocketWordIdx]);

  const handleRocketLetter = async (char: string) => {
    if (rocketLaunched) return;
    const expected = rocketWord.word[rocketStep];
    if (char === expected) {
      playSnap();
      speak(char, { rate: 0.95 });
      const nextStep = rocketStep + 1;
      setRocketStep(nextStep);
      if (nextStep === rocketWord.word.length) {
        setRocketLaunched(true);
        playVictoryFanfare();
        speak(`Blast off! You spelled ${rocketWord.word}!`);
        await recordProgress({
          starsDelta: 2,
          xpDelta: 20,
          masteredWord: rocketWord.word,
          badgeHintId: 'arcade-hero',
        });
      }
    } else {
      playTryAgainTone();
      speak(`Need ${expected} next!`);
    }
  };

  // Memory Match setup
  const memoryCards = useMemo(() => {
    const start = (memorySeed * 3) % (ALPHABET_DATA.length - 4);
    const chosen = ALPHABET_DATA.slice(start, start + 4);
    const deck = chosen.flatMap((item) => [
      { key: item.letter, kind: 'letter' as const, label: item.letter, sub: item.soundCue },
      { key: item.letter, kind: 'word' as const, label: item.emoji, sub: item.exampleWord },
    ]);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = (memorySeed * 13 + i * 5) % (i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }, [memorySeed]);

  const handleFlipCard = async (idx: number) => {
    const card = memoryCards[idx];
    if (!card || flippedIds.includes(idx) || matchedKeys.includes(card.key)) return;
    if (flippedIds.length >= 2) return;

    playPop();
    speak(card.kind === 'letter' ? card.label : card.sub);
    const nextFlipped = [...flippedIds, idx];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      const first = memoryCards[nextFlipped[0]];
      const second = memoryCards[nextFlipped[1]];
      if (first.key === second.key) {
        playSuccessChime();
        const nextMatched = [...matchedKeys, first.key];
        setMatchedKeys(nextMatched);
        setFlippedIds([]);
        if (nextMatched.length === 4) {
          playVictoryFanfare();
          speak('All pairs matched! Amazing memory!');
          await recordProgress({
            starsDelta: 2,
            xpDelta: 25,
            badgeHintId: 'arcade-hero',
          });
        }
      } else {
        setTimeout(() => {
          setFlippedIds([]);
        }, 800);
      }
    }
  };

  const totalMinutes = Math.round((activeProfile.gameTimeSeconds + sessionSeconds) / 60);
  const goalMinutes = familyPrefs.dailyGameLimitMinutes;
  const pct = Math.min(100, Math.round((totalMinutes / goalMinutes) * 100));

  if (activeGame === 'menu') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold text-cyan-700">Play & Practice</p>
            <h1 className="text-2xl font-extrabold text-slate-900">Game Time Arcade</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Earn stars through fun phonics, spelling, and sound matching games.
            </p>
          </div>

          <div className="flex items-center gap-3.5 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 shrink-0">
            <Clock className="w-5 h-5 text-cyan-600 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-500">Game Time Logged</p>
              <p className="text-base font-extrabold text-slate-900 tabular-nums">
                {totalMinutes} / {goalMinutes} min
              </p>
              <div className="w-28 h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden">
                <div className="h-full bg-cyan-600 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              playPop();
              setBubbleScore(0);
              setActiveGame('bubbles');
            }}
            className="text-left bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:border-sky-300 transition flex flex-col justify-between min-h-[190px]"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">Bubble Pop Phonics</h2>
              <p className="text-sm text-slate-600 mt-1">
                Listen to the voice cue and pop matching floating letter bubbles!
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-sky-700">
              Play Bubble Pop →
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              playPop();
              setActiveGame('rocket');
            }}
            className="text-left bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:border-orange-300 transition flex flex-col justify-between min-h-[190px]"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center mb-3">
                <Rocket className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">Rocket Word Launch</h2>
              <p className="text-sm text-slate-600 mt-1">
                Spell 3-letter words in order to fuel the rocket and blast off!
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-orange-600">
              Launch Rocket →
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              playPop();
              setMatchedKeys([]);
              setFlippedIds([]);
              setActiveGame('memory');
            }}
            className="text-left bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:border-emerald-300 transition flex flex-col justify-between min-h-[190px]"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
                <Gamepad2 className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">Sound Memory Match</h2>
              <p className="text-sm text-slate-600 mt-1">
                Flip cards to hear sounds and match letters to their pictures!
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              Play Memory →
            </span>
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void exitMiniGame()}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Arcade Menu</span>
        </button>

        <div className="flex items-center gap-3 text-xs font-bold text-slate-600 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-4 h-4 text-cyan-600" />
            {sessionSeconds}s
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            {activeProfile.stars}
          </span>
        </div>
      </div>

      {activeGame === 'bubbles' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-sky-700">
                Bubble Pop · Score {bubbleScore}
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Pop the letter "{bubbleData.target.letter}" ({bubbleData.target.soundCue})
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                speak(
                  `Pop the letter ${bubbleData.target.letter}, that says ${bubbleData.target.soundCue}!`
                )
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Volume2 className="w-4 h-4" />
              <span>Hear</span>
            </button>
          </div>

          <div className="rounded-3xl bg-sky-50 border border-sky-200 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {bubbleData.bubbles.map((item, idx) => (
              <motion.button
                key={`${bubbleRound}-${item.letter}`}
                type="button"
                animate={{ y: [0, idx % 2 === 0 ? -7 : 7, 0] }}
                transition={{ duration: 2.2 + (idx % 3) * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                whileTap={{ scale: 0.82 }}
                onClick={() => void handlePopBubble(item.letter)}
                className={`h-24 w-24 mx-auto rounded-full border-4 text-white font-display text-4xl font-extrabold shadow-md flex items-center justify-center ${
                  BUBBLE_COLORS[idx % BUBBLE_COLORS.length]
                }`}
              >
                {item.letter}
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {activeGame === 'rocket' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5 text-center">
          <div className="flex items-center justify-between gap-3 text-left">
            <div>
              <p className="text-xs font-semibold text-orange-600">
                Fuel {rocketStep} / {rocketWord.word.length}
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Spell {rocketWord.emoji} {rocketWord.word} to Launch!
              </h2>
            </div>
            <button
              type="button"
              onClick={() => speak(`Spell ${rocketWord.word}`)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Hear</span>
            </button>
          </div>

          <div className="rounded-3xl bg-slate-900 text-white p-6 flex flex-col items-center justify-center min-h-[210px] overflow-hidden">
            <motion.div
              animate={
                rocketLaunched
                  ? { y: -120, scale: 1.2, opacity: 0 }
                  : { y: -rocketStep * 10, scale: 1 + rocketStep * 0.04 }
              }
              transition={{ duration: 0.7 }}
              className="text-5xl mb-4"
            >
              🚀
            </motion.div>

            <div className="flex items-center justify-center gap-3">
              {rocketWord.word.split('').map((ch, i) => (
                <div
                  key={i}
                  className={`w-14 h-14 rounded-2xl border-2 font-display text-2xl font-extrabold flex items-center justify-center ${
                    i < rocketStep
                      ? 'bg-emerald-500 border-emerald-400 text-white'
                      : 'bg-slate-800 border-slate-600 text-slate-500'
                  }`}
                >
                  {i < rocketStep ? ch : '?'}
                </div>
              ))}
            </div>

            {rocketLaunched && (
              <button
                type="button"
                onClick={() => setRocketWordIdx((i) => i + 1)}
                className="mt-5 min-h-[44px] px-5 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition"
              >
                Next Rocket Word →
              </button>
            )}
          </div>

          {!rocketLaunched && (
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {rocketChoices.map((ch, idx) => (
                <button
                  key={`${rocketWord.id}-${idx}-${ch}`}
                  type="button"
                  onClick={() => void handleRocketLetter(ch)}
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-orange-500 border-2 border-orange-600 text-white font-display text-2xl font-extrabold shadow-sm hover:bg-orange-600 active:scale-[0.94] transition"
                >
                  {ch}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeGame === 'memory' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Matched {matchedKeys.length} / 4 pairs
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Sound Memory Match
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setMemorySeed((s) => s + 1);
                setMatchedKeys([]);
                setFlippedIds([]);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200 transition"
            >
              New Cards
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {memoryCards.map((card, idx) => {
              const isOpen = flippedIds.includes(idx) || matchedKeys.includes(card.key);
              const isMatched = matchedKeys.includes(card.key);
              return (
                <motion.button
                  key={`${memorySeed}-${idx}`}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => void handleFlipCard(idx)}
                  className={`min-h-[104px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center transition ${
                    isMatched
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : isOpen
                        ? 'bg-sky-50 border-sky-300 text-slate-900'
                        : 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700'
                  }`}
                >
                  {isOpen ? (
                    <>
                      <span className="font-display text-3xl font-extrabold">{card.label}</span>
                      <span className="text-xs font-semibold text-slate-600 mt-1">{card.sub}</span>
                    </>
                  ) : (
                    <span className="font-display text-2xl font-extrabold opacity-85">?</span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eraser, Link2, Sparkles, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { JOIN_STROKE_PAIRS, WORD_CURRICULUM } from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSnap, playSuccessChime } from '../utils/soundFx';
import { speak } from '../utils/speech';
import { MascotGuide } from './MascotGuide';
import { SpeakRepeatBox } from './SpeakRepeatBox';

const ONSET_TILES = [
  { id: 'C', label: 'C', sound: 'kuh', color: 'bg-sky-600' },
  { id: 'B', label: 'B', sound: 'buh', color: 'bg-emerald-600' },
  { id: 'H', label: 'H', sound: 'huh', color: 'bg-orange-500' },
  { id: 'S', label: 'S', sound: 'sss', color: 'bg-amber-500' },
  { id: 'D', label: 'D', sound: 'duh', color: 'bg-violet-600' },
  { id: 'P', label: 'P', sound: 'puh', color: 'bg-rose-500' },
  { id: 'SH', label: 'SH', sound: 'shhh', color: 'bg-cyan-600' },
  { id: 'CH', label: 'CH', sound: 'chuh', color: 'bg-indigo-600' },
  { id: 'ST', label: 'ST', sound: 'st', color: 'bg-teal-600' },
  { id: 'FR', label: 'FR', sound: 'fr', color: 'bg-lime-600' },
];

const RIME_TILES = [
  { id: 'AT', label: 'AT', sound: 'at', color: 'bg-orange-500' },
  { id: 'UN', label: 'UN', sound: 'un', color: 'bg-amber-500' },
  { id: 'OG', label: 'OG', sound: 'og', color: 'bg-emerald-600' },
  { id: 'IG', label: 'IG', sound: 'ig', color: 'bg-rose-500' },
  { id: 'IP', label: 'IP', sound: 'ip', color: 'bg-sky-600' },
  { id: 'AR', label: 'AR', sound: 'ar', color: 'bg-violet-600' },
];

const REAL_WORD_INFO: Record<string, { emoji: string; spoken: string }> = {
  CAT: { emoji: '🐱', spoken: 'C plus AT joins to make CAT!' },
  BAT: { emoji: '🦇', spoken: 'B plus AT joins to make BAT!' },
  HAT: { emoji: '🎩', spoken: 'H plus AT joins to make HAT!' },
  SAT: { emoji: '🪑', spoken: 'S plus AT joins to make SAT!' },
  PAT: { emoji: '👋', spoken: 'P plus AT joins to make PAT!' },
  CHAT: { emoji: '💬', spoken: 'C H plus AT joins to make CHAT!' },
  SUN: { emoji: '☀️', spoken: 'S plus UN joins to make SUN!' },
  BUN: { emoji: '🥐', spoken: 'B plus UN joins to make BUN!' },
  DOG: { emoji: '🐶', spoken: 'D plus OG joins to make DOG!' },
  FROG: { emoji: '🐸', spoken: 'F R plus OG joins to make FROG!' },
  HOG: { emoji: '🐗', spoken: 'H plus OG joins to make HOG!' },
  PIG: { emoji: '🐷', spoken: 'P plus IG joins to make PIG!' },
  DIG: { emoji: '⛏️', spoken: 'D plus IG joins to make DIG!' },
  BIG: { emoji: '🐘', spoken: 'B plus IG joins to make BIG!' },
  SHIP: { emoji: '🚢', spoken: 'S H plus IP joins to make SHIP!' },
  CHIP: { emoji: '🍪', spoken: 'C H plus IP joins to make CHIP!' },
  STAR: { emoji: '⭐', spoken: 'S T plus AR joins to make STAR!' },
  CAR: { emoji: '🚗', spoken: 'C plus AR joins to make CAR!' },
  BAR: { emoji: '🍫', spoken: 'B plus AR joins to make BAR!' },
  ...Object.fromEntries(
    WORD_CURRICULUM.map((w) => [w.word, { emoji: w.emoji, spoken: w.word }])
  ),
};

export const JoinAlphabetsView: React.FC = () => {
  const { activeProfile, recordProgress } = useFamily();
  const [mode, setMode] = useState<'trace' | 'blend'>('trace');
  const [pairIdx, setPairIdx] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Canvas tracing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [traceCelebrated, setTraceCelebrated] = useState(false);

  // Blend builder state
  const [selectedOnset, setSelectedOnset] = useState(ONSET_TILES[0]);
  const [selectedRime, setSelectedRime] = useState(RIME_TILES[0]);
  const [snapped, setSnapped] = useState(true);

  const activePair = JOIN_STROKE_PAIRS[pairIdx] || JOIN_STROKE_PAIRS[0];
  const joinedWord = `${selectedOnset.label}${selectedRime.label}`;
  const realMatch = REAL_WORD_INFO[joinedWord];

  const joinedCount = useMemo(
    () => activeProfile.completedLessonIds.filter((id) => id.startsWith('join-')).length,
    [activeProfile.completedLessonIds]
  );

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokeCount(0);
    setTraceCelebrated(false);
  };

  useEffect(() => {
    clearCanvas();
  }, [pairIdx, mode]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setStrokeCount((c) => c + 1);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleFinishTrace = async () => {
    if (strokeCount < 8) {
      speak(`Trace along the dotted line to join ${activePair.first} and ${activePair.second}!`);
      return;
    }
    setTraceCelebrated(true);
    playSuccessChime();
    speak(activePair.soundCue, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
    await recordProgress({
      starsDelta: 2,
      xpDelta: 20,
      completedLessonId: activePair.id,
      badgeHintId: joinedCount + 1 >= 3 ? 'join-master' : undefined,
      quizLog: {
        mode: 'join',
        stageId: 2,
        score: 100,
        starsEarned: 2,
        durationSeconds: 30,
      },
    });
  };

  const handleSnapBlend = async (
    onset = selectedOnset,
    rime = selectedRime
  ) => {
    setSnapped(false);
    setTimeout(() => {
      setSnapped(true);
      playSnap();
      const combined = `${onset.label}${rime.label}`;
      const info = REAL_WORD_INFO[combined];
      if (info) {
        speak(`${onset.sound}... ${rime.sound}... ${combined}! ${info.spoken}`, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
        void recordProgress({
          starsDelta: 1,
          xpDelta: 12,
          masteredWord: combined,
          badgeHintId: 'join-master',
        });
      } else {
        speak(`${onset.sound} plus ${rime.sound} sounds like ${combined.toLowerCase()}!`, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    }, 120);
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Mode Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-700">Stage 2 · Alphabet Joining Lab</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Learn to Join Alphabets</h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-2xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              playPop();
              setMode('trace');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              mode === 'trace'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Connect & Trace
          </button>
          <button
            type="button"
            onClick={() => {
              playPop();
              setMode('blend');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              mode === 'blend'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Snap & Blend
          </button>
        </div>
      </div>

      <MascotGuide
        avatarId={activeProfile.avatarId}
        message={
          mode === 'trace'
            ? `Trace with your finger from the green dot to connect "${activePair.first}" and "${activePair.second}"!`
            : 'Pick a starting sound and an ending team to snap two alphabet blocks into a word!'
        }
        isSpeaking={isSpeaking}
        onSpeak={() =>
          speak(
            mode === 'trace' ? activePair.soundCue : `${selectedOnset.sound} plus ${selectedRime.sound}`,
            {
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
            }
          )
        }
      />

      {mode === 'trace' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Interactive Joining Trace Board */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-2xl flex items-center justify-center">
                  {activePair.emoji}
                </span>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Join "{activePair.first}" + "{activePair.second}" →{' '}
                    <span className="text-emerald-700 font-display">{activePair.pair}</span>
                  </h2>
                  <p className="text-xs text-slate-600">
                    Example word: <strong>{activePair.sampleWord}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => speak(activePair.soundCue)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-sky-700 transition whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>Hear Join</span>
              </button>
            </div>

            {/* Lined Writing & Tracing Pad */}
            <div className="relative rounded-2xl bg-sky-50/70 border-2 border-dashed border-sky-200 overflow-hidden aspect-[3/2] max-h-[340px] w-full">
              {/* Notebook Guide Lines + SVG Path */}
              <svg
                viewBox="0 0 300 210"
                className="absolute inset-0 w-full h-full pointer-events-none select-none"
                aria-hidden="true"
              >
                <line x1="16" y1="60" x2="284" y2="60" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="4 4" />
                <line x1="16" y1="110" x2="284" y2="110" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="6 4" />
                <line x1="16" y1="160" x2="284" y2="160" stroke="#CBD5E1" strokeWidth="2" />

                <path
                  d={activePair.svgPath}
                  fill="none"
                  stroke="#BAE6FD"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={activePair.svgPath}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="3"
                  strokeDasharray="6 7"
                  strokeLinecap="round"
                />

                {/* Start, Join Bridge, End markers */}
                <circle cx={activePair.startPoint.x} cy={activePair.startPoint.y} r="9" fill="#10B981" />
                <text x={activePair.startPoint.x} y={activePair.startPoint.y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                  1
                </text>

                <circle cx={activePair.midPoint.x} cy={activePair.midPoint.y} r="9" fill="#F97316" />
                <text x={activePair.midPoint.x} y={activePair.midPoint.y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                  2
                </text>

                <circle cx={activePair.endPoint.x} cy={activePair.endPoint.y} r="9" fill="#7C3AED" />
                <text x={activePair.endPoint.x} y={activePair.endPoint.y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                  3
                </text>
              </svg>

              <canvas
                ref={canvasRef}
                width={600}
                height={420}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative z-10 w-full h-full touch-none cursor-crosshair"
              />

              {traceCelebrated && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute top-3 right-3 z-20 rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 shadow-md"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Joined "{activePair.pair}"! +2 Stars</span>
                </motion.div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                  1 Start
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-orange-500 inline-block" />
                  2 Join Bridge
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-violet-600 inline-block" />
                  3 Finish
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition"
                >
                  <Eraser className="w-4 h-4" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleFinishTrace()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700 active:scale-[0.98] transition"
                >
                  <Check className="w-4 h-4" />
                  <span>Complete Join</span>
                </button>
              </div>
            </div>

            <SpeakRepeatBox
              promptLabel={`Say "${activePair.pair}" as in "${activePair.sampleWord}"`}
              targets={[activePair.sampleWord, activePair.pair]}
              onListenAgain={() => speak(activePair.soundCue)}
              onSuccess={() => {
                void recordProgress({
                  starsDelta: 1,
                  xpDelta: 10,
                  badgeHintId: 'voice-champ',
                });
              }}
            />
          </div>

          {/* Pair Picker */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">Letter Pairs</h3>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {joinedCount}/{JOIN_STROKE_PAIRS.length} joined
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {JOIN_STROKE_PAIRS.map((pair, idx) => {
                const selected = idx === pairIdx;
                const done = activeProfile.completedLessonIds.includes(pair.id);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => {
                      playPop();
                      setPairIdx(idx);
                      speak(pair.soundCue);
                    }}
                    className={`min-h-[56px] p-3 rounded-2xl border flex items-center justify-between transition ${
                      selected
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                        : done
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-display font-extrabold text-xl">{pair.pair}</span>
                    <span className="text-lg">{pair.emoji}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Mode B: Snap & Blend Word Families */
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
          {/* Snap Stage */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <motion.button
                type="button"
                animate={{ x: snapped ? 4 : -18 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                onClick={() => speak(selectedOnset.sound)}
                className={`min-w-[82px] min-h-[82px] px-5 rounded-2xl ${selectedOnset.color} text-white font-display text-4xl font-extrabold shadow-md flex items-center justify-center`}
              >
                {selectedOnset.label}
              </motion.button>

              <Link2 className="w-6 h-6 text-slate-400 shrink-0" />

              <motion.button
                type="button"
                animate={{ x: snapped ? -4 : 18 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                onClick={() => speak(selectedRime.sound)}
                className={`min-w-[96px] min-h-[82px] px-5 rounded-2xl ${selectedRime.color} text-white font-display text-4xl font-extrabold shadow-md flex items-center justify-center`}
              >
                {selectedRime.label}
              </motion.button>
            </div>

            <div className="mt-5">
              {realMatch ? (
                <motion.div
                  key={joinedWord}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-3"
                >
                  <span className="text-3xl">{realMatch.emoji}</span>
                  <div className="text-left">
                    <p className="font-display text-2xl font-extrabold text-emerald-800">
                      {joinedWord}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700">Real word unlocked!</p>
                  </div>
                </motion.div>
              ) : (
                <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-600">
                  <span>Sound blend:</span>
                  <strong className="font-display text-lg text-slate-900">{joinedWord}</strong>
                  <span>— try another tile to find a real word!</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSnapBlend(selectedOnset, selectedRime)}
              className="mt-4 min-h-[48px] px-6 py-2.5 rounded-2xl bg-sky-600 text-white text-sm font-bold flex items-center gap-2 hover:bg-sky-700 active:scale-[0.97] transition"
            >
              <Volume2 className="w-4 h-4" />
              <span>Snap & Hear "{joinedWord}"</span>
            </button>
          </div>

          {/* Two Pickers: Start Sounds & Ending Teams */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">1. Pick Starting Letters</h3>
              <div className="grid grid-cols-5 gap-2">
                {ONSET_TILES.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      setSelectedOnset(tile);
                      void handleSnapBlend(tile, selectedRime);
                    }}
                    className={`min-h-[48px] rounded-xl font-display font-extrabold text-lg transition active:scale-[0.95] ${
                      selectedOnset.id === tile.id
                        ? `${tile.color} text-white shadow-sm ring-2 ring-offset-1 ring-sky-400`
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {tile.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2.5">2. Pick Ending Team</h3>
              <div className="grid grid-cols-3 gap-2">
                {RIME_TILES.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      setSelectedRime(tile);
                      void handleSnapBlend(selectedOnset, tile);
                    }}
                    className={`min-h-[48px] rounded-xl font-display font-extrabold text-lg transition active:scale-[0.95] ${
                      selectedRime.id === tile.id
                        ? `${tile.color} text-white shadow-sm ring-2 ring-offset-1 ring-orange-400`
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {tile.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

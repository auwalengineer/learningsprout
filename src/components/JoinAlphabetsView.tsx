import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { JOIN_STROKE_PAIRS, WORD_CURRICULUM } from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSnap, playSuccessChime, playTryAgainTone } from '../utils/soundFx';
import { speak } from '../utils/speech';
import { OwlGuide } from './kid/OwlGuide';
import { PictureButton } from './kid/PictureButton';
import { PointerHand } from './kid/PointerHand';
import { StarBurst } from './kid/StarBurst';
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
  // Bumped on each success to fire a star burst.
  const [burst, setBurst] = useState(0);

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
      playTryAgainTone();
      speak('Trace from the green dot!');
      return;
    }
    setTraceCelebrated(true);
    setBurst((b) => b + 1);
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
        setBurst((b) => b + 1);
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

  const ollieLine =
    mode === 'trace'
      ? `Trace from the green dot! ${activePair.soundCue}`
      : 'Pick two blocks to make a word!';
  const ollieKey = mode === 'trace' ? `join-trace-${pairIdx}` : 'blend';

  const modeButton = (id: 'trace' | 'blend', picture: string, ariaLabel: string) => (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={mode === id}
      onClick={() => {
        playPop();
        setMode(id);
      }}
      className={`w-20 h-16 rounded-2xl text-4xl flex items-center justify-center transition active:scale-95 ${
        mode === id ? 'bg-white ring-4 ring-emerald-400 shadow-md' : 'opacity-60'
      }`}
    >
      <span aria-hidden="true">{picture}</span>
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1.5 bg-slate-200/80 rounded-3xl">
          {modeButton('trace', '✏️', 'Trace')}
          {modeButton('blend', '🧩', 'Snap and blend')}
        </div>
        <OwlGuide
          line={ollieLine}
          speakKey={ollieKey}
          hint={mode === 'trace' ? activePair.emoji : '🧩'}
          isSpeaking={isSpeaking}
        />
      </div>

      {mode === 'trace' ? (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-6xl" aria-hidden="true">
                  {activePair.emoji}
                </span>
                <span className="font-display text-5xl font-extrabold text-emerald-700">
                  {activePair.pair}
                </span>
              </div>
              <PictureButton
                picture="🔊"
                ariaLabel="Hear join"
                tone="sky"
                onClick={() => speak(activePair.soundCue)}
              />
            </div>

            {/* Tracing pad: dotted path with a green start dot, orange join, purple finish. */}
            <div className="relative rounded-2xl bg-sky-50/70 border-2 border-dashed border-sky-200 overflow-hidden aspect-[3/2] max-h-[340px] w-full">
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
                <circle cx={activePair.startPoint.x} cy={activePair.startPoint.y} r="11" fill="#10B981" />
                <circle cx={activePair.midPoint.x} cy={activePair.midPoint.y} r="9" fill="#F97316" />
                <circle cx={activePair.endPoint.x} cy={activePair.endPoint.y} r="9" fill="#7C3AED" />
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

              {/* The hand points at the green start dot until the child starts drawing. */}
              <div
                className="absolute z-20 w-0 h-0 pointer-events-none"
                style={{
                  left: `${(activePair.startPoint.x / 300) * 100}%`,
                  top: `${(activePair.startPoint.y / 210) * 100}%`,
                }}
              >
                <div className="relative w-12 h-12 -translate-x-1/2 -translate-y-full">
                  <PointerHand visible={strokeCount === 0} />
                </div>
              </div>

              {traceCelebrated && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute top-3 right-3 z-20 text-5xl"
                >
                  🎉
                </motion.span>
              )}
              <StarBurst trigger={burst} />
            </div>

            <div className="flex items-center justify-center gap-4">
              <PictureButton picture="🧽" ariaLabel="Clear" onClick={clearCanvas} />
              <PictureButton
                picture="✅"
                ariaLabel="Done"
                tone="emerald"
                size="lg"
                onClick={() => void handleFinishTrace()}
              />
            </div>
          </div>

          <SpeakRepeatBox
            promptLabel={activePair.pair}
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

          {/* Pair strip: ✅ marks pairs already joined. */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {JOIN_STROKE_PAIRS.map((pair, idx) => {
              const selected = idx === pairIdx;
              const done = activeProfile.completedLessonIds.includes(pair.id);
              return (
                <button
                  key={pair.id}
                  type="button"
                  aria-label={`Pair ${pair.pair}`}
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => {
                    playPop();
                    setPairIdx(idx);
                  }}
                  className={`relative min-h-[64px] p-2 rounded-2xl border-2 flex items-center justify-center gap-1.5 transition active:scale-95 ${
                    selected
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <span className="font-display font-extrabold text-2xl">{pair.pair}</span>
                  <span className="text-2xl" aria-hidden="true">
                    {pair.emoji}
                  </span>
                  {done && !selected && (
                    <span className="absolute -top-1 -right-1 text-base" aria-hidden="true">
                      ✅
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Snap & Blend: pick a start block and an end block; they snap and Ollie says the word. */
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 space-y-6">
          <div className="relative rounded-2xl bg-slate-50 border-2 border-slate-200 p-6 flex flex-col items-center gap-5">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <motion.button
                type="button"
                aria-label={`Sound ${selectedOnset.label}`}
                animate={{ x: snapped ? 4 : -18 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                onClick={() => speak(selectedOnset.sound)}
                className={`min-w-[88px] min-h-[88px] px-5 rounded-2xl ${selectedOnset.color} text-white font-display text-5xl font-extrabold shadow-md flex items-center justify-center`}
              >
                {selectedOnset.label}
              </motion.button>
              <span className="text-3xl" aria-hidden="true">
                🔗
              </span>
              <motion.button
                type="button"
                aria-label={`Sound ${selectedRime.label}`}
                animate={{ x: snapped ? -4 : 18 }}
                transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                onClick={() => speak(selectedRime.sound)}
                className={`min-w-[100px] min-h-[88px] px-5 rounded-2xl ${selectedRime.color} text-white font-display text-5xl font-extrabold shadow-md flex items-center justify-center`}
              >
                {selectedRime.label}
              </motion.button>
            </div>

            <motion.div
              key={joinedWord}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-3"
            >
              <span className="text-6xl" aria-hidden="true">
                {realMatch ? realMatch.emoji : '🤔'}
              </span>
              <span
                className={`font-display text-4xl font-extrabold ${
                  realMatch ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {joinedWord}
              </span>
            </motion.div>

            <PictureButton
              picture="🔊"
              ariaLabel="Snap and hear"
              tone="sky"
              size="lg"
              onClick={() => void handleSnapBlend(selectedOnset, selectedRime)}
            />
            <StarBurst trigger={burst} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="grid grid-cols-5 gap-2">
              {ONSET_TILES.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  aria-label={`Start ${tile.label}`}
                  aria-pressed={selectedOnset.id === tile.id}
                  onClick={() => {
                    setSelectedOnset(tile);
                    void handleSnapBlend(tile, selectedRime);
                  }}
                  className={`min-h-[64px] rounded-2xl font-display font-extrabold text-2xl transition active:scale-95 ${
                    selectedOnset.id === tile.id
                      ? `${tile.color} text-white ring-4 ring-sky-300`
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {tile.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {RIME_TILES.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  aria-label={`End ${tile.label}`}
                  aria-pressed={selectedRime.id === tile.id}
                  onClick={() => {
                    setSelectedRime(tile);
                    void handleSnapBlend(selectedOnset, tile);
                  }}
                  className={`min-h-[64px] rounded-2xl font-display font-extrabold text-2xl transition active:scale-95 ${
                    selectedRime.id === tile.id
                      ? `${tile.color} text-white ring-4 ring-orange-300`
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {tile.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

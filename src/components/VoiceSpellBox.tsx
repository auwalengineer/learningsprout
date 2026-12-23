import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { WordItem } from '../types';
import { useFamily } from '../context/FamilyContext';
import { almostSpellLine, spellItLine } from '../data/voiceLines';
import { playTryAgainTone } from '../utils/soundFx';
import { speak } from '../utils/speech';
import { recordUtterance, type Recording } from '../utils/recorder';
import { assessPronunciation } from '../utils/pronunciation';
import { judgeSpelling, spellRecordingLimits, type SpellLetter } from '../utils/spelling';
import { speechCheckLevel } from '../utils/speechAttempts';

interface VoiceSpellBoxProps {
  word: WordItem;
  /** A right spelling: the studio awards it like a tile spelling. */
  onSpelled: () => void;
  /** Two misses, no mic, or no scoring: the studio shows the tiles instead. */
  onNeedTiles: () => void;
}

const MISSES_BEFORE_TILES = 2;
const SLOT_STEP_MS = 150;

/**
 * Spell the pictured word out loud with letter names. The slots fill in from what Ollie heard; a
 * wrong, skipped or extra letter lights its slot and Ollie spells the word back.
 */
export const VoiceSpellBox: React.FC<VoiceSpellBoxProps> = ({ word, onSpelled, onNeedTiles }) => {
  const { familyPrefs, recordSpeechAttempt } = useFamily();
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<'idle' | 'pass' | 'miss'>('idle');
  const [letters, setLetters] = useState<SpellLetter[]>([]);
  const [shown, setShown] = useState(0);
  const [weakIndex, setWeakIndex] = useState<number | null>(null);
  const missesRef = useRef(0);
  const stopRef = useRef<(() => void) | null>(null);
  /** Bumped on word change and unmount, so a late recording or score is ignored. */
  const attemptRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  useEffect(() => {
    setListening(false);
    setStatus('idle');
    setLetters([]);
    setShown(0);
    setWeakIndex(null);
    missesRef.current = 0;
    return () => {
      attemptRef.current += 1;
      stopRef.current?.();
      stopRef.current = null;
      clearTimers();
    };
  }, [word.id]);

  /** Fill the slots one by one. */
  const reveal = (heard: SpellLetter[]) => {
    clearTimers();
    setLetters(heard);
    setShown(0);
    heard.forEach((_, i) => {
      timersRef.current.push(setTimeout(() => setShown(i + 1), SLOT_STEP_MS * (i + 1)));
    });
  };

  const spell = async () => {
    const attempt = ++attemptRef.current;
    const current = () => attempt === attemptRef.current;
    setListening(true);
    setStatus('idle');
    setWeakIndex(null);
    const recording: Recording = recordUtterance(spellRecordingLimits(word.word));
    stopRef.current = recording.stop;

    let wav: ArrayBuffer | null;
    try {
      wav = await recording.result;
    } catch {
      if (current()) onNeedTiles();
      return;
    } finally {
      if (current()) setListening(false);
    }
    if (!current()) return;
    if (!wav) {
      speak(spellItLine(word.word));
      return;
    }

    const res = await assessPronunciation(wav, word.word, { mode: 'spell' });
    if (!current()) return;
    if (res === 'unavailable') {
      onNeedTiles();
      return;
    }
    const judgement = judgeSpelling(res, word.word, speechCheckLevel(familyPrefs ?? {}));
    if (judgement.kind === 'silent') {
      speak(spellItLine(word.word));
      return;
    }

    const passed = judgement.kind === 'pass';
    void recordSpeechAttempt({
      target: word.word,
      accuracy: passed ? Math.min(...judgement.letters.map((l) => l.accuracy)) : judgement.accuracy,
      weakGrapheme: passed ? null : judgement.weakLetter.toLowerCase(),
      passed,
      source: 'spell',
    });
    reveal(judgement.letters);

    if (judgement.kind === 'pass') {
      setStatus('pass');
      onSpelled(); // the studio plays the chime and awards the stars
      return;
    }
    setStatus('miss');
    setWeakIndex(judgement.weakIndex);
    playTryAgainTone();
    speak(almostSpellLine(word.word));
    missesRef.current += 1;
    if (missesRef.current >= MISSES_BEFORE_TILES) onNeedTiles();
  };

  const handleMic = () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    if (status === 'pass') return;
    void spell();
  };

  return (
    <div className="space-y-4">
      <div className="relative flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
        {word.word.split('').map((_, i) => {
          const heard = i < shown ? letters[i] : undefined;
          const weak = status === 'miss' && i === weakIndex && i < shown;
          return (
            <motion.div
              key={`${word.id}-voice-slot-${i}`}
              data-testid="spell-slot"
              data-weak={weak ? 'true' : 'false'}
              animate={heard ? { scale: [0.85, 1.08, 1] } : { scale: 1 }}
              transition={{ duration: 0.2 }}
              className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center font-display text-3xl font-extrabold ${
                weak
                  ? 'bg-amber-100 border-amber-400 text-amber-900 ring-4 ring-amber-400 animate-pulse'
                  : heard
                    ? status === 'pass'
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'bg-white border-slate-300 text-slate-700'
                    : 'bg-white border-dashed border-slate-300'
              }`}
            >
              {heard?.letter ?? ''}
            </motion.div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4">
        <motion.button
          type="button"
          aria-label={listening ? 'Stop listening' : 'Spell it'}
          whileTap={{ scale: 0.94 }}
          animate={listening ? { scale: [1, 1.1, 1] } : { scale: 1 }}
          transition={listening ? { duration: 0.8, repeat: Infinity } : { duration: 0.2 }}
          onClick={handleMic}
          disabled={status === 'pass'}
          className={`w-24 h-24 rounded-full border-b-8 text-5xl flex items-center justify-center shadow-md disabled:opacity-50 ${
            listening ? 'bg-rose-500 border-rose-600 ring-8 ring-rose-200' : 'bg-orange-500 border-orange-600'
          }`}
        >
          <span aria-hidden="true">🎤</span>
        </motion.button>
        {status === 'pass' && (
          <motion.span aria-hidden="true" initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} className="text-6xl">
            😄
          </motion.span>
        )}
        {status === 'miss' && (
          <motion.span
            aria-hidden="true"
            animate={{ rotate: [0, -12, 12, -8, 8, 0] }}
            transition={{ duration: 0.5 }}
            className="text-6xl"
          >
            🤔
          </motion.span>
        )}
      </div>
    </div>
  );
};

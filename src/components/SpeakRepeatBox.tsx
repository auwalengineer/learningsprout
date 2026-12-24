import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { playSuccessChime, playTryAgainTone } from '../utils/soundFx';
import {
  isSpeechRecognitionSupported,
  speak,
  startSpeechListener,
} from '../utils/speech';
import { PictureButton } from './kid/PictureButton';
import { StarBurst } from './kid/StarBurst';
import {
  almostSayLine,
  awesomeVoiceLine,
  graphemeSound,
  greatSayingLine,
  listenSoundLine,
  sayItLine,
} from '../data/voiceLines';
import { useFamily } from '../context/FamilyContext';
import { recordUtterance, type Recording } from '../utils/recorder';
import {
  assessPronunciation,
  isAssessConfigured,
  judgeAttempt,
  type SpeechTarget,
} from '../utils/pronunciation';
import { speechCheckLevel } from '../utils/speechAttempts';

interface SpeakRepeatBoxProps {
  /** Identifies the current item; the box resets when it changes. Not shown. */
  promptLabel: string;
  targets: string[];
  onSuccess: () => void;
  onListenAgain: () => void;
  /**
   * What the pronunciation check scores the attempt against. Without it, or with no assess
   * server configured, the device recognizer decides (or the 👍 if there is none).
   */
  speechTarget?: SpeechTarget;
}

interface Feedback {
  tiles: string[];
  weakTile: number;
}

/** The letters shown after a miss, with the one to work on lit up. */
function feedbackTiles(target: SpeechTarget, weakIndex: number): Feedback {
  if (target.check === 'all') {
    return { tiles: target.graphemes.map((g) => g.toUpperCase()), weakTile: weakIndex };
  }
  const letters = target.word.toUpperCase().split('');
  return { tiles: letters, weakTile: target.check === 'first' ? 0 : letters.length - 1 };
}

/**
 * "Say it back": 🔊 to hear it again, a big 🎤 to say it. The result is a happy face or a
 * try-again wobble, never a sentence. When the microphone can't hear (no permission, no
 * support, or a miss), a 👍 lets a grown-up confirm the child said it.
 *
 * With a `speechTarget` and an assess server, the attempt is recorded and scored: a miss points at
 * the weakest sound, says it, and lights its letter.
 */
export const SpeakRepeatBox: React.FC<SpeakRepeatBoxProps> = ({
  promptLabel,
  targets,
  onSuccess,
  onListenAgain,
  speechTarget,
}) => {
  const { familyPrefs, recordSpeechAttempt } = useFamily();
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<'idle' | 'matched' | 'retry' | 'unavailable'>('idle');
  const [burst, setBurst] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  /** Set once scoring was unavailable: later taps use the device recognizer instead. */
  const [scoringDown, setScoringDown] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  /** Bumped on reset and unmount, so a late recording or score for an old item is ignored. */
  const attemptRef = useRef(0);
  const micSupported = isSpeechRecognitionSupported();
  const useScoring = Boolean(speechTarget) && isAssessConfigured() && !scoringDown;

  useEffect(() => {
    setStatus('idle');
    setListening(false);
    setFeedback(null);
    return () => {
      attemptRef.current += 1;
      stopRef.current?.();
      stopRef.current = null;
    };
  }, [promptLabel, targets.join(',')]);

  const succeed = (line: string) => {
    setStatus('matched');
    setBurst((b) => b + 1);
    playSuccessChime();
    speak(line);
    onSuccess();
  };

  const runScoredAttempt = async (target: SpeechTarget) => {
    const attempt = ++attemptRef.current;
    const current = () => attempt === attemptRef.current;
    setListening(true);
    setStatus('idle');
    setFeedback(null);
    const recording: Recording = recordUtterance();
    stopRef.current = recording.stop;

    let wav: ArrayBuffer | null;
    try {
      wav = await recording.result;
    } catch {
      if (!current()) return;
      setListening(false);
      setStatus('unavailable');
      return;
    }
    if (!current()) return;
    setListening(false);
    if (!wav) {
      speak(sayItLine(target.word));
      return;
    }

    const res = await assessPronunciation(wav, target.word);
    if (!current()) return;
    if (res === 'unavailable') {
      setScoringDown(true);
      setStatus('unavailable');
      return;
    }

    const judgement = judgeAttempt(res, target, speechCheckLevel(familyPrefs ?? {}));
    if (judgement.kind === 'silent') {
      speak(sayItLine(target.word));
      return;
    }
    const passed = judgement.kind === 'pass';
    void recordSpeechAttempt({
      target: target.word,
      accuracy: judgement.accuracy,
      weakGrapheme: passed ? null : judgement.weakGrapheme,
      passed,
      source: target.source,
    });
    if (judgement.kind === 'pass') {
      succeed(greatSayingLine(targets[0]));
      return;
    }
    setStatus('retry');
    setFeedback(feedbackTiles(target, judgement.weakIndex));
    playTryAgainTone();
    speak(listenSoundLine(graphemeSound(judgement.weakGrapheme), target.word));
  };

  const handleStartListening = () => {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }

    if (useScoring && speechTarget) {
      void runScoredAttempt(speechTarget);
      return;
    }

    if (!micSupported) {
      setStatus('unavailable');
      speak(sayItLine(targets[0]));
      return;
    }

    setListening(true);
    setStatus('idle');

    stopRef.current = startSpeechListener(targets, {
      onResult: ({ matched }) => {
        if (matched) {
          succeed(greatSayingLine(targets[0]));
        } else {
          setStatus('retry');
          playTryAgainTone();
          speak(almostSayLine(targets[0]));
        }
      },
      onError: (reason) => {
        if (reason === 'not-allowed' || reason === 'service-not-allowed' || reason === 'unsupported') {
          setStatus('unavailable');
        } else {
          setStatus('retry');
        }
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  return (
    <div className="relative rounded-3xl bg-slate-50 border-2 border-slate-200 p-4 flex items-center justify-center gap-4 flex-wrap">
      <PictureButton picture="🔊" ariaLabel="Listen" onClick={onListenAgain} />

      <motion.button
        type="button"
        aria-label={listening ? 'Stop listening' : 'Say it'}
        whileTap={{ scale: 0.94 }}
        animate={listening ? { scale: [1, 1.1, 1] } : { scale: 1 }}
        transition={listening ? { duration: 0.8, repeat: Infinity } : { duration: 0.2 }}
        onClick={handleStartListening}
        className={`w-24 h-24 rounded-full border-b-8 text-5xl flex items-center justify-center shadow-md ${
          listening ? 'bg-rose-500 border-rose-600 ring-8 ring-rose-200' : 'bg-orange-500 border-orange-600'
        }`}
      >
        <span aria-hidden="true">🎤</span>
      </motion.button>

      {status === 'matched' && (
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.3, 1] }}
          className="text-6xl"
        >
          😄
        </motion.span>
      )}

      {status === 'retry' && (
        <motion.span
          aria-hidden="true"
          animate={{ rotate: [0, -12, 12, -8, 8, 0] }}
          transition={{ duration: 0.5 }}
          className="text-6xl"
        >
          🤔
        </motion.span>
      )}

      {status === 'retry' && feedback && (
        <div className="flex gap-1.5" aria-hidden="true">
          {feedback.tiles.map((tile, i) => (
            <span
              key={`${tile}-${i}`}
              data-testid="sound-tile"
              data-weak={i === feedback.weakTile ? 'true' : 'false'}
              className={`min-w-12 h-14 px-2 rounded-2xl text-3xl font-black flex items-center justify-center border-b-4 ${
                i === feedback.weakTile
                  ? 'bg-amber-100 border-amber-400 text-amber-900 ring-4 ring-amber-400 animate-pulse'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {tile}
            </span>
          ))}
        </div>
      )}

      {(status === 'retry' || status === 'unavailable') && (
        <PictureButton
          picture="👍"
          ariaLabel="I said it"
          tone="emerald"
          size="lg"
          onClick={() => succeed(awesomeVoiceLine(targets[0]))}
        />
      )}

      <StarBurst trigger={burst} />
    </div>
  );
};

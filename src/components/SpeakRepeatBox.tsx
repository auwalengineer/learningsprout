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
import { almostSayLine, awesomeVoiceLine, greatSayingLine, sayItLine } from '../data/voiceLines';

interface SpeakRepeatBoxProps {
  /** Identifies the current item; the box resets when it changes. Not shown. */
  promptLabel: string;
  targets: string[];
  onSuccess: () => void;
  onListenAgain: () => void;
}

/**
 * "Say it back": 🔊 to hear it again, a big 🎤 to say it. The result is a happy face or a
 * try-again wobble, never a sentence. When the microphone can't hear (no permission, no
 * support, or a miss), a 👍 lets a grown-up confirm the child said it.
 */
export const SpeakRepeatBox: React.FC<SpeakRepeatBoxProps> = ({
  promptLabel,
  targets,
  onSuccess,
  onListenAgain,
}) => {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<'idle' | 'matched' | 'retry' | 'unavailable'>('idle');
  const [burst, setBurst] = useState(0);
  const stopRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    setStatus('idle');
    setListening(false);
    return () => {
      stopRef.current?.();
    };
  }, [promptLabel, targets.join(',')]);

  const succeed = (line: string) => {
    setStatus('matched');
    setBurst((b) => b + 1);
    playSuccessChime();
    speak(line);
    onSuccess();
  };

  const handleStartListening = () => {
    if (listening) {
      stopRef.current?.();
      setListening(false);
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

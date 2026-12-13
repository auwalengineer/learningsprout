import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { playSuccessChime, playTryAgainTone } from '../utils/soundFx';
import {
  isSpeechRecognitionSupported,
  speak,
  startSpeechListener,
} from '../utils/speech';

interface SpeakRepeatBoxProps {
  promptLabel: string;
  targets: string[];
  onSuccess: () => void;
  onListenAgain: () => void;
}

export const SpeakRepeatBox: React.FC<SpeakRepeatBoxProps> = ({
  promptLabel,
  targets,
  onSuccess,
  onListenAgain,
}) => {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState<'idle' | 'matched' | 'retry' | 'unavailable'>('idle');
  const [heardText, setHeardText] = useState('');
  const stopRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    setStatus('idle');
    setHeardText('');
    setListening(false);
    return () => {
      stopRef.current?.();
    };
  }, [promptLabel, targets.join(',')]);

  const handleStartListening = () => {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }

    if (!micSupported) {
      setStatus('unavailable');
      return;
    }

    setListening(true);
    setStatus('idle');
    setHeardText('');

    stopRef.current = startSpeechListener(targets, {
      onResult: ({ transcript, matched }) => {
        setHeardText(transcript);
        if (matched) {
          setStatus('matched');
          playSuccessChime();
          speak(`Great job saying ${targets[0]}!`);
          onSuccess();
        } else {
          setStatus('retry');
          playTryAgainTone();
          speak(`Almost! Try saying ${targets[0]} clearly.`);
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

  const handleManualConfirm = () => {
    setStatus('matched');
    playSuccessChime();
    speak(`Awesome voice! ${targets[0]}!`);
    onSuccess();
  };

  return (
    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">Repeat After Me</p>
          <p className="text-sm font-bold text-slate-900 mt-0.5">{promptLabel}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onListenAgain}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 active:scale-[0.98] transition whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-4 h-4 text-sky-600" />
            <span>Listen</span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleStartListening}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              listening
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-orange-500 text-white hover:bg-orange-600 shadow-sm'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{listening ? 'Listening...' : 'Speak Now'}</span>
          </motion.button>
        </div>
      </div>

      {listening && (
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-rose-600">
          <div className="flex items-end gap-1 h-4">
            <motion.span
              animate={{ height: ['30%', '100%', '40%'] }}
              transition={{ repeat: Infinity, duration: 0.5 }}
              className="w-1 bg-rose-500 rounded-full"
            />
            <motion.span
              animate={{ height: ['60%', '30%', '100%'] }}
              transition={{ repeat: Infinity, duration: 0.45 }}
              className="w-1 bg-rose-500 rounded-full"
            />
            <motion.span
              animate={{ height: ['40%', '90%', '35%'] }}
              transition={{ repeat: Infinity, duration: 0.55 }}
              className="w-1 bg-rose-500 rounded-full"
            />
          </div>
          <span>Say "{targets[0]}" clearly into the microphone...</span>
        </div>
      )}

      {status === 'matched' && (
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Awesome speaking! {heardText ? `Heard "${heardText}". ` : ''}+1 Star earned!
          </span>
        </div>
      )}

      {status === 'retry' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          <span>
            {heardText
              ? `Heard "${heardText}". Try again or confirm below!`
              : 'Did not catch that clearly. Try again!'}
          </span>
          <button
            type="button"
            onClick={handleManualConfirm}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition whitespace-nowrap"
          >
            I Said It!
          </button>
        </div>
      )}

      {status === 'unavailable' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <span>Microphone is unavailable here. Say "{targets[0]}" out loud, then tap confirm!</span>
          <button
            type="button"
            onClick={handleManualConfirm}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition whitespace-nowrap"
          >
            I Said "{targets[0]}"!
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { speak } from '../../utils/speech';
import { LINES } from '../../data/voiceLines';

interface ParentGateProps {
  onUnlock: () => void;
  holdMs?: number;
}

/**
 * A small gear that only opens grown-up settings after a long press. Children rarely hold a
 * button for 3 seconds; a short tap just tells them to ask a grown-up.
 */
export const ParentGate: React.FC<ParentGateProps> = ({ onUnlock, holdMs = 3000 }) => {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };

  useEffect(() => cancel, []);

  const handlePointerDown = () => {
    cancel();
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onUnlock();
    }, holdMs);
  };

  const handlePointerUp = () => {
    if (!timer.current) return;
    cancel();
    speak(LINES.askGrownUp);
  };

  return (
    <button
      type="button"
      aria-label="Grown-ups: press and hold"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center select-none touch-none"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full border-4 border-sky-500"
        style={{
          transform: holding ? 'scale(1)' : 'scale(0)',
          opacity: holding ? 1 : 0,
          transition: holding ? `transform ${holdMs}ms linear, opacity 150ms` : 'none',
        }}
      />
      <Settings className="w-5 h-5" />
    </button>
  );
};

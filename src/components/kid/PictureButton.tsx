import React from 'react';
import { playPop } from '../../utils/soundFx';
import { speak } from '../../utils/speech';

type Tone = 'sky' | 'orange' | 'emerald' | 'violet' | 'slate';

const TONE_CLASSES: Record<Tone, string> = {
  sky: 'bg-sky-500 text-white border-sky-600',
  orange: 'bg-orange-500 text-white border-orange-600',
  emerald: 'bg-emerald-500 text-white border-emerald-600',
  violet: 'bg-violet-500 text-white border-violet-600',
  slate: 'bg-white text-slate-800 border-slate-200',
};

const SIZE_CLASSES = {
  md: 'min-w-[64px] min-h-[64px] text-3xl',
  lg: 'min-w-[96px] min-h-[96px] text-5xl',
};

interface PictureButtonProps {
  picture: React.ReactNode;
  ariaLabel: string;
  onClick: () => void;
  /** Spoken after the click, when the action itself doesn't already speak. */
  spokenName?: string;
  /** Small caption for grown-ups; children don't need to read it. */
  label?: string;
  tone?: Tone;
  size?: 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}

export const PictureButton: React.FC<PictureButtonProps> = ({
  picture,
  ariaLabel,
  onClick,
  spokenName,
  label,
  tone = 'slate',
  size = 'md',
  disabled = false,
  className = '',
}) => {
  const handleClick = () => {
    if (disabled) return;
    playPop();
    onClick();
    if (spokenName) speak(spokenName);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={`relative inline-flex flex-col items-center justify-center gap-1 rounded-3xl border-b-4 px-3 py-2 shadow-sm active:scale-95 active:border-b-2 transition select-none ${TONE_CLASSES[tone]} ${SIZE_CLASSES[size]} ${disabled ? 'opacity-40 grayscale' : ''} ${className}`}
    >
      <span className="leading-none" aria-hidden="true">
        {picture}
      </span>
      {label && (
        <span className="text-[11px] font-semibold opacity-80 leading-none" aria-hidden="true">
          {label}
        </span>
      )}
    </button>
  );
};

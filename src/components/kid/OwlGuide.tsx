import React from 'react';
import { motion } from 'motion/react';
import { AVATAR_OPTIONS } from '../../data/curriculum';
import { useSpeakOnce } from '../../hooks/useSpeakOnce';

const OWL = AVATAR_OPTIONS.find((a) => a.id === 'owl') || AVATAR_OPTIONS[0];

interface OwlGuideProps {
  /** What Ollie says. Spoken, never shown as text (children can't read yet). */
  line: string;
  /** Speaks `line` automatically whenever this changes; null when the screen speaks for itself. */
  speakKey: string | null;
  /** A picture hint in Ollie's speech bubble (emoji or small image). */
  hint?: React.ReactNode;
  /** Set when the screen folds Ollie's line into its own utterance, so Ollie still animates. */
  isSpeaking?: boolean;
}

export const OwlGuide: React.FC<OwlGuideProps> = ({ line, speakKey, hint, isSpeaking }) => {
  const { isSpeaking: hookSpeaking, replay } = useSpeakOnce(speakKey, line);
  const talking = Boolean(isSpeaking) || hookSpeaking;

  return (
    <button
      type="button"
      onClick={replay}
      aria-label={line}
      className="flex items-center gap-3 rounded-3xl bg-white border-2 border-sky-100 p-2.5 pr-4 shadow-sm active:scale-[0.98] transition"
    >
      <motion.img
        src={OWL.imageUrl}
        alt=""
        referrerPolicy="no-referrer"
        animate={talking ? { scale: [1, 1.06, 1], rotate: [0, -3, 3, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.6, repeat: talking ? Infinity : 0 }}
        className="w-20 h-20 rounded-2xl object-cover ring-4 ring-sky-200 shrink-0"
      />
      {hint !== undefined && (
        <span className="relative rounded-2xl bg-sky-50 border-2 border-sky-200 px-4 py-2 text-4xl leading-none">
          {hint}
        </span>
      )}
    </button>
  );
};

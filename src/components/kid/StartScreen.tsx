import React from 'react';
import { motion } from 'motion/react';
import { AVATAR_OPTIONS } from '../../data/curriculum';
import { speak } from '../../utils/speech';
import { greetChildLine } from '../../data/voiceLines';

const OWL = AVATAR_OPTIONS.find((a) => a.id === 'owl') || AVATAR_OPTIONS[0];

interface StartScreenProps {
  childName: string;
  onStart: () => void;
}

/**
 * Shown on every launch. The tap on ▶️ is also what lets a web browser start speaking, since
 * browsers block speech until the person has tapped something.
 */
export const StartScreen: React.FC<StartScreenProps> = ({ childName, onStart }) => {
  const handleStart = () => {
    speak(greetChildLine(childName));
    onStart();
  };

  return (
    <div className="min-h-screen bg-sky-50 flex flex-col items-center justify-center gap-10 px-4 pt-safe pb-safe">
      <motion.img
        src={OWL.imageUrl}
        alt=""
        referrerPolicy="no-referrer"
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        className="w-48 h-48 rounded-[2.5rem] object-cover ring-8 ring-sky-200 shadow-xl"
      />
      <motion.button
        type="button"
        aria-label="Start"
        onClick={handleStart}
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.2, repeat: Infinity }}
        className="w-36 h-36 rounded-full bg-orange-500 border-b-8 border-orange-600 text-white text-7xl flex items-center justify-center shadow-2xl active:scale-95"
      >
        <span aria-hidden="true" className="ml-2">
          ▶
        </span>
      </motion.button>
    </div>
  );
};

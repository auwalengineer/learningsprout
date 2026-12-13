import React from 'react';
import { Volume2 } from 'lucide-react';
import { motion } from 'motion/react';
import { AVATAR_OPTIONS } from '../data/curriculum';
import type { AvatarId } from '../types';

interface MascotGuideProps {
  avatarId: AvatarId;
  message: string;
  isSpeaking?: boolean;
  onSpeak: () => void;
  actionLabel?: string;
}

export const MascotGuide: React.FC<MascotGuideProps> = ({
  avatarId,
  message,
  isSpeaking = false,
  onSpeak,
  actionLabel = 'Hear Voice',
}) => {
  const avatar = AVATAR_OPTIONS.find((a) => a.id === avatarId) || AVATAR_OPTIONS[0];

  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-sm">
      <motion.div
        animate={isSpeaking ? { scale: [1, 1.06, 1], rotate: [0, -3, 3, 0] } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.6, repeat: isSpeaking ? Infinity : 0 }}
        className={`relative w-14 h-14 rounded-2xl overflow-hidden ring-2 ${avatar.ringColor} shrink-0 bg-sky-50`}
      >
        <img
          src={avatar.imageUrl}
          alt={avatar.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </motion.div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-sky-700">{avatar.name}</p>
        <p className="text-sm font-medium text-slate-800 leading-snug mt-0.5">{message}</p>
      </div>

      <button
        type="button"
        onClick={onSpeak}
        className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-700 active:scale-[0.97] transition shrink-0 whitespace-nowrap"
        aria-label={actionLabel}
      >
        <Volume2 className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">{actionLabel}</span>
      </button>
    </div>
  );
};

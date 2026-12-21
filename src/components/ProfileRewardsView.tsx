import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AVATAR_OPTIONS, BADGE_CATALOG } from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop } from '../utils/soundFx';
import { speak, speakSpellWord } from '../utils/speech';
import { ParentGate } from './kid/ParentGate';
import { ParentArea } from './ParentArea';
import { badgeLine, starsCountLine } from '../data/voiceLines';

/**
 * The child's prize room: their buddy, their stars, a sticker shelf and the words they've
 * spelled. Everything is a picture; tapping it says what it is. Settings sit behind the
 * press-and-hold gear in the corner.
 */
export const ProfileRewardsView: React.FC = () => {
  const { activeProfile } = useFamily();
  const [parentOpen, setParentOpen] = useState(false);

  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === activeProfile.avatarId) || AVATAR_OPTIONS[0];

  return (
    <div className="relative space-y-6">
      <div className="absolute top-0 right-0 z-10">
        <ParentGate onUnlock={() => setParentOpen(true)} />
      </div>

      {/* Buddy and stars */}
      <div className="flex flex-col items-center gap-3 pt-2">
        <motion.img
          src={activeAvatar.imageUrl}
          alt=""
          referrerPolicy="no-referrer"
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="w-32 h-32 rounded-[2rem] object-cover ring-8 ring-amber-200 shadow-lg"
        />
        <button
          type="button"
          aria-label={`${activeProfile.stars} stars`}
          onClick={() => {
            playPop();
            speak(starsCountLine(activeProfile.stars));
          }}
          className="min-h-[64px] px-6 rounded-full bg-amber-100 border-b-4 border-amber-300 flex items-center gap-2 text-4xl font-extrabold text-amber-700 tabular-nums active:scale-95 transition"
        >
          <span aria-hidden="true">⭐</span>
          {activeProfile.stars}
        </button>
      </div>

      {/* Sticker shelf: earned stickers in colour, the rest greyed out. */}
      <section className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {BADGE_CATALOG.map((badge) => {
          const unlocked = activeProfile.unlockedBadgeIds.includes(badge.id);
          return (
            <motion.button
              key={badge.id}
              type="button"
              aria-label={badge.title}
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                playPop();
                speak(badgeLine(badge));
              }}
              className={`relative aspect-square rounded-3xl border-2 flex items-center justify-center text-5xl transition ${
                unlocked ? `${badge.colorClass} shadow-sm` : 'bg-slate-100 border-slate-200'
              }`}
            >
              <span aria-hidden="true" className={unlocked ? '' : 'grayscale opacity-30'}>
                {badge.icon}
              </span>
              {!unlocked && (
                <span aria-hidden="true" className="absolute bottom-1.5 right-2 text-xl">
                  🔒
                </span>
              )}
            </motion.button>
          );
        })}
      </section>

      {/* Words the child has spelled: tap to hear them spelled out. */}
      {activeProfile.masteredWords.length > 0 && (
        <section className="flex flex-wrap justify-center gap-2">
          {activeProfile.masteredWords.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => speakSpellWord(word)}
              className="min-h-[64px] px-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-900 font-display font-extrabold text-2xl inline-flex items-center gap-2 active:scale-95 transition"
            >
              <span aria-hidden="true" className="text-xl">
                🔊
              </span>
              <span>{word}</span>
            </button>
          ))}
        </section>
      )}

      {parentOpen && <ParentArea onClose={() => setParentOpen(false)} />}
    </div>
  );
};

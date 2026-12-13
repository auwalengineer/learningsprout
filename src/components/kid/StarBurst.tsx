import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const STAR_ANGLES = [0, 60, 120, 180, 240, 300];
const BURST_MS = 1000;

/** Plays a short burst of stars each time `trigger` increases (0 means never). */
export const StarBurst: React.FC<{ trigger: number }> = ({ trigger }) => {
  const [activeBurst, setActiveBurst] = useState(0);

  useEffect(() => {
    if (trigger <= 0) return;
    setActiveBurst(trigger);
    const timer = setTimeout(() => setActiveBurst(0), BURST_MS);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (!activeBurst) return null;

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      {STAR_ANGLES.map((angle) => {
        const rad = (angle * Math.PI) / 180;
        return (
          <motion.span
            key={`${activeBurst}-${angle}`}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: Math.cos(rad) * 90, y: Math.sin(rad) * 90, scale: 1.3, opacity: 0 }}
            transition={{ duration: BURST_MS / 1000, ease: 'easeOut' }}
            className="absolute text-4xl"
          >
            ⭐
          </motion.span>
        );
      })}
    </span>
  );
};

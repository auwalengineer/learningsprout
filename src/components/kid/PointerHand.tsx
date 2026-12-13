import React from 'react';
import { motion } from 'motion/react';

/** A bouncing hand that points at what to tap next. The parent element must be `relative`. */
export const PointerHand: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;
  return (
    <motion.span
      aria-hidden="true"
      initial={{ y: 0 }}
      animate={{ y: [0, -12, 0] }}
      transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      className="pointer-events-none absolute -bottom-6 right-0 z-10 text-5xl drop-shadow"
    >
      👆
    </motion.span>
  );
};

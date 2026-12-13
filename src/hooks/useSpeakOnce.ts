import { useCallback, useEffect, useRef, useState } from 'react';
import { speak } from '../utils/speech';

/**
 * Speaks `text` once each time `key` changes (a new screen or step), never on plain re-renders.
 * A null key means "don't speak automatically"; `replay()` always speaks now.
 */
export function useSpeakOnce(
  key: string | null,
  text: string
): { isSpeaking: boolean; replay: () => void } {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const lastSpokenKey = useRef<string | null>(null);
  const textRef = useRef(text);
  textRef.current = text;

  const say = useCallback((queue: boolean) => {
    speak(textRef.current, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      queue,
    });
  }, []);

  // A tap means "say it now", so it interrupts.
  const replay = useCallback(() => say(false), [say]);

  // An automatic line waits behind anything already playing (e.g. a tab's spoken name).
  useEffect(() => {
    if (key === null || key === lastSpokenKey.current) return;
    lastSpokenKey.current = key;
    say(true);
  }, [key, say]);

  return { isSpeaking, replay };
}

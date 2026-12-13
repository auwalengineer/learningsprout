import { stopSpeaking } from './speech';

// App-wide mute for Ollie's voice and sound effects. Stored per device; storage access can throw
// (private mode, blocked site data), so every read and write is guarded and defaults to unmuted.
const STORAGE_KEY = 'phonicssprout.muted';

function readStoredMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let muted = readStoredMuted();
const listeners = new Set<(muted: boolean) => void>();

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    // Keep the in-memory value; it just won't survive a restart.
  }
  if (next) stopSpeaking();
  listeners.forEach((listener) => listener(next));
}

export function subscribeMuted(listener: (muted: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

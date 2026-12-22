/**
 * Saved pronunciation attempts: the values written for each attempt (clamped to the Firestore
 * rules), guest-mode storage, and the family's speaking-check level.
 */
import type { SpeechAttemptInput, SpeechCheckLevel } from '../types';

export const LOCAL_ATTEMPT_LIMIT = 200;
const key = (profileId: string) => `phonics.speechAttempts.${profileId}`;

export function sanitizeAttempt(a: SpeechAttemptInput): SpeechAttemptInput {
  return {
    target: a.target.slice(0, 20),
    accuracy: Math.min(100, Math.max(0, Math.round(a.accuracy))),
    weakGrapheme: a.weakGrapheme ? a.weakGrapheme.slice(0, 3) : null,
    passed: a.passed,
    source: a.source,
  };
}

export function loadLocalAttempts(profileId: string): (SpeechAttemptInput & { at: number })[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key(profileId)) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendLocalAttempt(profileId: string, attempt: SpeechAttemptInput): void {
  const next = [...loadLocalAttempts(profileId), { ...sanitizeAttempt(attempt), at: Date.now() }];
  try {
    localStorage.setItem(key(profileId), JSON.stringify(next.slice(-LOCAL_ATTEMPT_LIMIT)));
  } catch {
    // Storage full or blocked: losing a practice record is fine.
  }
}

export function speechCheckLevel(prefs: { speechCheck?: SpeechCheckLevel }): SpeechCheckLevel {
  return prefs.speechCheck === 'normal' ? 'normal' : 'gentle';
}

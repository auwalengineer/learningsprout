export type AvatarId = 'owl' | 'lion' | 'panda' | 'fox';
export type AgeGroup = '3-4' | '5-6' | '7-8';
export type AppTab = 'stages' | 'join' | 'quiz' | 'games' | 'rewards';
export type ActivityMode = 'quiz' | 'phonics' | 'join' | 'game';

export type SpeechCheckLevel = 'gentle' | 'normal';

export interface FamilyAccount {
  ownerId: string;
  displayName: string;
  dailyGameLimitMinutes: number;
  voiceRate: number;
  /** How strict the pronunciation check is. Optional: older family docs don't have it. */
  speechCheck?: SpeechCheckLevel;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChildProfile {
  id: string;
  ownerId: string;
  name: string;
  ageGroup: AgeGroup;
  avatarId: AvatarId;
  stars: number;
  xp: number;
  streakDays: number;
  gameTimeSeconds: number;
  currentStage: number;
  completedLessonIds: string[];
  unlockedBadgeIds: string[];
  masteredWords: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

/** One scored pronunciation attempt, as the app produces it. */
export interface SpeechAttemptInput {
  /** The word the child was asked to say. */
  target: string;
  /** 0-100: the word's accuracy, or the letter's sound for a letter. */
  accuracy: number;
  /** The spelling of the weakest sound on a miss, e.g. 'c' or 'sh'. */
  weakGrapheme: string | null;
  passed: boolean;
  source: 'letter' | 'word' | 'join' | 'quiz' | 'spell';
}

/** families/{uid}/profiles/{profileId}/speechAttempts/{id}: immutable. */
export interface SpeechAttempt extends SpeechAttemptInput {
  id: string;
  ownerId: string;
  profileId: string;
  createdAt?: unknown;
}

export interface QuizResult {
  id: string;
  ownerId: string;
  profileId: string;
  mode: ActivityMode;
  stageId: number;
  score: number;
  starsEarned: number;
  durationSeconds: number;
  createdAt?: unknown;
}

export interface PhonicsLetter {
  letter: string;
  lowercase: string;
  phoneme: string;
  soundCue: string;
  spokenHint: string;
  exampleWord: string;
  emoji: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export interface WordItem {
  id: string;
  word: string;
  stage: number;
  emoji: string;
  phonemes: string[];
  hint: string;
  onset: string;
  rime: string;
}

export interface JoinStrokePair {
  id: string;
  pair: string;
  first: string;
  second: string;
  soundCue: string;
  sampleWord: string;
  /** sampleWord split into its sounds' spellings, for pronunciation feedback. */
  sampleGraphemes: string[];
  emoji: string;
  svgPath: string;
  startPoint: { x: number; y: number };
  midPoint: { x: number; y: number };
  endPoint: { x: number; y: number };
}

export interface StageDefinition {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  colorClass: string;
  accentHex: string;
  lessonCount: number;
  unlockStars: number;
}

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  requirementText: string;
  colorClass: string;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { BADGE_CATALOG, LEARNING_STAGES } from '../data/curriculum';
import { setGlobalVoiceRate } from '../utils/speech';
import { appendLocalAttempt, sanitizeAttempt } from '../utils/speechAttempts';
import type {
  ActivityMode,
  AgeGroup,
  AvatarId,
  ChildProfile,
  FamilyAccount,
  QuizResult,
  SpeechAttemptInput,
  SpeechCheckLevel,
} from '../types';

const LOCAL_PROFILES_KEY = 'phonicssprout_local_profiles_v1';
const LOCAL_ACTIVE_ID_KEY = 'phonicssprout_active_profile_v1';
const LOCAL_FAMILY_KEY = 'phonicssprout_local_family_v1';

const DEFAULT_LOCAL_PROFILE: ChildProfile = {
  id: 'explorer-1',
  ownerId: 'local',
  name: 'Mia',
  ageGroup: '5-6',
  avatarId: 'owl',
  stars: 3,
  xp: 30,
  streakDays: 1,
  gameTimeSeconds: 120,
  currentStage: 1,
  completedLessonIds: ['letter-A', 'letter-B'],
  unlockedBadgeIds: ['first-star'],
  masteredWords: ['CAT'],
};

const DEFAULT_FAMILY_PREFS: FamilyAccount = {
  ownerId: 'local',
  displayName: 'Family Learning Space',
  dailyGameLimitMinutes: 25,
  voiceRate: 0.88,
};

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `id_${Date.now()}`;
}

export interface ProgressRewardInput {
  starsDelta?: number;
  xpDelta?: number;
  gameTimeDeltaSeconds?: number;
  completedLessonId?: string;
  masteredWord?: string;
  badgeHintId?: string;
  quizLog?: {
    mode: ActivityMode;
    stageId: number;
    score: number;
    starsEarned: number;
    durationSeconds: number;
  };
}

interface FamilyContextValue {
  user: User | null;
  authReady: boolean;
  isSyncing: boolean;
  familyPrefs: FamilyAccount;
  profiles: ChildProfile[];
  activeProfile: ChildProfile;
  recentResults: QuizResult[];
  newlyUnlockedBadgeId: string | null;
  clearNewBadgeAlert: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setActiveProfileId: (id: string) => void;
  createChildProfile: (input: {
    name: string;
    ageGroup: AgeGroup;
    avatarId: AvatarId;
  }) => Promise<void>;
  updateChildDetails: (
    profileId: string,
    input: { name: string; ageGroup: AgeGroup; avatarId: AvatarId }
  ) => Promise<void>;
  deleteChildProfile: (profileId: string) => Promise<void>;
  updateFamilyPrefs: (input: {
    displayName: string;
    dailyGameLimitMinutes: number;
    voiceRate: number;
    speechCheck?: SpeechCheckLevel;
  }) => Promise<void>;
  recordProgress: (input: ProgressRewardInput) => Promise<string[]>;
  /** Saves a scored pronunciation attempt on the active child's profile. */
  recordSpeechAttempt: (attempt: SpeechAttemptInput) => Promise<void>;
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

function loadLocalProfiles(): ChildProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    if (!raw) return [DEFAULT_LOCAL_PROFILE];
    const parsed = JSON.parse(raw) as ChildProfile[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_LOCAL_PROFILE];
  } catch {
    return [DEFAULT_LOCAL_PROFILE];
  }
}

function loadLocalFamily(): FamilyAccount {
  try {
    const raw = localStorage.getItem(LOCAL_FAMILY_KEY);
    if (!raw) return DEFAULT_FAMILY_PREFS;
    return { ...DEFAULT_FAMILY_PREFS, ...(JSON.parse(raw) as Partial<FamilyAccount>) };
  } catch {
    return DEFAULT_FAMILY_PREFS;
  }
}

function evaluateUnlockedBadges(
  profile: ChildProfile,
  hintBadgeId?: string
): string[] {
  const badges = new Set(profile.unlockedBadgeIds);
  if (profile.stars >= 1) badges.add('first-star');
  if (profile.completedLessonIds.length >= 5) badges.add('abc-explorer');
  if (profile.masteredWords.length >= 5) badges.add('blend-builder');
  if (profile.stars >= 25) badges.add('super-speller');
  if (hintBadgeId && BADGE_CATALOG.some((b) => b.id === hintBadgeId)) {
    badges.add(hintBadgeId);
  }
  return Array.from(badges).slice(0, 50);
}

function computeUnlockedStage(stars: number): number {
  let stage = 1;
  for (const s of LEARNING_STAGES) {
    if (stars >= s.unlockStars) {
      stage = s.id;
    }
  }
  return Math.min(5, Math.max(1, stage));
}

export const FamilyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [profiles, setProfiles] = useState<ChildProfile[]>(loadLocalProfiles);
  const [activeProfileId, setActiveProfileIdState] = useState<string>(() => {
    return localStorage.getItem(LOCAL_ACTIVE_ID_KEY) || loadLocalProfiles()[0].id;
  });
  const [familyPrefs, setFamilyPrefs] = useState<FamilyAccount>(loadLocalFamily);
  const [recentResults, setRecentResults] = useState<QuizResult[]>([]);
  const [newlyUnlockedBadgeId, setNewlyUnlockedBadgeId] = useState<string | null>(null);

  useEffect(() => {
    setGlobalVoiceRate(familyPrefs.voiceRate);
  }, [familyPrefs.voiceRate]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Ensure family document exists and subscribe to child profiles when signed in
  useEffect(() => {
    if (!authReady || !user) {
      if (authReady && !user) {
        const local = loadLocalProfiles();
        setProfiles(local);
        setFamilyPrefs(loadLocalFamily());
        setRecentResults([]);
      }
      return;
    }

    const uid = user.uid;
    const familyPath = `families/${uid}`;
    const profilesPath = `families/${uid}/profiles`;
    let unsubProfiles: (() => void) | undefined;

    const bootstrapAndListen = async () => {
      setIsSyncing(true);
      try {
        const familyRef = doc(db, 'families', uid);
        const familySnap = await getDoc(familyRef);

        if (!familySnap.exists()) {
          const initialFamily = {
            ownerId: uid,
            displayName: (user.displayName?.slice(0, 40) || 'My Family').trim(),
            dailyGameLimitMinutes: 25,
            voiceRate: 0.88,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(familyRef, initialFamily);
          setFamilyPrefs({
            ownerId: uid,
            displayName: initialFamily.displayName,
            dailyGameLimitMinutes: 25,
            voiceRate: 0.88,
          });
        } else {
          const data = familySnap.data() as FamilyAccount;
          setFamilyPrefs(data);
        }

        const existingProfilesSnap = await getDocs(
          query(collection(db, profilesPath), where('ownerId', '==', uid), limit(20))
        );

        if (existingProfilesSnap.empty) {
          const starterId = `child_${Date.now()}`;
          await setDoc(doc(db, profilesPath, starterId), {
            ownerId: uid,
            name: 'Leo',
            ageGroup: '5-6',
            avatarId: 'owl',
            stars: 0,
            xp: 0,
            streakDays: 1,
            gameTimeSeconds: 0,
            currentStage: 1,
            completedLessonIds: [],
            unlockedBadgeIds: [],
            masteredWords: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const liveQuery = query(
          collection(db, profilesPath),
          where('ownerId', '==', uid),
          limit(20)
        );

        unsubProfiles = onSnapshot(
          liveQuery,
          (snapshot) => {
            const loaded: ChildProfile[] = snapshot.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ChildProfile, 'id'>),
            }));
            if (loaded.length > 0) {
              setProfiles(loaded);
              setActiveProfileIdState((prev) =>
                loaded.some((p) => p.id === prev) ? prev : loaded[0].id
              );
            }
            setIsSyncing(false);
          },
          (err) => {
            setIsSyncing(false);
            handleFirestoreError(err, OperationType.LIST, profilesPath);
          }
        );
      } catch (err) {
        setIsSyncing(false);
        handleFirestoreError(err, OperationType.GET, familyPath);
      }
    };

    void bootstrapAndListen();

    return () => {
      if (unsubProfiles) unsubProfiles();
    };
  }, [authReady, user]);

  // Persist local state when in guest/offline-local mode
  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(profiles));
      localStorage.setItem(LOCAL_FAMILY_KEY, JSON.stringify(familyPrefs));
    }
  }, [profiles, familyPrefs, user]);

  // Load recent quiz results for active profile when signed in
  useEffect(() => {
    if (!authReady || !user || !activeProfileId) return;
    const uid = user.uid;
    const resultsPath = `families/${uid}/profiles/${activeProfileId}/quizResults`;
    let cancelled = false;

    const loadResults = async () => {
      try {
        const q = query(
          collection(db, resultsPath),
          where('ownerId', '==', uid),
          limit(20)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setRecentResults(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizResult, 'id'>) }))
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, resultsPath);
      }
    };

    void loadResults();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeProfileId]);

  const activeProfile = useMemo(() => {
    return profiles.find((p) => p.id === activeProfileId) || profiles[0] || DEFAULT_LOCAL_PROFILE;
  }, [profiles, activeProfileId]);

  const setActiveProfileId = useCallback((id: string) => {
    setActiveProfileIdState(id);
    localStorage.setItem(LOCAL_ACTIVE_ID_KEY, id);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const createChildProfile = useCallback(
    async (input: { name: string; ageGroup: AgeGroup; avatarId: AvatarId }) => {
      const cleanName = input.name.trim().slice(0, 30) || 'Explorer';
      const newId = sanitizeId(`child_${Date.now()}`);

      if (user) {
        const path = `families/${user.uid}/profiles`;
        try {
          await setDoc(doc(db, path, newId), {
            ownerId: user.uid,
            name: cleanName,
            ageGroup: input.ageGroup,
            avatarId: input.avatarId,
            stars: 0,
            xp: 0,
            streakDays: 1,
            gameTimeSeconds: 0,
            currentStage: 1,
            completedLessonIds: [],
            unlockedBadgeIds: [],
            masteredWords: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setActiveProfileId(newId);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `${path}/${newId}`);
        }
      } else {
        const created: ChildProfile = {
          id: newId,
          ownerId: 'local',
          name: cleanName,
          ageGroup: input.ageGroup,
          avatarId: input.avatarId,
          stars: 0,
          xp: 0,
          streakDays: 1,
          gameTimeSeconds: 0,
          currentStage: 1,
          completedLessonIds: [],
          unlockedBadgeIds: [],
          masteredWords: [],
        };
        setProfiles((prev) => [...prev, created]);
        setActiveProfileId(newId);
      }
    },
    [user, setActiveProfileId]
  );

  const updateChildDetails = useCallback(
    async (
      profileId: string,
      input: { name: string; ageGroup: AgeGroup; avatarId: AvatarId }
    ) => {
      const cleanName = input.name.trim().slice(0, 30) || 'Explorer';
      if (user) {
        const path = `families/${user.uid}/profiles/${profileId}`;
        try {
          await updateDoc(doc(db, 'families', user.uid, 'profiles', profileId), {
            name: cleanName,
            ageGroup: input.ageGroup,
            avatarId: input.avatarId,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setProfiles((prev) =>
          prev.map((p) =>
            p.id === profileId
              ? { ...p, name: cleanName, ageGroup: input.ageGroup, avatarId: input.avatarId }
              : p
          )
        );
      }
    },
    [user]
  );

  const deleteChildProfile = useCallback(
    async (profileId: string) => {
      if (profiles.length <= 1) return;
      if (user) {
        const path = `families/${user.uid}/profiles/${profileId}`;
        try {
          await deleteDoc(doc(db, 'families', user.uid, 'profiles', profileId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setProfiles((prev) => {
          const next = prev.filter((p) => p.id !== profileId);
          if (activeProfileId === profileId && next[0]) {
            setActiveProfileId(next[0].id);
          }
          return next;
        });
      }
    },
    [user, profiles.length, activeProfileId, setActiveProfileId]
  );

  const updateFamilyPrefs = useCallback(
    async (input: {
      displayName: string;
      dailyGameLimitMinutes: number;
      voiceRate: number;
      speechCheck?: SpeechCheckLevel;
    }) => {
      const cleanDisplay = input.displayName.trim().slice(0, 60) || 'My Family';
      const limitMins = Math.min(120, Math.max(5, Math.round(input.dailyGameLimitMinutes)));
      const rate = Math.min(1.3, Math.max(0.6, Number(input.voiceRate.toFixed(2))));
      const check = input.speechCheck ? { speechCheck: input.speechCheck } : {};

      if (user) {
        const path = `families/${user.uid}`;
        try {
          await updateDoc(doc(db, 'families', user.uid), {
            displayName: cleanDisplay,
            dailyGameLimitMinutes: limitMins,
            voiceRate: rate,
            ...check,
            updatedAt: serverTimestamp(),
          });
          setFamilyPrefs((prev) => ({
            ...prev,
            displayName: cleanDisplay,
            dailyGameLimitMinutes: limitMins,
            voiceRate: rate,
            ...check,
          }));
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setFamilyPrefs((prev) => ({
          ...prev,
          displayName: cleanDisplay,
          dailyGameLimitMinutes: limitMins,
          voiceRate: rate,
          ...check,
        }));
      }
    },
    [user]
  );

  const recordSpeechAttempt = useCallback(
    async (attempt: SpeechAttemptInput) => {
      const profileId = activeProfile.id;
      if (!user) {
        appendLocalAttempt(profileId, attempt);
        return;
      }
      const attemptId = sanitizeId(`att_${Date.now()}`);
      const path = `families/${user.uid}/profiles/${profileId}/speechAttempts/${attemptId}`;
      try {
        await setDoc(doc(db, path), {
          ownerId: user.uid,
          profileId,
          ...sanitizeAttempt(attempt),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        // A lost practice record must never interrupt the child; log it and carry on.
        console.warn('Could not save speech attempt', path, err);
      }
    },
    [activeProfile.id, user]
  );

  const recordProgress = useCallback(
    async (input: ProgressRewardInput): Promise<string[]> => {
      const target = activeProfile;
      const nextStars = Math.min(100000, target.stars + Math.max(0, input.starsDelta || 0));
      const nextXp = Math.min(1000000, target.xp + Math.max(0, input.xpDelta || 0));
      const nextGameTime = Math.min(
        8640000,
        target.gameTimeSeconds + Math.max(0, input.gameTimeDeltaSeconds || 0)
      );

      const lessonSet = new Set(target.completedLessonIds);
      if (input.completedLessonId) {
        lessonSet.add(input.completedLessonId.slice(0, 64));
      }
      const nextLessons = Array.from(lessonSet).slice(0, 200);

      const wordSet = new Set(target.masteredWords);
      if (input.masteredWord) {
        wordSet.add(input.masteredWord.toUpperCase().slice(0, 64));
      }
      const nextWords = Array.from(wordSet).slice(0, 300);

      const nextStage = Math.max(target.currentStage, computeUnlockedStage(nextStars));

      const draftUpdated: ChildProfile = {
        ...target,
        stars: nextStars,
        xp: nextXp,
        gameTimeSeconds: nextGameTime,
        currentStage: nextStage,
        completedLessonIds: nextLessons,
        masteredWords: nextWords,
      };

      const nextBadges = evaluateUnlockedBadges(draftUpdated, input.badgeHintId);
      const addedBadges = nextBadges.filter((b) => !target.unlockedBadgeIds.includes(b));
      if (addedBadges.length > 0) {
        setNewlyUnlockedBadgeId(addedBadges[0]);
      }

      if (user) {
        const profilePath = `families/${user.uid}/profiles/${target.id}`;
        try {
          await updateDoc(doc(db, 'families', user.uid, 'profiles', target.id), {
            stars: nextStars,
            xp: nextXp,
            streakDays: target.streakDays,
            gameTimeSeconds: nextGameTime,
            currentStage: nextStage,
            completedLessonIds: nextLessons,
            unlockedBadgeIds: nextBadges,
            masteredWords: nextWords,
            updatedAt: serverTimestamp(),
          });

          if (input.quizLog) {
            const resultId = sanitizeId(`res_${Date.now()}`);
            const resultPath = `${profilePath}/quizResults/${resultId}`;
            const payload = {
              ownerId: user.uid,
              profileId: target.id,
              mode: input.quizLog.mode,
              stageId: Math.min(5, Math.max(1, input.quizLog.stageId)),
              score: Math.min(100, Math.max(0, Math.round(input.quizLog.score))),
              starsEarned: Math.min(100, Math.max(0, Math.round(input.quizLog.starsEarned))),
              durationSeconds: Math.min(3600, Math.max(0, Math.round(input.quizLog.durationSeconds))),
              createdAt: serverTimestamp(),
            };
            await setDoc(doc(db, resultPath), payload);
            setRecentResults((prev) => [{ id: resultId, ...payload }, ...prev.slice(0, 19)]);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, profilePath);
        }
      } else {
        setProfiles((prev) =>
          prev.map((p) =>
            p.id === target.id
              ? { ...draftUpdated, unlockedBadgeIds: nextBadges }
              : p
          )
        );
        if (input.quizLog) {
          const localRes: QuizResult = {
            id: `local_${Date.now()}`,
            ownerId: 'local',
            profileId: target.id,
            ...input.quizLog,
          };
          setRecentResults((prev) => [localRes, ...prev.slice(0, 19)]);
        }
      }

      return addedBadges;
    },
    [activeProfile, user]
  );

  const clearNewBadgeAlert = useCallback(() => setNewlyUnlockedBadgeId(null), []);

  return (
    <FamilyContext.Provider
      value={{
        user,
        authReady,
        isSyncing,
        familyPrefs,
        profiles,
        activeProfile,
        recentResults,
        newlyUnlockedBadgeId,
        clearNewBadgeAlert,
        signInWithGoogle,
        signOutUser,
        setActiveProfileId,
        createChildProfile,
        updateChildDetails,
        deleteChildProfile,
        updateFamilyPrefs,
        recordProgress,
        recordSpeechAttempt,
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
};

export function useFamily(): FamilyContextValue {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used within FamilyProvider');
  return ctx;
}

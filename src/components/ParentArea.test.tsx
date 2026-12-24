import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParentArea } from './ParentArea';

const updateFamilyPrefs = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('../utils/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn() }));
vi.mock('../utils/soundFx', () => ({ playPop: vi.fn(), playSuccessChime: vi.fn() }));
vi.mock('../context/FamilyContext', () => {
  const profile = {
    id: 'p1', name: 'Mia', avatarId: 'owl', ageGroup: '5-6', stars: 7, xp: 40, currentStage: 1,
    gameTimeSeconds: 0, completedLessonIds: [], masteredWords: [], unlockedBadgeIds: [],
  };
  return {
    useFamily: () => ({
      user: null,
      familyPrefs: { displayName: 'Family', voiceRate: 0.9, dailyGameLimitMinutes: 20 },
      profiles: [profile],
      activeProfile: profile,
      recentResults: [],
      signInWithGoogle: vi.fn(),
      signOutUser: vi.fn(),
      setActiveProfileId: vi.fn(),
      createChildProfile: vi.fn(),
      deleteChildProfile: vi.fn(),
      updateFamilyPrefs,
    }),
  };
});

describe('ParentArea speaking check', () => {
  it('starts on Gentle and saves Normal', () => {
    render(<ParentArea onClose={vi.fn()} />);
    expect(screen.getByRole('radio', { name: 'Gentle' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Normal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Controls' }));
    expect(updateFamilyPrefs).toHaveBeenCalledWith(expect.objectContaining({ speechCheck: 'normal' }));
  });
});

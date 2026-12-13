import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BADGE_CATALOG } from '../data/curriculum';
import { speak } from '../utils/speech';
import { ProfileRewardsView } from './ProfileRewardsView';

vi.mock('../utils/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/speech')>()),
  speak: vi.fn(),
  speakSpellWord: vi.fn(),
  stopSpeaking: vi.fn(),
}));
vi.mock('../utils/soundFx', () => ({ playPop: vi.fn(), playSuccessChime: vi.fn() }));
vi.mock('../context/FamilyContext', () => {
  const profile = {
    id: 'p1',
    name: 'Mia',
    avatarId: 'owl',
    ageGroup: '5-6',
    stars: 7,
    xp: 40,
    currentStage: 1,
    gameTimeSeconds: 0,
    completedLessonIds: [],
    masteredWords: ['CAT'],
    unlockedBadgeIds: [],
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
      updateFamilyPrefs: vi.fn(),
    }),
  };
});

function openParentArea() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  render(<ProfileRewardsView />);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Grown-ups: press and hold' }));
  act(() => void vi.advanceTimersByTime(3000));
}

describe('ProfileRewardsView', () => {
  afterEach(() => vi.useRealTimers());

  it('child view hides parent controls', () => {
    render(<ProfileRewardsView />);
    expect(screen.queryByText('Add Child')).toBeNull();
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.queryByText(/Sign In with Google/)).toBeNull();
  });

  it('holding the gear for 3 seconds opens the parent area', () => {
    openParentArea();
    expect(screen.getByText('Add Child')).toBeInTheDocument();
    expect(screen.getAllByRole('slider')).toHaveLength(2);
  });

  it('close returns to the child view', () => {
    openParentArea();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Add Child')).toBeNull();
  });

  it('tapping a sticker speaks it', () => {
    render(<ProfileRewardsView />);
    const badge = BADGE_CATALOG[0];
    fireEvent.click(screen.getByRole('button', { name: badge.title }));
    expect(speak).toHaveBeenCalledWith(`${badge.title}! ${badge.requirementText}`);
  });
});

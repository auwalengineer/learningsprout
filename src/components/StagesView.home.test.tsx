import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { speak } from '../utils/speech';
import { StagesView } from './StagesView';

vi.mock('../utils/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/speech')>()),
  speak: vi.fn(),
  speakPhonicsCue: vi.fn(),
  speakSpellWord: vi.fn(),
  stopSpeaking: vi.fn(),
}));
vi.mock('../utils/soundFx', () => ({
  playPop: vi.fn(),
  playSnap: vi.fn(),
  playSuccessChime: vi.fn(),
  playTryAgainTone: vi.fn(),
  playStarDing: vi.fn(),
}));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({
    activeProfile: {
      id: 'p1',
      name: 'Mia',
      avatarId: 'owl',
      stars: 3,
      currentStage: 1,
      completedLessonIds: [],
      masteredWords: [],
      unlockedBadgeIds: [],
    },
    recordProgress: vi.fn().mockResolvedValue([]),
  }),
}));

describe('StagesView home map', () => {
  it('shows five islands', () => {
    render(<StagesView onNavigateTab={vi.fn()} />);
    expect(screen.getAllByRole('button', { name: /^Stage \d/ })).toHaveLength(5);
  });

  it('Ollie asks the child to tap an island', () => {
    render(<StagesView onNavigateTab={vi.fn()} />);
    expect(speak).toHaveBeenCalledWith('Tap an island to play!', expect.anything());
  });

  it('has no description text to read', () => {
    render(<StagesView onNavigateTab={vi.fn()} />);
    expect(screen.queryByText(/Hear every letter sound/)).toBeNull();
    expect(screen.queryByText(/Learn Phonics, Joining/)).toBeNull();
  });

  it('locked island says how many more stars are needed', () => {
    render(<StagesView onNavigateTab={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stage 3: Blend Builders' }));
    expect(speak).toHaveBeenCalledWith('You need 9 more stars!');
  });

  it('unlocked island opens the stage', () => {
    render(<StagesView onNavigateTab={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stage 1: Letter Land' }));
    expect(screen.getByRole('button', { name: /hear sound/i })).toBeInTheDocument();
  });

  it('Stage 2 still goes to the Join tab', () => {
    const onNavigateTab = vi.fn();
    render(<StagesView onNavigateTab={onNavigateTab} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stage 2: Join & Connect' }));
    expect(onNavigateTab).toHaveBeenCalledWith('join');
  });
});

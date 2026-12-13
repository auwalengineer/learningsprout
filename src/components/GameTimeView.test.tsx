import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { speak } from '../utils/speech';
import { GameTimeView } from './GameTimeView';

vi.mock('../utils/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/speech')>()),
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
}));
vi.mock('../utils/soundFx', () => ({
  playPop: vi.fn(),
  playSnap: vi.fn(),
  playSuccessChime: vi.fn(),
  playTryAgainTone: vi.fn(),
  playVictoryFanfare: vi.fn(),
}));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({
    activeProfile: { id: 'p1', name: 'Mia', avatarId: 'owl', stars: 3, gameTimeSeconds: 300 },
    familyPrefs: { dailyGameLimitMinutes: 20 },
    recordProgress: vi.fn().mockResolvedValue([]),
  }),
}));

describe('GameTimeView menu', () => {
  it('menu shows three game buttons that speak their names', () => {
    render(<GameTimeView />);
    expect(speak).toHaveBeenCalledWith('Pick a game!', expect.anything());
    for (const name of ['Bubble Pop', 'Rocket', 'Memory']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Rocket' }));
    expect(speak).toHaveBeenCalledWith('Rocket');
  });

  it('menu has no description paragraphs', () => {
    render(<GameTimeView />);
    expect(screen.queryByText(/Listen to the voice cue/)).toBeNull();
    expect(screen.queryByText(/Game Time Arcade/)).toBeNull();
    expect(screen.queryByText(/min$/)).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Game time' })).toBeInTheDocument();
  });
});

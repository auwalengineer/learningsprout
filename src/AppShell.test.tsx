import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { speak } from './utils/speech';

vi.mock('./utils/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn() }));
vi.mock('./utils/soundFx', () => ({ playPop: vi.fn() }));
vi.mock('./context/FamilyContext', () => ({
  FamilyProvider: ({ children }: { children: React.ReactNode }) => children,
  useFamily: () => ({
    activeProfile: { id: 'p1', name: 'Mia', stars: 3, avatarId: 'owl' },
    newlyUnlockedBadgeId: null,
    clearNewBadgeAlert: vi.fn(),
  }),
}));
vi.mock('./components/StagesView', () => ({ StagesView: () => <div>stages-view</div> }));
vi.mock('./components/JoinAlphabetsView', () => ({ JoinAlphabetsView: () => <div>join-view</div> }));
vi.mock('./components/QuizArenaView', () => ({ QuizArenaView: () => <div>quiz-view</div> }));
vi.mock('./components/GameTimeView', () => ({ GameTimeView: () => <div>games-view</div> }));
vi.mock('./components/ProfileRewardsView', () => ({ ProfileRewardsView: () => <div>rewards-view</div> }));

function startApp() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
}

describe('App shell', () => {
  it('opens on the start screen and greets the child by name', () => {
    render(<App />);
    expect(screen.queryByText('stages-view')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(speak).toHaveBeenCalledWith("Hi Mia! Let's play!");
    expect(screen.getByText('stages-view')).toBeInTheDocument();
  });

  it('tab buttons speak their names and switch screens', async () => {
    startApp();
    const nav = screen.getByRole('navigation', { name: 'Mobile Navigation' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Quiz' }));
    expect(speak).toHaveBeenCalledWith('Quiz!');
    // The previous screen animates out before the next one mounts.
    expect(await screen.findByText('quiz-view')).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole('button', { name: 'Rewards' }));
    expect(speak).toHaveBeenCalledWith('Prizes!');
  });

  it('nav shows no visible words', () => {
    startApp();
    const nav = screen.getByRole('navigation', { name: 'Mobile Navigation' });
    expect(within(nav).queryByText('Quiz')).toBeNull();
    expect(within(nav).queryByText('Stages')).toBeNull();
  });

  it('mute toggle flips the label', () => {
    startApp();
    fireEvent.click(screen.getByRole('button', { name: 'Mute' }));
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unmute' }));
    expect(screen.getByRole('button', { name: 'Mute' })).toBeInTheDocument();
  });

  it('has no install button in the header', () => {
    startApp();
    expect(screen.queryByText(/install/i)).toBeNull();
  });
});

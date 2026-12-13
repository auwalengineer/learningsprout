import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { speak } from '../utils/speech';
import { buildQuizRound, QuizArenaView } from './QuizArenaView';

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
    activeProfile: { id: 'p1', name: 'Mia', avatarId: 'owl', stars: 3, currentStage: 1 },
    recordProgress: vi.fn().mockResolvedValue([]),
  }),
}));

// The first round after pressing play uses seed 2 over all stages.
const round = buildQuizRound(0, 2);
const timesSpoken = (text: string) =>
  vi.mocked(speak).mock.calls.filter((c) => c[0] === text).length;

function tap(name: string) {
  fireEvent.click(screen.getAllByRole('button', { name }).find((b) => !b.hasAttribute('disabled'))!);
}

describe('QuizArenaView', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('ready screen has one play button and no mode cards', () => {
    render(<QuizArenaView />);
    expect(screen.getByRole('button', { name: 'Play quiz' })).toBeInTheDocument();
    expect(speak).toHaveBeenCalledWith('Press play for a quiz!', expect.anything());
    expect(screen.queryByText('Word Match')).toBeNull();
    expect(screen.queryByText(/Start 5-Question Quiz/)).toBeNull();
  });

  it('each question is spoken exactly once', () => {
    render(<QuizArenaView />);
    fireEvent.click(screen.getByRole('button', { name: 'Play quiz' }));
    expect(timesSpoken(round[0].spokenPrompt)).toBe(1);

    tap(round[0].target);
    act(() => void vi.advanceTimersByTime(1000));
    expect(timesSpoken(round[0].spokenPrompt)).toBe(1);
    expect(timesSpoken(round[1].spokenPrompt)).toBe(1);
  });

  it('shows progress as dots, not words', () => {
    render(<QuizArenaView />);
    fireEvent.click(screen.getByRole('button', { name: 'Play quiz' }));
    expect(screen.queryByText(/Question 1/)).toBeNull();
    expect(screen.getAllByTestId('quiz-dot')).toHaveLength(5);
  });

  it('summary shows play again', async () => {
    render(<QuizArenaView />);
    fireEvent.click(screen.getByRole('button', { name: 'Play quiz' }));

    tap(round[0].target);
    act(() => void vi.advanceTimersByTime(1000));
    tap(round[1].target);
    act(() => void vi.advanceTimersByTime(1000));
    for (const ch of round[2].target.split('')) tap(`Tile ${ch}`);
    act(() => void vi.advanceTimersByTime(1200));
    tap(round[3].target);
    act(() => void vi.advanceTimersByTime(1000));
    tap('Say it');
    tap('I said it');
    await act(async () => void vi.advanceTimersByTime(1200));

    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to start' }));
    expect(screen.getByRole('button', { name: 'Play quiz' })).toBeInTheDocument();
  });
});

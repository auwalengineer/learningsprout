import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { JOIN_STROKE_PAIRS } from '../data/curriculum';
import { speak } from '../utils/speech';
import { JoinAlphabetsView } from './JoinAlphabetsView';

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
}));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({
    activeProfile: {
      id: 'p1',
      name: 'Mia',
      avatarId: 'owl',
      stars: 3,
      completedLessonIds: [],
      masteredWords: [],
    },
    recordProgress: vi.fn().mockResolvedValue([]),
  }),
}));

// jsdom has no canvas; the view must cope with getContext returning null.
HTMLCanvasElement.prototype.getContext = (() => null) as never;

const spokenTexts = () => vi.mocked(speak).mock.calls.map((c) => c[0]);

describe('JoinAlphabetsView', () => {
  it('speaks the trace instruction once per letter pair', () => {
    const { rerender } = render(<JoinAlphabetsView />);
    const first = JOIN_STROKE_PAIRS[0];
    expect(spokenTexts().filter((t) => t.includes(first.soundCue))).toHaveLength(1);

    rerender(<JoinAlphabetsView />);
    expect(spokenTexts().filter((t) => t.includes(first.soundCue))).toHaveLength(1);

    const second = JOIN_STROKE_PAIRS[1];
    fireEvent.click(screen.getByRole('button', { name: `Pair ${second.pair}` }));
    expect(spokenTexts().filter((t) => t.includes(second.soundCue))).toHaveLength(1);
  });

  it('switching to Snap and blend speaks its instruction', () => {
    render(<JoinAlphabetsView />);
    fireEvent.click(screen.getByRole('button', { name: 'Snap and blend' }));
    expect(speak).toHaveBeenCalledWith('Pick two blocks to make a word!', expect.anything());
  });

  it('has no instruction sentences', () => {
    render(<JoinAlphabetsView />);
    expect(screen.queryByText(/Trace with your finger/)).toBeNull();
    expect(screen.queryByText(/Learn to Join Alphabets/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Trace' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
  });
});

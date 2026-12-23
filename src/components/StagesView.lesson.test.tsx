import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { speak, speakLetterLesson, speakPhonicsCue } from '../utils/speech';
import { SpeakRepeatBox } from './SpeakRepeatBox';
import { StagesView } from './StagesView';

vi.mock('../utils/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/speech')>()),
  speak: vi.fn(),
  speakLetterLesson: vi.fn(),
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
const recordProgress = vi.hoisted(() => vi.fn());
const stars = vi.hoisted(() => ({ value: 3 }));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({
    activeProfile: {
      id: 'p1',
      name: 'Mia',
      avatarId: 'owl',
      get stars() {
        return stars.value;
      },
      currentStage: 1,
      completedLessonIds: [],
      masteredWords: [],
      unlockedBadgeIds: [],
    },
    recordProgress,
  }),
}));

function openLetterLand() {
  render(<StagesView onNavigateTab={vi.fn()} />);
  vi.mocked(speak).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Stage 1: Letter Land' }));
}

describe('Letter lesson', () => {
  it('opening Stage 1 speaks one utterance with the prompt folded in', () => {
    openLetterLand();
    expect(speakLetterLesson).toHaveBeenCalledTimes(1);
    expect(vi.mocked(speakLetterLesson).mock.calls[0][0].letter).toBe('A');
    expect(speak).not.toHaveBeenCalled();
    expect(speakPhonicsCue).not.toHaveBeenCalled();
  });

  it('wrong letter tile replays the prompt', () => {
    openLetterLand();
    fireEvent.click(screen.getByRole('button', { name: 'F' }));
    expect(speakLetterLesson).toHaveBeenCalledTimes(2);
    expect(recordProgress).not.toHaveBeenCalled();
  });

  it('right letter tile records progress', () => {
    recordProgress.mockResolvedValue([]);
    openLetterLand();
    fireEvent.click(screen.getByRole('button', { name: 'A' }));
    expect(recordProgress).toHaveBeenCalledWith(
      expect.objectContaining({ completedLessonId: 'letter-A' })
    );
  });

  it('shows picture buttons for hearing and spelling', () => {
    openLetterLand();
    expect(screen.getByRole('button', { name: 'Hear sound' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spell the word' })).toBeInTheDocument();
    expect(screen.queryByText(/Tap the letter/)).toBeNull();
  });
});

describe('Speak & Repeat', () => {
  it('fallback is a thumbs-up button', () => {
    const onSuccess = vi.fn();
    render(
      <SpeakRepeatBox promptLabel="A" targets={['A']} onSuccess={onSuccess} onListenAgain={vi.fn()} />
    );
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
    fireEvent.click(screen.getByRole('button', { name: 'I said it' }));
    expect(onSuccess).toHaveBeenCalled();
    expect(screen.queryByText(/Microphone is unavailable/)).toBeNull();
  });
});

describe('Spelling stage', () => {
  it('each new word is announced exactly once', () => {
    stars.value = 20;
    render(<StagesView onNavigateTab={vi.fn()} />);
    vi.mocked(speak).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Stage 3: Blend Builders' }));
    const said = () => vi.mocked(speak).mock.calls.map((c) => c[0]);
    expect(said().filter((t) => t === 'Which letter says suh?')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Word DOG' }));
    expect(said().filter((t) => t === 'Spell DOG!')).toHaveLength(1);
    expect(said().filter((t) => t === 'DOG')).toHaveLength(0);
    stars.value = 3;
  });
});

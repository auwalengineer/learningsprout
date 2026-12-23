import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StagesView } from './StagesView';

const h = vi.hoisted(() => ({
  configured: { value: true },
  recordProgress: vi.fn().mockResolvedValue([]),
}));
vi.mock('../utils/speech', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/speech')>()),
  speak: vi.fn(),
  speakPhonicsCue: vi.fn(),
  speakSpellWord: vi.fn(),
  stopSpeaking: vi.fn(),
}));
vi.mock('../utils/soundFx', () => ({
  playPop: vi.fn(), playSnap: vi.fn(), playSuccessChime: vi.fn(), playTryAgainTone: vi.fn(), playStarDing: vi.fn(),
}));
vi.mock('../utils/pronunciation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/pronunciation')>()),
  isAssessConfigured: () => h.configured.value,
}));
vi.mock('./VoiceSpellBox', () => ({
  VoiceSpellBox: ({ word, onSpelled, onNeedTiles }: { word: { word: string }; onSpelled: () => void; onNeedTiles: () => void }) => (
    <div>
      <span>voice-box {word.word}</span>
      <button onClick={onSpelled}>fake spelled</button>
      <button onClick={onNeedTiles}>fake need tiles</button>
    </div>
  ),
}));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({
    activeProfile: {
      id: 'p1', name: 'Mia', avatarId: 'owl', stars: 40, currentStage: 3,
      completedLessonIds: [], masteredWords: [], unlockedBadgeIds: [],
    },
    familyPrefs: {},
    recordProgress: h.recordProgress,
    recordSpeechAttempt: vi.fn(),
  }),
}));

function openStage3() {
  render(<StagesView onNavigateTab={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /^Stage 3/ }));
}

describe('spelling studio by voice', () => {
  beforeEach(() => {
    h.configured.value = true;
    h.recordProgress.mockClear();
  });

  it('spells by voice instead of tiles when scoring is available', () => {
    openStage3();
    expect(screen.getByText('voice-box CAT')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tile C' })).toBeNull();
  });

  it('awards a voice spelling like a tile spelling', async () => {
    openStage3();
    await act(async () => fireEvent.click(screen.getByText('fake spelled')));
    expect(h.recordProgress).toHaveBeenCalledWith(
      expect.objectContaining({ starsDelta: 2, xpDelta: 20, completedLessonId: 'w-cat', masteredWord: 'CAT' })
    );
    expect(screen.getByRole('button', { name: 'Next word' })).toBeInTheDocument();
  });

  it('shows the tiles when the voice box asks for them', async () => {
    openStage3();
    fireEvent.click(screen.getByText('fake need tiles'));
    expect(screen.getByRole('button', { name: 'Tile C' })).toBeInTheDocument();
    expect(screen.queryByText('voice-box CAT')).toBeNull();
  });

  it('hides the answer and the second mic while spelling by voice', () => {
    openStage3();
    const blocks = screen.getAllByRole('button', { name: /^Sound / });
    expect(blocks.map((b) => b.textContent)).toEqual(['🔊', '🔊', '🔊']);
    expect(screen.queryByRole('button', { name: 'Say it' })).toBeNull();
  });

  it('shows the sound letters and the say-it mic again on tiles', () => {
    openStage3();
    fireEvent.click(screen.getByText('fake need tiles'));
    expect(screen.getAllByRole('button', { name: /^Sound / }).map((b) => b.textContent)).toEqual(['c', 'a', 't']);
    expect(screen.getByRole('button', { name: 'Say it' })).toBeInTheDocument();
  });

  it('uses tiles when no scoring server is configured', () => {
    h.configured.value = false;
    openStage3();
    expect(screen.getByRole('button', { name: 'Tile C' })).toBeInTheDocument();
    expect(screen.queryByText(/voice-box/)).toBeNull();
  });
});

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORD_CURRICULUM } from '../data/curriculum';
import { almostSpellLine, spellItLine } from '../data/voiceLines';
import { speak } from '../utils/speech';
import type { AssessResponse } from '../utils/pronunciation';
import { VoiceSpellBox } from './VoiceSpellBox';

const h = vi.hoisted(() => ({
  record: vi.fn(),
  assess: vi.fn(),
  stop: vi.fn(),
  recordSpeechAttempt: vi.fn(() => Promise.resolve()),
}));
vi.mock('../utils/recorder', () => ({ recordUtterance: (opts: unknown) => h.record(opts) }));
vi.mock('../utils/pronunciation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/pronunciation')>()),
  isAssessConfigured: () => true,
  assessPronunciation: (...args: unknown[]) => h.assess(...args),
}));
vi.mock('../utils/speech', () => ({ speak: vi.fn() }));
vi.mock('../utils/soundFx', () => ({ playSuccessChime: vi.fn(), playTryAgainTone: vi.fn() }));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({ familyPrefs: { speechCheck: 'gentle' }, recordSpeechAttempt: h.recordSpeechAttempt }),
}));

const cat = WORD_CURRICULUM.find((w) => w.word === 'CAT')!;
const dog = WORD_CURRICULUM.find((w) => w.word === 'DOG')!;
const wav = new ArrayBuffer(4);
const spelled = (a: number): AssessResponse => ({
  recognized: 'c a t',
  accuracy: 80,
  words: [['c', 90], ['a', a], ['t', 90]].map(([word, accuracy]) => ({
    word: word as string, accuracy: accuracy as number, errorType: 'None', phonemes: [],
  })),
});

function renderBox(word = cat) {
  const onSpelled = vi.fn();
  const onNeedTiles = vi.fn();
  const utils = render(<VoiceSpellBox word={word} onSpelled={onSpelled} onNeedTiles={onNeedTiles} />);
  return { ...utils, onSpelled, onNeedTiles };
}
async function spellIt() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Spell it' }));
  });
}
const slots = () => screen.getAllByTestId('spell-slot');

describe('VoiceSpellBox', () => {
  beforeEach(() => {
    vi.mocked(speak).mockClear();
    h.recordSpeechAttempt.mockClear();
    h.stop.mockClear();
    h.record.mockReset();
    h.assess.mockReset();
    h.record.mockReturnValue({ stop: h.stop, result: Promise.resolve(wav) });
  });

  it('shows one empty slot per letter', () => {
    renderBox();
    expect(slots().map((s) => s.textContent)).toEqual(['', '', '']);
  });

  it('records with spelling pauses and scores in spell mode', async () => {
    h.assess.mockResolvedValue(spelled(90));
    renderBox();
    await spellIt();
    expect(h.record).toHaveBeenCalledWith({ silenceMs: 1500, maxMs: 5600 });
    expect(h.assess).toHaveBeenCalledWith(wav, 'CAT', { mode: 'spell' });
  });

  it('fills the slots and reports a right spelling once', async () => {
    h.assess.mockResolvedValue(spelled(90));
    const { onSpelled } = renderBox();
    await spellIt();
    await waitFor(() => expect(slots().map((s) => s.textContent)).toEqual(['C', 'A', 'T']));
    expect(onSpelled).toHaveBeenCalledTimes(1);
    expect(h.recordSpeechAttempt).toHaveBeenCalledWith({
      target: 'CAT', accuracy: 90, weakGrapheme: null, passed: true, source: 'spell',
    });
  });

  it('lights the wrong letter, spells the word, and offers tiles after two misses', async () => {
    h.assess.mockResolvedValue(spelled(20));
    const { onNeedTiles, onSpelled } = renderBox();
    await spellIt();
    await waitFor(() => expect(slots()[1]).toHaveAttribute('data-weak', 'true'));
    expect(slots()[0]).toHaveAttribute('data-weak', 'false');
    expect(speak).toHaveBeenCalledWith(almostSpellLine('CAT'));
    expect(h.recordSpeechAttempt).toHaveBeenCalledWith({
      target: 'CAT', accuracy: 20, weakGrapheme: 'a', passed: false, source: 'spell',
    });
    expect(onNeedTiles).not.toHaveBeenCalled();
    await spellIt();
    await waitFor(() => expect(onNeedTiles).toHaveBeenCalledTimes(1));
    expect(onSpelled).not.toHaveBeenCalled();
  });

  it('asks again and saves nothing when nothing was heard', async () => {
    h.record.mockReturnValue({ stop: h.stop, result: Promise.resolve(null) });
    renderBox();
    await spellIt();
    expect(speak).toHaveBeenCalledWith(spellItLine('CAT'));
    expect(h.assess).not.toHaveBeenCalled();
    expect(h.recordSpeechAttempt).not.toHaveBeenCalled();
  });

  it('switches to tiles at once when scoring is unavailable or there is no mic', async () => {
    h.assess.mockResolvedValue('unavailable');
    const first = renderBox();
    await spellIt();
    expect(first.onNeedTiles).toHaveBeenCalledTimes(1);
    first.unmount();

    h.record.mockReturnValue({ stop: h.stop, result: Promise.reject(new Error('mic-unavailable')) });
    const second = renderBox();
    await spellIt();
    expect(second.onNeedTiles).toHaveBeenCalledTimes(1);
  });

  it('stops recording and ignores a late result when the word changes', async () => {
    let finish!: (w: ArrayBuffer) => void;
    h.record.mockReturnValue({ stop: h.stop, result: new Promise<ArrayBuffer>((r) => (finish = r)) });
    h.assess.mockResolvedValue(spelled(90));
    const { rerender, onSpelled } = renderBox();
    await spellIt();
    rerender(<VoiceSpellBox word={dog} onSpelled={onSpelled} onNeedTiles={vi.fn()} />);
    expect(h.stop).toHaveBeenCalled();
    await act(async () => finish(wav));
    expect(h.assess).not.toHaveBeenCalled();
    expect(slots().map((s) => s.textContent)).toEqual(['', '', '']);
    expect(onSpelled).not.toHaveBeenCalled();
  });
});

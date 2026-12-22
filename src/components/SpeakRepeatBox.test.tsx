import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WORD_CURRICULUM, ALPHABET_DATA } from '../data/curriculum';
import { greatSayingLine, listenSoundLine, sayItLine } from '../data/voiceLines';
import { speak, startSpeechListener } from '../utils/speech';
import { targetForLetter, targetForWord, type AssessResponse } from '../utils/pronunciation';
import { SpeakRepeatBox } from './SpeakRepeatBox';

const h = vi.hoisted(() => ({
  record: vi.fn(),
  assess: vi.fn(),
  configured: { value: true },
  recordSpeechAttempt: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  micSupported: { value: false },
}));

vi.mock('../utils/recorder', () => ({ recordUtterance: () => h.record() }));
vi.mock('../utils/pronunciation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/pronunciation')>()),
  isAssessConfigured: () => h.configured.value,
  assessPronunciation: (...args: unknown[]) => h.assess(...args),
}));
vi.mock('../utils/speech', () => ({
  speak: vi.fn(),
  startSpeechListener: vi.fn(() => () => undefined),
  isSpeechRecognitionSupported: () => h.micSupported.value,
}));
vi.mock('../utils/soundFx', () => ({ playSuccessChime: vi.fn(), playTryAgainTone: vi.fn() }));
vi.mock('../context/FamilyContext', () => ({
  useFamily: () => ({ familyPrefs: { speechCheck: 'gentle' }, recordSpeechAttempt: h.recordSpeechAttempt }),
}));

const cat = targetForWord(WORD_CURRICULUM.find((w) => w.word === 'CAT')!, 'word');
const scored = (accuracy: number, k: number): AssessResponse => ({
  recognized: 'cat',
  accuracy,
  words: [{ word: 'cat', accuracy, phonemes: [{ ipa: 'k', accuracy: k }, { ipa: 'æ', accuracy: 90 }, { ipa: 't', accuracy: 90 }] }],
});
const wav = new ArrayBuffer(4);

function renderBox(target = cat, onSuccess = vi.fn()) {
  const utils = render(
    <SpeakRepeatBox promptLabel={target.word} targets={[target.word]} speechTarget={target} onSuccess={onSuccess} onListenAgain={vi.fn()} />
  );
  return { ...utils, onSuccess };
}
async function sayIt() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
  });
}

describe('SpeakRepeatBox with the pronunciation check', () => {
  beforeEach(() => {
    vi.mocked(speak).mockClear();
    vi.mocked(startSpeechListener).mockClear();
    h.recordSpeechAttempt.mockClear();
    h.stop.mockClear();
    h.configured.value = true;
    h.micSupported.value = false;
    h.record.mockReturnValue({ stop: h.stop, result: Promise.resolve(wav) });
  });

  it('praises a good attempt and saves it', async () => {
    h.assess.mockResolvedValue(scored(85, 85));
    const { onSuccess } = renderBox();
    await sayIt();
    expect(h.assess).toHaveBeenCalledWith(wav, 'CAT');
    expect(speak).toHaveBeenCalledWith(greatSayingLine('CAT'));
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(h.recordSpeechAttempt).toHaveBeenCalledWith({
      target: 'CAT', accuracy: 85, weakGrapheme: null, passed: true, source: 'word',
    });
  });

  it('points at the weak sound on a near miss', async () => {
    h.assess.mockResolvedValue(scored(50, 20));
    const { onSuccess } = renderBox();
    await sayIt();
    expect(speak).toHaveBeenCalledWith(listenSoundLine('kuh', 'CAT'));
    expect(onSuccess).not.toHaveBeenCalled();
    const tiles = screen.getAllByTestId('sound-tile');
    expect(tiles.map((t) => t.textContent)).toEqual(['C', 'A', 'T']);
    expect(tiles[0]).toHaveAttribute('data-weak', 'true');
    expect(tiles[1]).toHaveAttribute('data-weak', 'false');
    expect(screen.getByRole('button', { name: 'I said it' })).toBeInTheDocument();
    expect(h.recordSpeechAttempt).toHaveBeenCalledWith({
      target: 'CAT', accuracy: 50, weakGrapheme: 'c', passed: false, source: 'word',
    });
  });

  it('lights the first letter of a letter example word', async () => {
    const c = targetForLetter(ALPHABET_DATA.find((l) => l.letter === 'C')!);
    h.assess.mockResolvedValue(scored(80, 20));
    renderBox(c);
    await sayIt();
    expect(speak).toHaveBeenCalledWith(listenSoundLine('kuh', 'Cat'));
    const tiles = screen.getAllByTestId('sound-tile');
    expect(tiles.map((t) => t.getAttribute('data-weak'))).toEqual(['true', 'false', 'false']);
  });

  it('asks again and saves nothing when no speech was heard', async () => {
    h.record.mockReturnValue({ stop: h.stop, result: Promise.resolve(null) });
    renderBox();
    await sayIt();
    expect(speak).toHaveBeenCalledWith(sayItLine('CAT'));
    expect(h.assess).not.toHaveBeenCalled();
    expect(h.recordSpeechAttempt).not.toHaveBeenCalled();
  });

  it('offers the thumbs-up when the microphone is unavailable', async () => {
    h.record.mockReturnValue({ stop: h.stop, result: Promise.reject(new Error('mic-unavailable')) });
    renderBox();
    await sayIt();
    expect(screen.getByRole('button', { name: 'I said it' })).toBeInTheDocument();
  });

  it('offers the thumbs-up when scoring is unavailable, then uses the device recognizer', async () => {
    h.assess.mockResolvedValue('unavailable');
    h.micSupported.value = true;
    renderBox();
    await sayIt();
    expect(screen.getByRole('button', { name: 'I said it' })).toBeInTheDocument();
    expect(h.recordSpeechAttempt).not.toHaveBeenCalled();
    await sayIt();
    expect(startSpeechListener).toHaveBeenCalled();
  });

  it('uses the device recognizer when no server is configured', async () => {
    h.configured.value = false;
    h.micSupported.value = true;
    renderBox();
    await sayIt();
    expect(h.record).not.toHaveBeenCalled();
    expect(startSpeechListener).toHaveBeenCalled();
  });

  it('stops recording when the screen closes mid-recording', async () => {
    h.record.mockReturnValue({ stop: h.stop, result: new Promise(() => undefined) });
    const { unmount } = renderBox();
    await sayIt();
    unmount();
    expect(h.stop).toHaveBeenCalled();
  });
});

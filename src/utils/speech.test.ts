import { afterEach, describe, expect, it, vi } from 'vitest';

const muted = vi.hoisted(() => ({ value: true }));
vi.mock('./audioSettings', () => ({ isMuted: () => muted.value }));

import { speak } from './speech';

describe('speak', () => {
  afterEach(() => {
    // jsdom has no speechSynthesis; remove the stubs so tests stay independent.
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
    vi.unstubAllGlobals();
  });

  it('speak() while muted calls onEnd and never speaks', () => {
    const synthSpeak = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: synthSpeak, cancel: vi.fn(), getVoices: () => [] },
      configurable: true,
    });
    // Without this, jsdom's missing constructor makes speak() bail out early and the test
    // would pass even with no mute check.
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      }
    );
    const onEnd = vi.fn();
    const onStart = vi.fn();

    speak('hi', { onStart, onEnd });

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
    expect(synthSpeak).not.toHaveBeenCalled();
  });

  function stubSynth() {
    const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      }
    );
    return synth;
  }

  it('a queued line does not cut off what is playing', () => {
    muted.value = false;
    const synth = stubSynth();
    speak('Tap an island!', { queue: true });
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    muted.value = true;
  });

  it('a normal line interrupts what is playing', () => {
    muted.value = false;
    const synth = stubSynth();
    speak('Quiz!');
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    muted.value = true;
  });
});

describe('speakLetterLesson', () => {
  it('folds the tap prompt and the letter cue into one utterance', async () => {
    const { speakLetterLesson } = await import('./speech');
    muted.value = false;
    const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    speakLetterLesson({ letter: 'A', spokenHint: 'A says ah', exampleWord: 'Apple' } as never);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak.mock.calls[0][0].text).toBe('Tap the A! A says ah. A is for Apple!');
    muted.value = true;
  });
});

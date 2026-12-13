import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./audioSettings', () => ({ isMuted: () => true }));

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
});

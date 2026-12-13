import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./speech', () => ({ stopSpeaking: vi.fn() }));

async function freshModules() {
  vi.resetModules();
  const settings = await import('./audioSettings');
  const speech = await import('./speech');
  return { ...settings, stopSpeaking: speech.stopSpeaking as ReturnType<typeof vi.fn> };
}

describe('audioSettings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to unmuted', async () => {
    const { isMuted } = await freshModules();
    expect(isMuted()).toBe(false);
  });

  it('persists mute across module reloads', async () => {
    const { setMuted } = await freshModules();
    setMuted(true);
    expect(localStorage.getItem('phonicssprout.muted')).toBe('1');
    const fresh = await freshModules();
    expect(fresh.isMuted()).toBe(true);
  });

  it('setMuted(true) stops current speech', async () => {
    const { setMuted, stopSpeaking } = await freshModules();
    setMuted(true);
    expect(stopSpeaking).toHaveBeenCalled();
  });

  it('notifies subscribers and stops after unsubscribe', async () => {
    const { setMuted, subscribeMuted } = await freshModules();
    const listener = vi.fn();
    const off = subscribeMuted(listener);
    setMuted(true);
    expect(listener).toHaveBeenCalledWith(true);
    off();
    setMuted(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('survives localStorage throwing', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const fresh = await freshModules();
    expect(fresh.isMuted()).toBe(false);
    expect(() => fresh.setMuted(true)).not.toThrow();
    expect(fresh.isMuted()).toBe(true);
  });
});

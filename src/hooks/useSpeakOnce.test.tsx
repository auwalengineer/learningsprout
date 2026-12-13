import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { speak } from '../utils/speech';
import { useSpeakOnce } from './useSpeakOnce';

vi.mock('../utils/speech', () => ({ speak: vi.fn() }));

describe('useSpeakOnce', () => {
  it('speaks once when mounted with a key', () => {
    renderHook(() => useSpeakOnce('a', 'Hi'));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('Hi', expect.any(Object));
  });

  it('does not speak again when re-rendered with the same key', () => {
    const { rerender } = renderHook(({ k }) => useSpeakOnce(k, 'Hi'), {
      initialProps: { k: 'a' },
    });
    rerender({ k: 'a' });
    rerender({ k: 'a' });
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('speaks again when the key changes', () => {
    const { rerender } = renderHook(({ k }) => useSpeakOnce(k, 'Hi'), {
      initialProps: { k: 'a' },
    });
    rerender({ k: 'b' });
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it('does not auto-speak with a null key', () => {
    renderHook(() => useSpeakOnce(null, 'Hi'));
    expect(speak).not.toHaveBeenCalled();
  });

  it('replay speaks now', () => {
    const { result } = renderHook(() => useSpeakOnce(null, 'Hi'));
    act(() => result.current.replay());
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('Hi', expect.any(Object));
  });

  it('automatic lines wait behind what is already playing', () => {
    renderHook(() => useSpeakOnce('a', 'Hi'));
    expect(speak).toHaveBeenCalledWith('Hi', expect.objectContaining({ queue: true }));
  });

  it('replay interrupts instead of queueing', () => {
    const { result } = renderHook(() => useSpeakOnce(null, 'Hi'));
    act(() => result.current.replay());
    expect(vi.mocked(speak).mock.calls[0][1]?.queue).toBeFalsy();
  });

  it('reports isSpeaking between start and end', () => {
    const { result } = renderHook(() => useSpeakOnce('a', 'Hi'));
    const callbacks = vi.mocked(speak).mock.calls[0][1]!;
    act(() => callbacks.onStart?.());
    expect(result.current.isSpeaking).toBe(true);
    act(() => callbacks.onEnd?.());
    expect(result.current.isSpeaking).toBe(false);
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playPop } from '../../utils/soundFx';
import { speak } from '../../utils/speech';
import { ParentGate } from './ParentGate';
import { PictureButton } from './PictureButton';
import { PointerHand } from './PointerHand';
import { StarBurst } from './StarBurst';

vi.mock('../../utils/speech', () => ({ speak: vi.fn() }));
vi.mock('../../utils/soundFx', () => ({ playPop: vi.fn() }));

describe('PictureButton', () => {
  it('runs onClick, pops, and speaks its name', () => {
    const onClick = vi.fn();
    render(<PictureButton picture="❓" ariaLabel="Quiz" spokenName="Quiz!" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(playPop).toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith('Quiz!');
  });

  it('without spokenName does not speak', () => {
    render(<PictureButton picture="❓" ariaLabel="Quiz" onClick={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    expect(speak).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const onClick = vi.fn();
    render(<PictureButton picture="❓" ariaLabel="Quiz" spokenName="Quiz!" onClick={onClick} disabled />);
    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    expect(onClick).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });
});

describe('PointerHand', () => {
  it('shows the hand only when visible', () => {
    const { rerender } = render(<PointerHand visible />);
    expect(screen.getByText('👆')).toBeInTheDocument();
    rerender(<PointerHand visible={false} />);
    expect(screen.queryByText('👆')).toBeNull();
  });
});

describe('StarBurst', () => {
  it('shows stars only after the trigger increments', () => {
    const { rerender } = render(<StarBurst trigger={0} />);
    expect(screen.queryAllByText('⭐')).toHaveLength(0);
    rerender(<StarBurst trigger={1} />);
    expect(screen.queryAllByText('⭐').length).toBeGreaterThan(0);
  });
});

describe('ParentGate', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const gate = () => screen.getByRole('button', { name: 'Grown-ups: press and hold' });

  it('unlocks after holding 3 seconds', () => {
    const onUnlock = vi.fn();
    render(<ParentGate onUnlock={onUnlock} />);
    fireEvent.pointerDown(gate());
    act(() => vi.advanceTimersByTime(2999));
    expect(onUnlock).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it('does not unlock if released early', () => {
    const onUnlock = vi.fn();
    render(<ParentGate onUnlock={onUnlock} />);
    fireEvent.pointerDown(gate());
    act(() => vi.advanceTimersByTime(1500));
    fireEvent.pointerUp(gate());
    act(() => vi.advanceTimersByTime(5000));
    expect(onUnlock).not.toHaveBeenCalled();
  });

  it('does not unlock if the finger slides off', () => {
    const onUnlock = vi.fn();
    render(<ParentGate onUnlock={onUnlock} />);
    fireEvent.pointerDown(gate());
    act(() => vi.advanceTimersByTime(1500));
    fireEvent.pointerLeave(gate());
    act(() => vi.advanceTimersByTime(5000));
    expect(onUnlock).not.toHaveBeenCalled();
  });

  it('short tap says "Ask a grown-up!"', () => {
    render(<ParentGate onUnlock={vi.fn()} />);
    fireEvent.pointerDown(gate());
    act(() => vi.advanceTimersByTime(200));
    fireEvent.pointerUp(gate());
    expect(speak).toHaveBeenCalledWith('Ask a grown-up!');
  });
});

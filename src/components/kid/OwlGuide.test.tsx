import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { speak } from '../../utils/speech';
import { OwlGuide } from './OwlGuide';

vi.mock('../../utils/speech', () => ({ speak: vi.fn() }));

describe('OwlGuide', () => {
  it('tapping Ollie replays the line', () => {
    render(<OwlGuide line="Tap a letter!" speakKey={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tap a letter!' }));
    expect(speak).toHaveBeenCalledWith('Tap a letter!', expect.any(Object));
  });

  it('shows no sentence text', () => {
    render(<OwlGuide line="Tap a letter!" speakKey={null} hint="🔤" />);
    expect(screen.queryByText('Tap a letter!')).toBeNull();
    expect(screen.getByText('🔤')).toBeInTheDocument();
  });

  it('speaks its line automatically for a step key', () => {
    render(<OwlGuide line="Tap an island to play!" speakKey="home" />);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith('Tap an island to play!', expect.any(Object));
  });
});

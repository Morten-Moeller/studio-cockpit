import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton.tsx';

describe('Skeleton', () => {
  it('announces the label and hides the bars', () => {
    render(<Skeleton label="Inhalt wird geladen …" lines={4} testId="skeleton" />);

    const status = screen.getByRole('status');
    expect(status).toBe(screen.getByTestId('skeleton'));
    expect(status.textContent).toBe('Inhalt wird geladen …');
    const bars = screen.getAllByTestId('ui-skeleton-bar');
    expect(bars).toHaveLength(4);
    for (const bar of bars) {
      expect(bar.getAttribute('aria-hidden')).toBe('true');
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  lockAxis,
  swipeOffset,
  swipeResult,
  type SwipeAxis,
  type SwipeResult,
} from './swipeGesture.ts';

describe('swipeGesture', () => {
  it.each<{ dx: number; dy: number; expected: SwipeAxis }>([
    { dx: 0, dy: 0, expected: 'none' },
    { dx: -9, dy: 5, expected: 'none' },
    { dx: -10, dy: 3, expected: 'horizontal' },
    { dx: 12, dy: -4, expected: 'horizontal' },
    { dx: -10, dy: 10, expected: 'vertical' },
    { dx: 3, dy: 15, expected: 'vertical' },
    { dx: -2, dy: -40, expected: 'vertical' },
  ])('locks the direction: dx $dx, dy $dy', ({ dx, dy, expected }) => {
    expect(lockAxis(dx, dy)).toBe(expected);
  });

  it.each<{ dx: number; width: number; expected: number }>([
    { dx: 30, width: 300, expected: 0 },
    { dx: 0, width: 300, expected: 0 },
    { dx: -50, width: 300, expected: -50 },
    { dx: -300, width: 300, expected: -300 },
    { dx: -450, width: 300, expected: -300 },
  ])('moves the content only to the left: dx $dx', ({ dx, width, expected }) => {
    expect(swipeOffset(dx, width)).toBe(expected);
  });

  it.each<{ dx: number; width: number; expected: SwipeResult }>([
    { dx: -119, width: 300, expected: 'cancel' },
    { dx: -120, width: 300, expected: 'commit' },
    { dx: -400, width: 300, expected: 'commit' },
    { dx: 200, width: 300, expected: 'cancel' },
    { dx: -10, width: 0, expected: 'cancel' },
  ])('commits beyond the threshold: dx $dx, width $width', ({ dx, width, expected }) => {
    expect(swipeResult(dx, width)).toBe(expected);
  });
});

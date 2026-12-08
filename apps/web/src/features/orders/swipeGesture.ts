export const AXIS_LOCK_DISTANCE = 10;

export const COMMIT_RATIO = 0.4;

export type SwipeAxis = 'none' | 'horizontal' | 'vertical';

export type SwipeResult = 'commit' | 'cancel';

export function lockAxis(dx: number, dy: number): SwipeAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_DISTANCE) {
    return 'none';
  }
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}

export function swipeOffset(dx: number, width: number): number {
  return Math.min(0, Math.max(dx, -width));
}

export function swipeResult(dx: number, width: number): SwipeResult {
  return width > 0 && -swipeOffset(dx, width) >= width * COMMIT_RATIO ? 'commit' : 'cancel';
}

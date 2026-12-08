import type { Breakpoint } from '@studio-cockpit/schema';
import { useMediaQuery } from '../../ui/useMediaQuery.ts';

export const TABLET_MIN_WIDTH = 600;
export const DESKTOP_MIN_WIDTH = 1280;
export const WIDE_MIN_WIDTH = 1920;

export function useBreakpoint(): Breakpoint {
  const isTablet = useMediaQuery(`(width >= ${TABLET_MIN_WIDTH}px)`);
  const isDesktop = useMediaQuery(`(width >= ${DESKTOP_MIN_WIDTH}px)`);
  const isWide = useMediaQuery(`(width >= ${WIDE_MIN_WIDTH}px)`);
  if (isWide) {
    return 'WIDE';
  }
  if (isDesktop) {
    return 'DESKTOP';
  }
  return isTablet ? 'TABLET' : 'PHONE';
}

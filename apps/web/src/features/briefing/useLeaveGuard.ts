import { useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router';
import type { SaveStatus } from './useDraftAutosave.ts';

interface UseLeaveGuardOptions {
  status: SaveStatus;
  hasLocalErrors: boolean;
  flush: () => Promise<boolean>;
}

export interface LeaveGuard {
  isAsking: boolean;
  stay: () => void;
  leave: () => void;
}

export function useLeaveGuard({ status, hasLocalErrors, flush }: UseLeaveGuardOptions): LeaveGuard {
  const isUnsaved = status !== 'saved' || hasLocalErrors;
  const isOnlyWaiting = (status === 'pending' || status === 'saving') && !hasLocalErrors;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isUnsaved && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') {
      return;
    }
    if (!isUnsaved) {
      blocker.proceed();
      return;
    }
    if (isOnlyWaiting) {
      void flush();
    }
  }, [blocker, flush, isOnlyWaiting, isUnsaved]);

  useEffect(() => {
    if (!isUnsaved) {
      return undefined;
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isUnsaved]);

  const stay = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.reset();
    }
  }, [blocker]);

  const leave = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.proceed();
    }
  }, [blocker]);

  return { isAsking: blocker.state === 'blocked' && isUnsaved && !isOnlyWaiting, stay, leave };
}

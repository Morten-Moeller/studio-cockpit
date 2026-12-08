import { useCallback, useEffect, useMemo, useRef } from 'react';

export interface DebouncedCallback {
  run: () => void;
  flush: () => void;
  cancel: () => void;
  isPending: () => boolean;
}

export function useDebouncedCallback(callback: () => void, delayMs: number): DebouncedCallback {
  const callbackRef = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    callbackRef.current = callback;
  });

  const cancel = useCallback(() => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const flush = useCallback(() => {
    if (timerRef.current === undefined) {
      return;
    }
    cancel();
    callbackRef.current();
  }, [cancel]);

  const run = useCallback(() => {
    cancel();
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      callbackRef.current();
    }, delayMs);
  }, [cancel, delayMs]);

  const isPending = useCallback(() => timerRef.current !== undefined, []);

  useEffect(() => cancel, [cancel]);

  return useMemo(() => ({ run, flush, cancel, isPending }), [run, flush, cancel, isPending]);
}

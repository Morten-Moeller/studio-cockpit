import { useEffect, useState } from 'react';

export const SEARCH_DELAY_MS = 300;

export function useDebouncedValue<Value>(value: Value, delayMs = SEARCH_DELAY_MS): Value {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

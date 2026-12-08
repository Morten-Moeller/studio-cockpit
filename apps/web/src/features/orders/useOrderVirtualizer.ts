import {
  defaultRangeExtractor,
  measureElement,
  useVirtualizer,
  type Virtualizer,
} from '@tanstack/react-virtual';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { OrderListItem } from '@studio-cockpit/schema';

const OVERSCAN = 8;

const INITIAL_RECT = { width: 1024, height: 640 };

interface OrderVirtualizerOptions {
  items: readonly OrderListItem[];
  estimateSize: number;
  resetKey: string;
  focusOrderId: string | undefined;
  onFocused: () => void;
}

function measureVisibleElement(
  element: Element,
  entry: ResizeObserverEntry | undefined,
  instance: Virtualizer<HTMLDivElement, Element>,
): number {
  const size = measureElement(element, entry, instance);
  if (size > 0) {
    return size;
  }
  const cached = instance.measurementsCache[instance.indexFromElement(element)];
  return cached?.size ?? instance.options.estimateSize(instance.indexFromElement(element));
}

export function useOrderVirtualizer({
  items,
  estimateSize,
  resetKey,
  focusOrderId,
  onFocused,
}: OrderVirtualizerOptions) {
  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const focusIndex =
    focusOrderId === undefined ? -1 : items.findIndex((item) => item.id === focusOrderId);

  const rangeExtractor = useCallback(
    (range: Parameters<typeof defaultRangeExtractor>[0]) => {
      const indexes = defaultRangeExtractor(range);
      if (focusIndex < 0 || indexes.includes(focusIndex)) {
        return indexes;
      }
      return [...indexes, focusIndex].sort((left, right) => left - right);
    },
    [focusIndex],
  );

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateSize,
    getItemKey: (index) => items[index]?.id ?? index,
    overscan: OVERSCAN,
    initialRect: INITIAL_RECT,
    rangeExtractor,
    measureElement: measureVisibleElement,
  });

  useEffect(() => {
    if (scrollRef.current !== null) {
      scrollRef.current.scrollTop = 0;
    }
  }, [resetKey]);

  useEffect(() => {
    if (focusOrderId === undefined) {
      return;
    }
    if (focusIndex < 0) {
      onFocused();
      return;
    }
    const link = scrollRef.current?.querySelector<HTMLElement>(
      `[data-order-link="${focusOrderId}"]`,
    );
    if (link !== null && link !== undefined) {
      link.focus();
      onFocused();
    }
  });

  return { scrollRef, virtualizer };
}

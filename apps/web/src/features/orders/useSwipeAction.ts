import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { lockAxis, swipeOffset, swipeResult, type SwipeAxis } from './swipeGesture.ts';

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  width: number;
  axis: SwipeAxis;
  dx: number;
}

interface UseSwipeActionOptions {
  enabled: boolean;
  onCommit: () => void;
}

export interface SwipeHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
}

export interface SwipeAction {
  offset: number;
  isSwiping: boolean;
  handlers: SwipeHandlers | undefined;
  style: CSSProperties;
}

export function useSwipeAction({ enabled, onCommit }: UseSwipeActionOptions): SwipeAction {
  const gesture = useRef<Gesture | undefined>(undefined);
  const suppressClick = useRef(false);
  const [offset, setOffset] = useState(0);
  const [isSwiping, setSwiping] = useState(false);

  const end = (event: PointerEvent<HTMLElement>, canCommit: boolean) => {
    const current = gesture.current;
    if (current?.pointerId !== event.pointerId) {
      return;
    }
    gesture.current = undefined;
    if (current.axis !== 'horizontal') {
      return;
    }
    suppressClick.current = true;
    setSwiping(false);
    setOffset(0);
    if (canCommit && swipeResult(current.dx, current.width) === 'commit') {
      onCommit();
    }
  };

  const handlers: SwipeHandlers = {
    onPointerDown: (event) => {
      suppressClick.current = false;
      if (event.pointerType !== 'touch' || !event.isPrimary) {
        return;
      }
      gesture.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        width: event.currentTarget.getBoundingClientRect().width,
        axis: 'none',
        dx: 0,
      };
    },
    onPointerMove: (event) => {
      const current = gesture.current;
      if (current?.pointerId !== event.pointerId) {
        return;
      }
      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;
      if (current.axis === 'none') {
        current.axis = lockAxis(dx, dy);
        if (current.axis === 'vertical') {
          gesture.current = undefined;
          return;
        }
        if (current.axis === 'horizontal') {
          event.currentTarget.setPointerCapture(event.pointerId);
          setSwiping(true);
        }
      }
      if (current.axis === 'horizontal') {
        current.dx = dx;
        setOffset(swipeOffset(dx, current.width));
      }
    },
    onPointerUp: (event) => end(event, true),
    onPointerCancel: (event) => end(event, false),
    onClickCapture: (event) => {
      if (suppressClick.current) {
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };

  return {
    offset,
    isSwiping,
    handlers: enabled ? handlers : undefined,
    style: { '--orders-swipe-offset': `${offset}px` } as CSSProperties,
  };
}

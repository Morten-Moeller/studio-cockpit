import type {
  Announcements,
  KeyboardCoordinateGetter,
  ScreenReaderInstructions,
  UniqueIdentifier,
} from '@dnd-kit/core';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { WidgetPlacement } from '@studio-cockpit/schema';
import { useWidgetTitle } from './widgetTitles.ts';

const NEXT_KEYS = ['ArrowRight', 'ArrowDown'];
const PREVIOUS_KEYS = ['ArrowLeft', 'ArrowUp'];

function keyStep(code: string): number {
  if (NEXT_KEYS.includes(code)) {
    return 1;
  }
  return PREVIOUS_KEYS.includes(code) ? -1 : 0;
}

export function createKeyboardCoordinates(
  ids: readonly UniqueIdentifier[],
): KeyboardCoordinateGetter {
  return (event, { active, currentCoordinates, context }) => {
    const step = keyStep(event.code);
    if (step === 0) {
      return undefined;
    }
    event.preventDefault();
    const current = ids.indexOf(context.over?.id ?? active);
    const target = ids[current + step];
    const rect = target === undefined ? undefined : context.droppableRects.get(target);
    if (current < 0 || rect === undefined) {
      return currentCoordinates;
    }
    return { x: rect.left, y: rect.top };
  };
}

export function useDragAccessibility(widgets: readonly WidgetPlacement[]): {
  announcements: Announcements;
  screenReaderInstructions: ScreenReaderInstructions;
} {
  const { t } = useTranslation('dashboard');
  const titleOf = useWidgetTitle();
  const total = widgets.length;
  const announcedPosition = useRef(0);

  function title(id: UniqueIdentifier): string {
    const widget = widgets.find((candidate) => candidate.id === id);
    return widget === undefined ? '' : titleOf(widget.type);
  }

  function position(id: UniqueIdentifier): number {
    return widgets.findIndex((widget) => widget.id === id) + 1;
  }

  return {
    announcements: {
      onDragStart: ({ active }) => {
        announcedPosition.current = position(active.id);
        return t('drag.start', {
          title: title(active.id),
          position: announcedPosition.current,
          total,
        });
      },
      onDragOver: ({ active, over }) => {
        const next = over === null ? 0 : position(over.id);
        if (next === announcedPosition.current) {
          return undefined;
        }
        announcedPosition.current = next;
        return over === null
          ? t('drag.outside', { title: title(active.id) })
          : t('drag.over', { title: title(active.id), position: next, total });
      },
      onDragEnd: ({ active, over }) =>
        over === null
          ? t('drag.cancel', { title: title(active.id), position: position(active.id), total })
          : t('drag.end', { title: title(active.id), position: position(over.id), total }),
      onDragCancel: ({ active }) =>
        t('drag.cancel', { title: title(active.id), position: position(active.id), total }),
    },
    screenReaderInstructions: { draggable: t('drag.instructions') },
  };
}

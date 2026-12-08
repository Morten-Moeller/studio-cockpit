import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import type { WidgetPlacement } from '@studio-cockpit/schema';
import { createKeyboardCoordinates, useDragAccessibility } from './announcements.ts';
import styles from './DashboardScreen.module.css';
import type { WidgetDefinitions } from './widgetRegistry.ts';
import { WidgetCard } from './WidgetCard.tsx';

const POINTER_ACTIVATION_DISTANCE = 4;

interface DashboardGridProps {
  widgets: readonly WidgetPlacement[];
  definitions: WidgetDefinitions;
  onMove: (from: number, to: number) => void;
  onRemove: (widget: WidgetPlacement) => void;
}

export function DashboardGrid({ widgets, definitions, onMove, onRemove }: DashboardGridProps) {
  const ids = widgets.map((widget) => widget.id);
  const accessibility = useDragAccessibility(widgets);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: POINTER_ACTIVATION_DISTANCE } }),
    useSensor(KeyboardSensor, { coordinateGetter: createKeyboardCoordinates(ids) }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (over === null || over.id === active.id) {
      return;
    }
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) {
      onMove(from, to);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={accessibility}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={styles.grid} data-testid="dashboard-grid">
          {widgets.map((widget) => (
            <WidgetCard
              key={widget.id}
              widget={widget}
              definition={definitions.get(widget.type)}
              onRemove={onRemove}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

import type { WidgetPlacement } from '@studio-cockpit/schema';

type Area = Pick<WidgetPlacement, 'column' | 'row' | 'width' | 'height'>;

function overlaps(first: Area, second: Area): boolean {
  return (
    first.column < second.column + second.width &&
    second.column < first.column + first.width &&
    first.row < second.row + second.height &&
    second.row < first.row + first.height
  );
}

export function findOverlap(widgets: readonly Area[]): number {
  return widgets.findIndex((widget, index) =>
    widgets.slice(0, index).some((earlier) => overlaps(earlier, widget)),
  );
}

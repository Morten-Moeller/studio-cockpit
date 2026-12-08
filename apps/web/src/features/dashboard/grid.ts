import type { Breakpoint, WidgetPlacement } from '@studio-cockpit/schema';

export const GRID_COLUMNS = 12;

export interface WidgetSize {
  width: number;
  height: number;
}

export const DEFAULT_SIZE: Record<Breakpoint, WidgetSize> = {
  PHONE: { width: 12, height: 3 },
  TABLET: { width: 6, height: 3 },
  DESKTOP: { width: 4, height: 3 },
  WIDE: { width: 3, height: 3 },
};

export function orderWidgets(widgets: readonly WidgetPlacement[]): WidgetPlacement[] {
  return [...widgets].sort(
    (first, second) => first.row - second.row || first.column - second.column,
  );
}

export function packWidgets(widgets: readonly WidgetPlacement[]): WidgetPlacement[] {
  let column = 0;
  let row = 0;
  let rowHeight = 0;
  return widgets.map((widget) => {
    const width = Math.min(widget.width, GRID_COLUMNS);
    if (column + width > GRID_COLUMNS) {
      row += rowHeight;
      column = 0;
      rowHeight = 0;
    }
    const placed = { ...widget, column, row, width };
    column += width;
    rowHeight = Math.max(rowHeight, widget.height);
    return placed;
  });
}

export function moveWidget(
  widgets: readonly WidgetPlacement[],
  from: number,
  to: number,
): WidgetPlacement[] {
  const moved = widgets[from];
  if (moved === undefined || to < 0 || to >= widgets.length) {
    return packWidgets(widgets);
  }
  const rest = widgets.filter((_, index) => index !== from);
  return packWidgets([...rest.slice(0, to), moved, ...rest.slice(to)]);
}

export function appendWidget(
  widgets: readonly WidgetPlacement[],
  widget: Pick<WidgetPlacement, 'id' | 'type'>,
  breakpoint: Breakpoint,
): WidgetPlacement[] {
  return packWidgets([...widgets, { ...widget, column: 0, row: 0, ...DEFAULT_SIZE[breakpoint] }]);
}

export function withoutWidget(widgets: readonly WidgetPlacement[], id: string): WidgetPlacement[] {
  return packWidgets(widgets.filter((widget) => widget.id !== id));
}

import { describe, expect, it } from 'vitest';
import type { WidgetPlacement, WidgetType } from '@studio-cockpit/schema';
import {
  appendWidget,
  GRID_COLUMNS,
  moveWidget,
  orderWidgets,
  packWidgets,
  withoutWidget,
} from './grid.ts';

const TYPES: WidgetType[] = ['UPCOMING_ORDERS', 'THIS_WEEK', 'NOTES', 'NETWORK_SIMULATOR'];

function widgets(width: number, count = 4, height = 3): WidgetPlacement[] {
  return TYPES.slice(0, count).map((type, index) => ({
    id: `id-${index}`,
    type,
    column: 0,
    row: 0,
    width,
    height,
  }));
}

function positions(list: readonly WidgetPlacement[]): [number, number][] {
  return list.map((widget) => [widget.column, widget.row]);
}

function overlaps(first: WidgetPlacement, second: WidgetPlacement): boolean {
  return (
    first.column < second.column + second.width &&
    second.column < first.column + first.width &&
    first.row < second.row + second.height &&
    second.row < first.row + first.height
  );
}

describe('packWidgets', () => {
  it.each([
    {
      name: 'phone width',
      input: widgets(12),
      expected: [
        [0, 0],
        [0, 3],
        [0, 6],
        [0, 9],
      ],
    },
    {
      name: 'tablet width',
      input: widgets(6),
      expected: [
        [0, 0],
        [6, 0],
        [0, 3],
        [6, 3],
      ],
    },
    {
      name: 'desktop width',
      input: widgets(4),
      expected: [
        [0, 0],
        [4, 0],
        [8, 0],
        [0, 3],
      ],
    },
    {
      name: 'wide width',
      input: widgets(3),
      expected: [
        [0, 0],
        [3, 0],
        [6, 0],
        [9, 0],
      ],
    },
    {
      name: 'mixed widths',
      input: widgets(6, 3).map((widget, index) =>
        index === 0 ? { ...widget, width: 8, height: 2 } : widget,
      ),
      expected: [
        [0, 0],
        [0, 2],
        [6, 2],
      ],
    },
    { name: 'no widget', input: [], expected: [] },
  ])('packs widgets in reading order without overlap: $name', ({ input, expected }) => {
    const packed = packWidgets(input);

    expect(positions(packed)).toEqual(expected);
    expect(packed.map((widget) => widget.id)).toEqual(input.map((widget) => widget.id));
    for (const [index, widget] of packed.entries()) {
      expect(widget.column + widget.width).toBeLessThanOrEqual(GRID_COLUMNS);
      for (const earlier of packed.slice(0, index)) {
        expect(overlaps(earlier, widget)).toBe(false);
      }
    }
  });
});

describe('moveWidget', () => {
  it.each([
    { name: 'first to second', from: 0, to: 1, expected: ['id-1', 'id-0', 'id-2', 'id-3'] },
    { name: 'last to first', from: 3, to: 0, expected: ['id-3', 'id-0', 'id-1', 'id-2'] },
    { name: 'same position', from: 2, to: 2, expected: ['id-0', 'id-1', 'id-2', 'id-3'] },
    { name: 'outside the list', from: 1, to: 4, expected: ['id-0', 'id-1', 'id-2', 'id-3'] },
  ])('moves a widget to a new position: $name', ({ from, to, expected }) => {
    const moved = moveWidget(packWidgets(widgets(4)), from, to);

    expect(moved.map((widget) => widget.id)).toEqual(expected);
    expect(positions(moved)).toEqual([
      [0, 0],
      [4, 0],
      [8, 0],
      [0, 3],
    ]);
  });
});

describe('appendWidget and withoutWidget', () => {
  it('appends a widget with the default size of the breakpoint at the end', () => {
    const appended = appendWidget(
      packWidgets(widgets(6, 3)),
      { id: 'new', type: 'NETWORK_SIMULATOR' },
      'TABLET',
    );

    expect(appended.at(-1)).toEqual({
      id: 'new',
      type: 'NETWORK_SIMULATOR',
      column: 6,
      row: 3,
      width: 6,
      height: 3,
    });
  });

  it('removes a widget and closes the gap', () => {
    const remaining = withoutWidget(packWidgets(widgets(4)), 'id-1');

    expect(remaining.map((widget) => widget.id)).toEqual(['id-0', 'id-2', 'id-3']);
    expect(positions(remaining)).toEqual([
      [0, 0],
      [4, 0],
      [8, 0],
    ]);
  });
});

describe('orderWidgets', () => {
  it('sorts widgets by row and column', () => {
    const packed = packWidgets(widgets(6));

    const ordered = orderWidgets([...packed].reverse());

    expect(ordered).toEqual(packed);
  });
});

import { describe, expect, it } from 'vitest';
import { findOverlap } from './grid.ts';

function area(column: number, row: number, width: number, height: number) {
  return { column, row, width, height };
}

describe('findOverlap', () => {
  it.each([
    { name: 'no widget', widgets: [], expected: -1 },
    { name: 'one widget', widgets: [area(0, 0, 4, 3)], expected: -1 },
    { name: 'side by side', widgets: [area(0, 0, 4, 3), area(4, 0, 4, 3)], expected: -1 },
    { name: 'one below the other', widgets: [area(0, 0, 4, 3), area(0, 3, 4, 3)], expected: -1 },
    { name: 'same area', widgets: [area(0, 0, 4, 3), area(0, 0, 4, 3)], expected: 1 },
    { name: 'shared column', widgets: [area(0, 0, 4, 3), area(3, 0, 4, 3)], expected: 1 },
    { name: 'shared row', widgets: [area(0, 0, 4, 3), area(0, 2, 4, 3)], expected: 1 },
    {
      name: 'third widget covers the first',
      widgets: [area(0, 0, 6, 3), area(6, 0, 6, 3), area(5, 2, 1, 1)],
      expected: 2,
    },
    { name: 'inside a larger widget', widgets: [area(0, 0, 12, 6), area(3, 2, 2, 2)], expected: 1 },
  ])('finds the first overlapping widget: $name', ({ widgets, expected }) => {
    expect(findOverlap(widgets)).toBe(expected);
  });
});

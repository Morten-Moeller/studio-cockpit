import { GRID_COLUMNS_MAX } from '@studio-cockpit/schema';
import type { Breakpoint, DashboardLayout, WidgetType } from '@studio-cockpit/schema';

export const INITIAL_WIDGET_HEIGHT = 3;

export const INITIAL_WIDGET_TYPES: readonly WidgetType[] = [
  'UPCOMING_ORDERS',
  'THIS_WEEK',
  'NOTES',
  'NETWORK_SIMULATOR',
];

export const INITIAL_WIDGET_WIDTH: Record<Breakpoint, number> = {
  PHONE: 12,
  TABLET: 6,
  DESKTOP: 4,
  WIDE: 3,
};

const INITIAL_WIDGET_IDS: Record<Breakpoint, readonly string[]> = {
  PHONE: [
    '01938a40-0000-7000-8000-000000000101',
    '01938a40-0000-7000-8000-000000000102',
    '01938a40-0000-7000-8000-000000000103',
    '01938a40-0000-7000-8000-000000000104',
  ],
  TABLET: [
    '01938a40-0000-7000-8000-000000000201',
    '01938a40-0000-7000-8000-000000000202',
    '01938a40-0000-7000-8000-000000000203',
    '01938a40-0000-7000-8000-000000000204',
  ],
  DESKTOP: [
    '01938a40-0000-7000-8000-000000000301',
    '01938a40-0000-7000-8000-000000000302',
    '01938a40-0000-7000-8000-000000000303',
    '01938a40-0000-7000-8000-000000000304',
  ],
  WIDE: [
    '01938a40-0000-7000-8000-000000000401',
    '01938a40-0000-7000-8000-000000000402',
    '01938a40-0000-7000-8000-000000000403',
    '01938a40-0000-7000-8000-000000000404',
  ],
};

export function initialLayout(breakpoint: Breakpoint, now: Date): DashboardLayout {
  const width = INITIAL_WIDGET_WIDTH[breakpoint];
  const perRow = GRID_COLUMNS_MAX / width;
  const ids = INITIAL_WIDGET_IDS[breakpoint];
  const timestamp = now.toISOString();
  return {
    breakpoint,
    widgets: INITIAL_WIDGET_TYPES.map((type, index) => ({
      id: ids[index] ?? '',
      type,
      column: (index % perRow) * width,
      row: Math.floor(index / perRow) * INITIAL_WIDGET_HEIGHT,
      width,
      height: INITIAL_WIDGET_HEIGHT,
    })),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

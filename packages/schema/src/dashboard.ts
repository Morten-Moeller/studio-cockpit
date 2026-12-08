import { z } from 'zod';
import { Id, Timestamp } from './scalars.ts';

export const WIDGETS_PER_LAYOUT_MAX = 24;
export const GRID_COLUMNS_MAX = 12;
export const GRID_ROWS_MAX = 100;
export const WIDGET_SPAN_MAX = 12;

export const Breakpoint = z.enum(['PHONE', 'TABLET', 'DESKTOP', 'WIDE']);

export type Breakpoint = z.infer<typeof Breakpoint>;

export const WidgetType = z.enum(['UPCOMING_ORDERS', 'THIS_WEEK', 'NOTES', 'NETWORK_SIMULATOR']);

export type WidgetType = z.infer<typeof WidgetType>;

export const WidgetPlacement = z
  .strictObject({
    id: Id,
    type: WidgetType,
    column: z
      .number()
      .int()
      .min(0)
      .max(GRID_COLUMNS_MAX - 1),
    row: z
      .number()
      .int()
      .min(0)
      .max(GRID_ROWS_MAX - 1),
    width: z.number().int().min(1).max(WIDGET_SPAN_MAX),
    height: z.number().int().min(1).max(WIDGET_SPAN_MAX),
  })
  .refine((widget) => widget.column + widget.width <= GRID_COLUMNS_MAX, {
    path: ['width'],
    message: 'The widget ends after the last column.',
  })
  .refine((widget) => widget.row + widget.height <= GRID_ROWS_MAX, {
    path: ['height'],
    message: 'The widget ends after the last row.',
  });

export type WidgetPlacement = z.infer<typeof WidgetPlacement>;

export const Widgets = z
  .array(WidgetPlacement)
  .max(WIDGETS_PER_LAYOUT_MAX)
  .refine((widgets) => new Set(widgets.map((widget) => widget.id)).size === widgets.length, {
    message: 'Every widget id is unique in a layout.',
  });

export const DashboardLayoutInput = z.strictObject({
  widgets: Widgets,
});

export type DashboardLayoutInput = z.infer<typeof DashboardLayoutInput>;

export const DashboardLayout = z.object({
  breakpoint: Breakpoint,
  widgets: Widgets,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type DashboardLayout = z.infer<typeof DashboardLayout>;

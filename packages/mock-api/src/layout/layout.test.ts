import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  Breakpoint,
  DashboardLayout,
  Problem,
  type WidgetPlacement,
  type WidgetType,
} from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { createServer } from '../node.ts';
import { resetDemo } from '../seed/demo-state.ts';
import { findOverlap } from './grid.ts';

const server = createServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

const ORDER: WidgetType[] = ['UPCOMING_ORDERS', 'THIS_WEEK', 'NOTES', 'NETWORK_SIMULATOR'];

const EXPECTED: Record<Breakpoint, { width: number; positions: [number, number][] }> = {
  PHONE: {
    width: 12,
    positions: [
      [0, 0],
      [0, 3],
      [0, 6],
      [0, 9],
    ],
  },
  TABLET: {
    width: 6,
    positions: [
      [0, 0],
      [6, 0],
      [0, 3],
      [6, 3],
    ],
  },
  DESKTOP: {
    width: 4,
    positions: [
      [0, 0],
      [4, 0],
      [8, 0],
      [0, 3],
    ],
  },
  WIDE: {
    width: 3,
    positions: [
      [0, 0],
      [3, 0],
      [6, 0],
      [9, 0],
    ],
  },
};

function layoutUrl(breakpoint: string): string {
  return `/api/dashboard-layouts/${breakpoint}`;
}

async function readLayout(breakpoint: Breakpoint): Promise<DashboardLayout> {
  const response = await fetch(layoutUrl(breakpoint));
  expect(response.status).toBe(200);
  return DashboardLayout.parse(await response.json());
}

function putLayout(breakpoint: string, body: unknown): Promise<Response> {
  return fetch(layoutUrl(breakpoint), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function buildWidget(overrides: Partial<WidgetPlacement> = {}): WidgetPlacement {
  return { id: v7(), type: 'NOTES', column: 0, row: 0, width: 6, height: 3, ...overrides };
}

function storedLayouts() {
  return withDatabase((database) => database.getAll('dashboardLayouts'));
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('GET /api/dashboard-layouts/{breakpoint}', () => {
  it.each(Breakpoint.options)(
    'answers the initial layout for every breakpoint: %s',
    async (breakpoint) => {
      const layout = await readLayout(breakpoint);

      const expected = EXPECTED[breakpoint];
      expect(layout.breakpoint).toBe(breakpoint);
      expect(layout.widgets.map((widget) => widget.type)).toEqual(ORDER);
      expect(layout.widgets.map((widget) => [widget.column, widget.row])).toEqual(
        expected.positions,
      );
      for (const widget of layout.widgets) {
        expect(widget.width).toBe(expected.width);
        expect(widget.height).toBe(3);
      }
      expect(findOverlap(layout.widgets)).toBe(-1);
      expect(layout.createdAt).toBe(layout.updatedAt);
    },
  );

  it('returns the same widget ids on every call', async () => {
    const first = await readLayout('DESKTOP');
    await wait(5);

    const second = await readLayout('DESKTOP');

    expect(second.widgets.map((widget) => widget.id)).toEqual(
      first.widgets.map((widget) => widget.id),
    );
  });

  it('writes nothing when it answers the initial layout', async () => {
    for (const breakpoint of Breakpoint.options) {
      await readLayout(breakpoint);
    }

    expect(await storedLayouts()).toEqual([]);
  });

  it('answers not found for an unknown breakpoint', async () => {
    const response = await fetch(layoutUrl('WATCH'));

    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toBe('application/problem+json');
    expect(Problem.parse(await response.json()).errorCode).toBe('NOT_FOUND');
  });
});

describe('PUT /api/dashboard-layouts/{breakpoint}', () => {
  it('stores a valid layout per breakpoint', async () => {
    const widgets = [
      buildWidget({ type: 'NOTES', column: 0 }),
      buildWidget({ type: 'THIS_WEEK', column: 6 }),
    ];

    const response = await putLayout('TABLET', { widgets });

    expect(response.status).toBe(204);
    const layout = await readLayout('TABLET');
    expect(layout.breakpoint).toBe('TABLET');
    expect(layout.widgets).toEqual(widgets);
  });

  it('keeps the creation time on a second write', async () => {
    await putLayout('PHONE', { widgets: [buildWidget({ width: 12 })] });
    const first = await readLayout('PHONE');
    await wait(5);

    const response = await putLayout('PHONE', { widgets: [] });

    expect(response.status).toBe(204);
    const second = await readLayout('PHONE');
    expect(second.widgets).toEqual([]);
    expect(second.createdAt).toBe(first.createdAt);
    expect(Date.parse(second.updatedAt)).toBeGreaterThan(Date.parse(first.updatedAt));
  });

  it('keeps the initial layout of the other breakpoints', async () => {
    const initial = await Promise.all(
      Breakpoint.options.map(async (breakpoint) => (await readLayout(breakpoint)).widgets),
    );

    await putLayout('DESKTOP', { widgets: [buildWidget()] });

    for (const [index, breakpoint] of Breakpoint.options.entries()) {
      if (breakpoint !== 'DESKTOP') {
        expect((await readLayout(breakpoint)).widgets).toEqual(initial[index]);
      }
    }
  });

  it('answers the initial layout after a reset', async () => {
    const initial = await readLayout('WIDE');
    await putLayout('WIDE', { widgets: [] });

    await withDatabase((database) => resetDemo(database, { now: new Date() }));

    expect(await storedLayouts()).toEqual([]);
    expect((await readLayout('WIDE')).widgets).toEqual(initial.widgets);
  });

  const tooMany = Array.from({ length: 25 }, (_, index) =>
    buildWidget({ column: 0, row: index * 3, width: 12 }),
  );
  const sharedId = v7();

  it.each([
    { name: 'missing body', breakpoint: 'PHONE', body: undefined, param: ['$', 'REQUIRED'] },
    { name: 'empty object', breakpoint: 'PHONE', body: {}, param: ['widgets', 'REQUIRED'] },
    {
      name: 'unknown field',
      breakpoint: 'PHONE',
      body: { widgets: [], color: 'red' },
      param: ['color', 'INVALID_VALUE'],
    },
    {
      name: 'too many widgets',
      breakpoint: 'PHONE',
      body: { widgets: tooMany },
      param: ['widgets', 'TOO_LONG'],
    },
    {
      name: 'widget after the last column',
      breakpoint: 'PHONE',
      body: { widgets: [buildWidget({ column: 8, width: 6 })] },
      param: ['widgets.0.width', 'INVALID_VALUE'],
    },
    {
      name: 'duplicate id',
      breakpoint: 'PHONE',
      body: {
        widgets: [buildWidget({ id: sharedId }), buildWidget({ id: sharedId, column: 6 })],
      },
      param: ['widgets', 'INVALID_VALUE'],
    },
    {
      name: 'overlapping widgets',
      breakpoint: 'PHONE',
      body: { widgets: [buildWidget(), buildWidget({ column: 3, row: 2 })] },
      param: ['widgets.1', 'INVALID_VALUE'],
    },
    {
      name: 'unknown breakpoint',
      breakpoint: 'WATCH',
      body: { widgets: [] },
      param: ['breakpoint', 'INVALID_VALUE'],
    },
  ])(
    'rejects invalid layouts with validation problems: $name',
    async ({ breakpoint, body, param }) => {
      const response = await fetch(layoutUrl(breakpoint), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });

      expect(response.status).toBe(400);
      expect(response.headers.get('Content-Type')).toBe('application/problem+json');
      const problem = Problem.parse(await response.json());
      expect(problem.errorCode).toBe('VALIDATION_FAILED');
      expect(problem.invalidParams).toContainEqual({ name: param[0], code: param[1] });
      expect(await storedLayouts()).toEqual([]);
    },
  );

  it('leaves the store unchanged after a rejected write', async () => {
    const widgets = [buildWidget({ width: 12 })];
    await putLayout('PHONE', { widgets });
    const before = await storedLayouts();

    const response = await putLayout('PHONE', {
      widgets: [buildWidget(), buildWidget({ column: 0, row: 1 })],
    });

    expect(response.status).toBe(400);
    expect(await storedLayouts()).toEqual(before);
  });
});

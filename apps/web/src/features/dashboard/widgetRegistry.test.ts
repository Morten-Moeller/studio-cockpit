import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lazy } from 'react';
import { describe, expect, it } from 'vitest';
import type { WidgetType } from '@studio-cockpit/schema';
import { collectWidgetDefinitions, widgetDefinitions } from './widgetRegistry.ts';

const DIRECTORY = import.meta.dirname;

const sources = Object.fromEntries(
  readdirSync(DIRECTORY)
    .filter((name) => /\.(?:ts|tsx|css)$/.test(name))
    .map((name) => [name, readFileSync(join(DIRECTORY, name), 'utf8')]),
);

const widgetModules = import.meta.glob<{ widget: { type: WidgetType; component: unknown } }>(
  '/src/features/widgets/*/widget.tsx',
  { eager: true },
);

function lazyComponent() {
  return lazy(() => Promise.resolve({ default: () => null }));
}

describe('collectWidgetDefinitions', () => {
  it('collects the widget of every widget directory', () => {
    for (const module of Object.values(widgetModules)) {
      expect(widgetDefinitions.get(module.widget.type)?.component).toBe(module.widget.component);
    }
    expect(widgetDefinitions.size).toBe(Object.keys(widgetModules).length);

    const notes = { type: 'NOTES', component: lazyComponent() };
    const week = { type: 'THIS_WEEK', component: lazyComponent() };
    const definitions = collectWidgetDefinitions({
      '../widgets/notes/widget.tsx': { widget: notes },
      '../widgets/this-week/widget.tsx': { widget: week },
    });

    expect(definitions.get('NOTES')).toEqual(notes);
    expect(definitions.get('THIS_WEEK')).toEqual(week);
    expect(definitions.size).toBe(2);
  });

  it('rejects an unknown widget type', () => {
    expect(() =>
      collectWidgetDefinitions({
        '../widgets/weather/widget.tsx': {
          widget: { type: 'WEATHER', component: lazyComponent() },
        },
      }),
    ).toThrow('../widgets/weather/widget.tsx');
  });

  it('rejects a component that is not lazy', () => {
    expect(() =>
      collectWidgetDefinitions({
        '../widgets/notes/widget.tsx': { widget: { type: 'NOTES', component: () => null } },
      }),
    ).toThrow('../widgets/notes/widget.tsx');
  });

  it('rejects a module without a widget', () => {
    expect(() => collectWidgetDefinitions({ '../widgets/notes/widget.tsx': {} })).toThrow(
      '../widgets/notes/widget.tsx',
    );
  });

  it('rejects a second widget of the same type', () => {
    expect(() =>
      collectWidgetDefinitions({
        '../widgets/notes/widget.tsx': { widget: { type: 'NOTES', component: lazyComponent() } },
        '../widgets/more-notes/widget.tsx': {
          widget: { type: 'NOTES', component: lazyComponent() },
        },
      }),
    ).toThrow('../widgets/more-notes/widget.tsx');
  });

  it('names no widget directory in the dashboard sources', () => {
    const files = Object.entries(sources).filter(([path]) => !/\.test\.tsx?$/.test(path));

    expect(files.length).toBeGreaterThan(0);
    for (const [path, source] of files) {
      expect(source, path).not.toMatch(/widgets\/(?!\*)[^/'"`\s]+\//);
    }
  });
});

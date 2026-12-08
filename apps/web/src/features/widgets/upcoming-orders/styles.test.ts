import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIRECTORY = import.meta.dirname;

const stylesheets = Object.fromEntries(
  readdirSync(DIRECTORY)
    .filter((name) => name.endsWith('.css'))
    .map((name) => [name, readFileSync(join(DIRECTORY, name), 'utf8')]),
);

const COLOR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\(/i;

describe('upcoming orders styles', () => {
  it('uses container queries and no media queries', () => {
    expect(Object.keys(stylesheets).length).toBeGreaterThan(0);
    for (const [path, source] of Object.entries(stylesheets)) {
      expect(source, path).toMatch(/@container\s*\(\s*width\s*>=\s*30rem\s*\)\s*{/);
      expect(source, path).not.toMatch(/@media/);
      expect(source, path).not.toMatch(COLOR_VALUE);
    }
  });

  it('sizes every link to the target size', () => {
    const source = stylesheets['UpcomingOrdersWidget.module.css'] ?? '';
    for (const selector of ['.entry', '.all']) {
      const rule = new RegExp(`\\${selector}\\s*{([^}]*)}`).exec(source)?.[1] ?? '';
      expect(rule, selector).toMatch(/min-height:\s*var\(--size-target\)/);
    }
  });
});

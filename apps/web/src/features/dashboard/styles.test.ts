import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIRECTORY = import.meta.dirname;

const stylesheets = Object.fromEntries(
  readdirSync(DIRECTORY)
    .filter((name) => name.endsWith('.css'))
    .map((name) => [name, readFileSync(join(DIRECTORY, name), 'utf8')]),
);

const cardStyles = stylesheets['WidgetCard.module.css'] ?? '';

const COLOR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\(/i;

describe('dashboard styles', () => {
  it('uses container queries and no media queries', () => {
    expect(Object.keys(stylesheets).length).toBeGreaterThanOrEqual(2);
    expect(cardStyles).toMatch(/\.card\s*{[^}]*container-type:\s*inline-size/);
    expect(cardStyles).toMatch(/@container\s*\([^)]*\)\s*{\s*\.header\s*{/);
    for (const [path, source] of Object.entries(stylesheets)) {
      expect(source, path).not.toMatch(/@media/);
      expect(source, path).not.toMatch(COLOR_VALUE);
    }
  });

  it('turns off touch scrolling only at the handle', () => {
    const rules = [...cardStyles.matchAll(/([^{}]+){([^}]*)}/g)];
    const withTouchAction = rules
      .filter(([, , body]) => body?.includes('touch-action: none'))
      .map(([, selector]) => selector?.trim());

    expect(withTouchAction).toEqual(['.handle']);
  });
});

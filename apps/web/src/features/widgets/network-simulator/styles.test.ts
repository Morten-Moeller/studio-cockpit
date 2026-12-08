import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const widgetStyles = readFileSync(
  join(import.meta.dirname, 'NetworkSimulatorWidget.module.css'),
  'utf8',
);

const COLOR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\(/i;

describe('network simulator styles', () => {
  it('uses container queries and no media queries', () => {
    expect(widgetStyles).toMatch(/@container\s*\([^)]*\)\s*{/);
    expect(widgetStyles).not.toMatch(/@media/);
    expect(widgetStyles).not.toMatch(COLOR_VALUE);
  });

  it('sizes every control to the target size', () => {
    for (const selector of ['.select', '.switch']) {
      const rule = new RegExp(`\\${selector}\\s*{([^}]*)}`).exec(widgetStyles)?.[1] ?? '';
      expect(rule, selector).toMatch(/(?:min-)?height:\s*var\(--size-target\)/);
    }
  });
});

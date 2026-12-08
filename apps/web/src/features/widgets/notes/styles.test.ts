import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const widgetStyles = readFileSync(join(import.meta.dirname, 'NotesWidget.module.css'), 'utf8');

const COLOR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\(/i;

const TEXT_RULE = /\n\.text\s*{([^}]*)}/.exec(widgetStyles)?.[1] ?? '';

const TEXTAREA_RULE = /\n\.textarea\s*{([^}]*)}/.exec(widgetStyles)?.[1] ?? '';

describe('notes styles', () => {
  it('uses container queries and no media queries or colour values', () => {
    expect(widgetStyles).toMatch(/@container\s*\(width >= 28rem\)\s*{/);
    expect(widgetStyles).not.toMatch(/@media/);
    expect(widgetStyles).not.toMatch(COLOR_VALUE);
  });

  it('keeps line breaks and wraps long words', () => {
    expect(TEXT_RULE).toMatch(/white-space:\s*pre-wrap/);
    expect(TEXT_RULE).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('sizes the text field to the target size', () => {
    expect(TEXTAREA_RULE).toMatch(/min-height:\s*calc\(var\(--size-target\)/);
    expect(TEXTAREA_RULE).toMatch(/min-width:\s*var\(--size-target\)/);
  });
});

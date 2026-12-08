import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = resolve(import.meta.dirname, '..');
const TOKENS_FILE = 'styles/tokens.css';
const tokensSource = readFileSync(join(SOURCE_ROOT, TOKENS_FILE), 'utf8');

const COLOR_TOKEN = /--(color-[a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\);/g;
const COLOR_VALUE = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

const TEXT_TOKENS = ['color-text', 'color-text-muted', 'color-accent', 'color-danger'];
const BACKGROUND_TOKENS = ['color-background', 'color-surface', 'color-accent-soft'];
const NON_TEXT_TOKENS = ['color-border-strong', 'color-focus'];
const SCHEMES = [
  { name: 'light', index: 0 },
  { name: 'dark', index: 1 },
] as const;

function listCssFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listCssFiles(path);
    }
    return entry.name.endsWith('.css') ? [relative(SOURCE_ROOT, path)] : [];
  });
}

function readColorTokens(): Map<string, readonly [string, string]> {
  const tokens = new Map<string, readonly [string, string]>();
  for (const match of tokensSource.matchAll(COLOR_TOKEN)) {
    const [, name, light, dark] = match;
    if (name !== undefined && light !== undefined && dark !== undefined) {
      tokens.set(name, [light, dark]);
    }
  }
  return tokens;
}

function channel(value: number): number {
  const ratio = value / 255;
  return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    channel(Number.parseInt(hex.slice(start, start + 2), 16)),
  );
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

function pairs(foregrounds: readonly string[], backgrounds: readonly string[]) {
  return foregrounds.flatMap((foreground) =>
    backgrounds.map((background) => ({ foreground, background })),
  );
}

describe('design tokens', () => {
  const tokens = readColorTokens();

  function value(token: string, index: 0 | 1): string {
    const values = tokens.get(token);
    if (values === undefined) {
      throw new Error(`The token --${token} is missing in tokens.css.`);
    }
    return values[index];
  }

  it.each(
    SCHEMES.flatMap((scheme) => [
      ...pairs(TEXT_TOKENS, BACKGROUND_TOKENS).map((pair) => ({ ...pair, scheme, minimum: 4.5 })),
      ...pairs(['color-on-accent'], ['color-accent']).map((pair) => ({
        ...pair,
        scheme,
        minimum: 4.5,
      })),
      ...pairs(NON_TEXT_TOKENS, BACKGROUND_TOKENS).map((pair) => ({ ...pair, scheme, minimum: 3 })),
    ]),
  )(
    'meets the contrast of WCAG 2.2 AA in both colour schemes: $foreground on $background ($scheme.name)',
    ({ foreground, background, scheme, minimum }) => {
      const ratio = contrast(value(foreground, scheme.index), value(background, scheme.index));

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  it('keeps colour values in tokens.css', () => {
    const files = listCssFiles(SOURCE_ROOT);

    expect(files).toContain('styles/global.css');
    expect(files).toContain(TOKENS_FILE);
    for (const file of files) {
      if (file === TOKENS_FILE) {
        continue;
      }
      const source = readFileSync(join(SOURCE_ROOT, file), 'utf8');
      expect({ file, hasColorValue: COLOR_VALUE.test(source) }).toEqual({
        file,
        hasColorValue: false,
      });
    }
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = resolve(import.meta.dirname, '..');
const TEST_FILE = /\.test\.tsx?$/;
const ALLOWED_PROPERTIES = new Set([
  'color',
  'background-color',
  'border-color',
  'text-decoration',
]);
const POINTER_ENTER_HANDLER = /\bon(?:MouseEnter|MouseOver|PointerEnter|PointerOver)\b/;
const RULE = /([^{}]+)\{([^{}]*)\}/g;

function listFiles(directory: string, pattern: RegExp): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listFiles(path, pattern);
    }
    return pattern.test(entry.name) && !TEST_FILE.test(entry.name) ? [path] : [];
  });
}

function hoverFindings(css: string): string[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...source.matchAll(RULE)].flatMap(([, selector = '', body = '']) => {
    if (!selector.includes(':hover')) {
      return [];
    }
    return body
      .split(';')
      .map((declaration) => declaration.split(':')[0]?.trim() ?? '')
      .filter((property) => property !== '' && !ALLOWED_PROPERTIES.has(property))
      .map((property) => `${selector.trim()} sets ${property}`);
  });
}

describe('hover', () => {
  it('finds a hover rule that does more than colour and decoration', () => {
    expect(
      hoverFindings(
        '.a:hover { color: red; }\n@media (width >= 600px) { .b:hover .c { display: block; background-color: blue; } }',
      ),
    ).toEqual(['.b:hover .c sets display']);
  });

  it('uses hover only for colour and decoration', () => {
    const findings = listFiles(SOURCE_ROOT, /\.css$/).flatMap((file) =>
      hoverFindings(readFileSync(file, 'utf8')).map(
        (finding) => `${relative(SOURCE_ROOT, file)}: ${finding}`,
      ),
    );

    expect(findings).toEqual([]);
  });

  it('uses no pointer enter handlers', () => {
    const files = listFiles(SOURCE_ROOT, /\.tsx?$/).filter((file) =>
      POINTER_ENTER_HANDLER.test(readFileSync(file, 'utf8')),
    );

    expect(files.map((file) => relative(SOURCE_ROOT, file))).toEqual([]);
  });

  it('offers no submenus in the menu', () => {
    const menu = readFileSync(join(SOURCE_ROOT, 'ui', 'Menu.tsx'), 'utf8');

    expect(menu).not.toMatch(/MenuSub|openOnHover/);
  });
});

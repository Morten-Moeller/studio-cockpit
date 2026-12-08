import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = resolve(import.meta.dirname, '..');
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;
const UI_SDK_IMPORT = /(?:from\s+|import\s*\(\s*|import\s+)['"]@ui-sdk\//;

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(path);
    }
    return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)
      ? [relative(SOURCE_ROOT, path)]
      : [];
  });
}

function importsUiSdk(file: string): boolean {
  return UI_SDK_IMPORT.test(readFileSync(join(SOURCE_ROOT, file), 'utf8'));
}

describe('ui module', () => {
  it('imports the UI SDK only in the ui module', () => {
    const files = listSourceFiles(SOURCE_ROOT);
    const importing = files.filter(importsUiSdk);

    expect(importing).toContain(join('ui', 'Button.tsx'));
    expect(importing.filter((file) => !file.startsWith(`ui${sep}`))).toEqual([]);
  });
});

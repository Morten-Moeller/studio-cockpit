import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUDGETS,
  checkBundleBudget,
  type Manifest,
  measureBundle,
  MOCK_API_ENTRY,
} from './check-bundle-budget.ts';

const SCREEN = 'src/features/orders/OrdersScreen.tsx';
const WIDGET = 'src/features/widgets/notes/NotesWidget.tsx';

function noise(length: number, seed: number): Buffer {
  const bytes = Buffer.alloc(length);
  let state = seed;
  for (let index = 0; index < length; index += 1) {
    state = (state * 1103515245 + 12345) % 2147483648;
    bytes[index] = state >>> 16;
  }
  return bytes;
}

function buildManifest(): Manifest {
  return {
    'index.html': {
      file: 'assets/index.js',
      src: 'index.html',
      isEntry: true,
      imports: ['_react.js'],
    },
    '_react.js': { file: 'assets/react.js', imports: ['_runtime.js'] },
    '_runtime.js': { file: 'assets/runtime.js' },
    '_index.css': { file: 'assets/index.css' },
    [MOCK_API_ENTRY]: {
      file: 'assets/browser.js',
      src: MOCK_API_ENTRY,
      isDynamicEntry: true,
      imports: ['_runtime.js', '_schema.js'],
    },
    '_schema.js': { file: 'assets/schema.js' },
    [SCREEN]: {
      file: 'assets/OrdersScreen.js',
      src: SCREEN,
      isDynamicEntry: true,
      imports: ['_react.js', '_schema.js'],
    },
    [WIDGET]: { file: 'assets/NotesWidget.js', src: WIDGET, isDynamicEntry: true },
  };
}

const contents: Record<string, Buffer> = {
  'assets/index.js': noise(4000, 1),
  'assets/react.js': noise(3000, 2),
  'assets/runtime.js': noise(1000, 3),
  'assets/index.css': noise(9000, 4),
  'assets/browser.js': noise(2000, 5),
  'assets/schema.js': noise(1500, 6),
  'assets/OrdersScreen.js': noise(500, 7),
  'assets/NotesWidget.js': noise(700, 8),
};

function readFile(file: string): Buffer {
  const content = contents[file];
  if (content === undefined) {
    throw new Error(`unexpected read of ${file}`);
  }
  return content;
}

function gzipOf(...files: string[]): number {
  return files.reduce((sum, file) => sum + gzipSync(readFile(file), { level: 9 }).length, 0);
}

const initialGzip = gzipOf('assets/index.js', 'assets/react.js', 'assets/runtime.js');
const mockApiGzip = gzipOf('assets/browser.js', 'assets/schema.js');

describe('measureBundle', () => {
  it('measures the initial javascript and the mock api chunk', () => {
    const report = measureBundle(buildManifest(), readFile);

    expect(report.violations).toEqual([]);
    expect(report.groups.map((group) => [group.name, group.files, group.budget])).toEqual([
      [
        'initial javascript',
        ['assets/index.js', 'assets/react.js', 'assets/runtime.js'],
        BUDGETS.initial,
      ],
      ['mock api chunk', ['assets/browser.js', 'assets/schema.js'], BUDGETS.mockApi],
    ]);
    expect(report.groups[0]?.size.raw).toBe(8000);
    expect(report.groups[0]?.size.gzip).toBe(initialGzip);
    expect(report.groups[0]?.size.brotli).toBeGreaterThan(0);
    expect(report.groups[1]?.size.raw).toBe(3500);
    expect(report.groups[1]?.size.gzip).toBe(mockApiGzip);
  });

  it.each([
    {
      group: 'initial javascript',
      budgets: { initial: initialGzip - 1, mockApi: mockApiGzip },
      value: initialGzip,
    },
    {
      group: 'mock api chunk',
      budgets: { initial: initialGzip, mockApi: mockApiGzip - 1 },
      value: mockApiGzip,
    },
  ])('reports the $group above its budget', ({ group, budgets, value }) => {
    const report = measureBundle(buildManifest(), readFile, budgets);

    expect(report.violations).toHaveLength(1);
    expect(report.violations[0]).toContain(group);
    expect(report.violations[0]).toContain(`(${value} B)`);
    expect(report.violations[0]).toContain('above the budget');
  });

  it('passes at the budget exactly', () => {
    const report = measureBundle(buildManifest(), readFile, {
      initial: initialGzip,
      mockApi: mockApiGzip,
    });

    expect(report.violations).toEqual([]);
  });

  it('applies the budgets of 230 KiB and 210 KiB', () => {
    expect(BUDGETS).toEqual({ initial: 235520, mockApi: 215040 });
  });

  it('fails when the mock api is missing in the manifest', () => {
    const manifest = Object.fromEntries(
      Object.entries(buildManifest()).filter(([key]) => key !== MOCK_API_ENTRY),
    );

    const report = measureBundle(manifest, readFile);

    expect(report.groups.map((group) => group.name)).toEqual(['initial javascript']);
    expect(report.violations).toEqual([
      expect.stringContaining('packages/mock-api/src/browser.ts is missing'),
    ]);
    expect(report.violations[0]).toContain('make typecheck');
  });

  it('fails when the mock api is part of the initial javascript', () => {
    const manifest = buildManifest();
    manifest['index.html']?.imports?.push(MOCK_API_ENTRY);

    const report = measureBundle(manifest, readFile);

    expect(report.violations).toContainEqual(
      expect.stringContaining('the mock api chunk assets/browser.js is part of the initial'),
    );
    expect(report.violations.join('\n')).toContain('make typecheck');
  });

  it('lists every dynamic entry outside the initial javascript', () => {
    const report = measureBundle(buildManifest(), readFile);

    expect(report.dynamicEntries).toEqual([
      { entry: 'packages/mock-api/src/browser.ts', gzip: mockApiGzip, initial: false },
      {
        entry: SCREEN,
        gzip: gzipOf('assets/OrdersScreen.js', 'assets/schema.js'),
        initial: false,
      },
      { entry: WIDGET, gzip: gzipOf('assets/NotesWidget.js'), initial: false },
    ]);
  });

  it('fails when a dynamic entry is part of the initial javascript', () => {
    const manifest = buildManifest();
    manifest['index.html']?.imports?.push(SCREEN);

    const report = measureBundle(manifest, readFile);

    expect(report.dynamicEntries).toContainEqual({ entry: SCREEN, gzip: 0, initial: true });
    expect(report.violations).toEqual([
      `the dynamic entry ${SCREEN} is part of the initial javascript; remove its static import`,
    ]);
  });
});

describe('checkBundleBudget', () => {
  let dist = '';

  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), 'check-bundle-budget-'));
  });

  afterEach(() => {
    rmSync(dist, { recursive: true, force: true });
  });

  it('fails without a manifest', () => {
    const result = checkBundleBudget(dist);

    expect(result.output).toBe('');
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain('.vite/manifest.json is missing');
    expect(result.errors[0]).toContain('make typecheck');
  });

  it('prints the groups and the dynamic entries of a build', () => {
    const write = (path: string, content: string | Buffer) => {
      mkdirSync(dirname(join(dist, path)), { recursive: true });
      writeFileSync(join(dist, path), content);
    };
    write('.vite/manifest.json', JSON.stringify(buildManifest()));
    for (const [file, content] of Object.entries(contents)) {
      write(file, content);
    }

    const result = checkBundleBudget(dist);

    expect(result.errors).toEqual([]);
    expect(result.output).toContain('| initial javascript | 7.8 |');
    expect(result.output).toContain('| mock api chunk | 3.4 |');
    expect(result.output).toContain(`| ${SCREEN} |`);
    expect(result.output).toContain('| 230.0 |');
    expect(result.output).toContain('| 210.0 |');
  });
});

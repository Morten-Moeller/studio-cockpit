import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

export interface ManifestChunk {
  file: string;
  src?: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  imports?: string[];
}

export type Manifest = Record<string, ManifestChunk>;

export interface Size {
  raw: number;
  gzip: number;
  brotli: number;
}

export interface GroupResult {
  name: string;
  files: string[];
  size: Size;
  budget: number;
}

export interface DynamicEntryResult {
  entry: string;
  gzip: number;
  initial: boolean;
}

export interface BundleReport {
  groups: GroupResult[];
  dynamicEntries: DynamicEntryResult[];
  violations: string[];
}

export interface Budgets {
  initial: number;
  mockApi: number;
}

export interface CheckResult {
  output: string;
  errors: string[];
}

export const MOCK_API_ENTRY = '../../packages/mock-api/src/browser.ts';
export const BUDGETS: Budgets = { initial: 230 * 1024, mockApi: 210 * 1024 };

const REBUILD_HINT = 'Run `make typecheck` to build apps/web/dist with the manifest.';

function closure(manifest: Manifest, roots: string[], exclude: Set<string>): Set<string> {
  const keys = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    const key = pending.pop();
    if (key === undefined || keys.has(key) || exclude.has(key)) {
      continue;
    }
    keys.add(key);
    pending.push(...(manifest[key]?.imports ?? []));
  }
  return keys;
}

function javascriptFiles(manifest: Manifest, keys: Set<string>): string[] {
  return [...keys]
    .map((key) => manifest[key]?.file)
    .filter((file): file is string => file !== undefined && file.endsWith('.js'))
    .sort();
}

function measure(files: string[], readFile: (file: string) => Buffer): Size {
  const size: Size = { raw: 0, gzip: 0, brotli: 0 };
  for (const file of files) {
    const content = readFile(file);
    size.raw += content.length;
    size.gzip += gzipSync(content, { level: 9 }).length;
    size.brotli += brotliCompressSync(content, {
      params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
    }).length;
  }
  return size;
}

export function entryLabel(key: string): string {
  return key.replace(/^.*\/node_modules\//, '').replace(/^(\.\.\/)+/, '');
}

export function formatKiB(bytes: number): string {
  return (bytes / 1024).toFixed(1);
}

export function measureBundle(
  manifest: Manifest,
  readFile: (file: string) => Buffer,
  budgets: Budgets = BUDGETS,
): BundleReport {
  const violations: string[] = [];
  const entries = Object.keys(manifest).filter((key) => manifest[key]?.isEntry === true);
  const initialKeys = closure(manifest, entries, new Set());
  const initialFiles = javascriptFiles(manifest, initialKeys);
  const initialFileSet = new Set(initialFiles);
  const groups: GroupResult[] = [
    {
      name: 'initial javascript',
      files: initialFiles,
      size: measure(initialFiles, readFile),
      budget: budgets.initial,
    },
  ];

  const mockApi = manifest[MOCK_API_ENTRY];
  if (mockApi === undefined || mockApi.isDynamicEntry !== true) {
    violations.push(
      `the dynamic entry packages/mock-api/src/browser.ts is missing in the manifest. ${REBUILD_HINT}`,
    );
  } else if (initialFileSet.has(mockApi.file)) {
    violations.push(
      `the mock api chunk ${mockApi.file} is part of the initial javascript. Load packages/mock-api/src/browser.ts with a dynamic import, then run \`make typecheck\`.`,
    );
  } else {
    const files = javascriptFiles(manifest, closure(manifest, [MOCK_API_ENTRY], initialKeys));
    groups.push({
      name: 'mock api chunk',
      files,
      size: measure(files, readFile),
      budget: budgets.mockApi,
    });
  }

  for (const group of groups) {
    if (group.size.gzip > group.budget) {
      violations.push(
        `${group.name}: ${formatKiB(group.size.gzip)} KiB gzip (${group.size.gzip} B) is above the budget of ${formatKiB(group.budget)} KiB (${group.budget} B)`,
      );
    }
  }

  const dynamicEntries = Object.keys(manifest)
    .filter((key) => manifest[key]?.isDynamicEntry === true)
    .sort()
    .map((key) => {
      const initial = initialFileSet.has(manifest[key]?.file ?? '');
      const files = initial ? [] : javascriptFiles(manifest, closure(manifest, [key], initialKeys));
      return { entry: entryLabel(key), gzip: measure(files, readFile).gzip, initial };
    });
  for (const entry of dynamicEntries) {
    if (entry.initial) {
      violations.push(
        `the dynamic entry ${entry.entry} is part of the initial javascript; remove its static import`,
      );
    }
  }

  return { groups, dynamicEntries, violations };
}

export function formatReport(report: BundleReport): string {
  const lines = [
    '| Group | Raw KiB | gzip KiB | Brotli KiB | Budget KiB (gzip) | Rest KiB |',
    '|---|---:|---:|---:|---:|---:|',
    ...report.groups.map(
      (group) =>
        `| ${group.name} | ${formatKiB(group.size.raw)} | ${formatKiB(group.size.gzip)} | ${formatKiB(group.size.brotli)} | ${formatKiB(group.budget)} | ${formatKiB(group.budget - group.size.gzip)} |`,
    ),
    '',
    '| Dynamic entry | gzip KiB |',
    '|---|---:|',
    ...report.dynamicEntries.map(
      (entry) => `| ${entry.entry} | ${entry.initial ? 'initial' : formatKiB(entry.gzip)} |`,
    ),
  ];
  return `${lines.join('\n')}\n`;
}

export function checkBundleBudget(dist: string, budgets: Budgets = BUDGETS): CheckResult {
  const manifestFile = join(dist, '.vite/manifest.json');
  if (!existsSync(manifestFile)) {
    return { output: '', errors: [`${manifestFile} is missing. ${REBUILD_HINT}`] };
  }
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
  const report = measureBundle(manifest, (file) => readFileSync(join(dist, file)), budgets);
  return { output: formatReport(report), errors: report.violations };
}

if (import.meta.main) {
  const result = checkBundleBudget(resolve(import.meta.dirname, '../apps/web/dist'));
  process.stdout.write(result.output);
  for (const error of result.errors) {
    process.stderr.write(`check-bundle-budget: ${error}\n`);
  }
  if (result.errors.length > 0) {
    process.exitCode = 1;
  }
}

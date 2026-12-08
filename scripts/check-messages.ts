import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const LANGUAGES = ['de', 'en'];
const MESSAGE_FILE = /[\\/]messages[\\/][^\\/]+\.json$/;
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' ? [] : listFiles(path);
    }
    return [path];
  });
}

function flattenKeys(value: unknown, prefix: string): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix === '' ? key : `${prefix}.${key}`),
  );
}

function readKeys(file: string): Set<string> {
  const content: unknown = JSON.parse(readFileSync(file, 'utf8'));
  return new Set(flattenKeys(content, '').filter((key) => key !== ''));
}

function isUsed(key: string, source: string): boolean {
  const name = key.replace(PLURAL_SUFFIX, '');
  return [`'${name}'`, `"${name}"`, `\`${name}\``].some((literal) => source.includes(literal));
}

export function checkMessages(sourceRoot: string): string[] {
  const files = listFiles(sourceRoot);
  const messageDirectories = [
    ...new Set(files.filter((file) => MESSAGE_FILE.test(file)).map((file) => dirname(file))),
  ].sort();
  const findings: string[] = [];

  for (const directory of messageDirectories) {
    const label = relative(sourceRoot, directory);
    const keysByLanguage = new Map<string, Set<string>>();
    for (const language of LANGUAGES) {
      const file = join(directory, `${language}.json`);
      if (existsSync(file)) {
        keysByLanguage.set(language, readKeys(file));
      } else {
        findings.push(`${label}: the file ${language}.json is missing`);
      }
    }

    const allKeys = [...new Set([...keysByLanguage.values()].flatMap((keys) => [...keys]))].sort();
    for (const [language, keys] of keysByLanguage) {
      for (const key of allKeys) {
        if (!keys.has(key)) {
          findings.push(`${label}/${language}.json: the key "${key}" is missing`);
        }
      }
    }

    const owner = dirname(directory);
    const source = files
      .filter(
        (file) =>
          file.startsWith(`${owner}${sep}`) && SOURCE_FILE.test(file) && !TEST_FILE.test(file),
      )
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    for (const key of allKeys) {
      if (!isUsed(key, source)) {
        findings.push(`${label}: the key "${key}" is not used in ${relative(sourceRoot, owner)}`);
      }
    }
  }

  return findings;
}

if (import.meta.main) {
  const sourceRoot = resolve(import.meta.dirname, '../apps/web/src');
  const findings = checkMessages(sourceRoot);
  for (const finding of findings) {
    process.stderr.write(`check-messages: ${finding}\n`);
  }
  if (findings.length > 0) {
    process.exitCode = 1;
  }
}

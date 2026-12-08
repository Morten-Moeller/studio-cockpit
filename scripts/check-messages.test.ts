import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkMessages } from './check-messages.ts';

let root = '';

function write(path: string, content: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'check-messages-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('checkMessages', () => {
  it('reports nothing when every key exists in both languages and is used', () => {
    write('features/orders/messages/de.json', '{"title":"Titel","list":{"empty":"Leer"}}');
    write('features/orders/messages/en.json', '{"title":"Title","list":{"empty":"Empty"}}');
    write('features/orders/Orders.tsx', "t('title'); t('list.empty');");

    expect(checkMessages(root)).toEqual([]);
  });

  it('reports a key missing in one language', () => {
    write('features/orders/messages/de.json', '{"title":"Titel","hint":"Hinweis"}');
    write('features/orders/messages/en.json', '{"title":"Title"}');
    write('features/orders/Orders.tsx', "t('title'); t('hint');");

    expect(checkMessages(root)).toEqual([
      'features/orders/messages/en.json: the key "hint" is missing',
    ]);
  });

  it('reports a missing language file', () => {
    write('features/orders/messages/de.json', '{"title":"Titel"}');
    write('features/orders/Orders.tsx', "t('title');");

    expect(checkMessages(root)).toEqual(['features/orders/messages: the file en.json is missing']);
  });

  it('reports an unused key', () => {
    write('features/orders/messages/de.json', '{"title":"Titel","old":"Alt"}');
    write('features/orders/messages/en.json', '{"title":"Title","old":"Old"}');
    write('features/orders/Orders.tsx', "t('title');");
    write('features/orders/Orders.test.tsx', "t('old');");
    write('features/other/Other.tsx', "t('old');");

    expect(checkMessages(root)).toEqual([
      'features/orders/messages: the key "old" is not used in features/orders',
    ]);
  });

  it('counts a plural key as used when the source names its base key', () => {
    write('features/orders/messages/de.json', '{"count_one":"Auftrag","count_other":"Aufträge"}');
    write('features/orders/messages/en.json', '{"count_one":"Order","count_other":"Orders"}');
    write('features/orders/Orders.tsx', "t('count', { count: 2 });");

    expect(checkMessages(root)).toEqual([]);
  });
});

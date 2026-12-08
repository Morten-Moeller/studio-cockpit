import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { DATABASE_NAME, SCHEMA_VERSION, withDatabase } from './database.ts';

const EXPECTED_INDEXES: Record<string, { keyPath: string | null; indexes: string[] }> = {
  meta: { keyPath: null, indexes: [] },
  customers: { keyPath: 'id', indexes: ['name'] },
  orders: { keyPath: 'id', indexes: ['customerId', 'shootAt', 'status'] },
  briefingDrafts: { keyPath: 'id', indexes: ['updatedAt'] },
  dashboardLayouts: { keyPath: 'breakpoint', indexes: [] },
  notes: { keyPath: 'id', indexes: ['createdAt'] },
  photos: { keyPath: 'id', indexes: ['orderId'] },
  photoContents: { keyPath: 'photoId', indexes: [] },
};

function describeStores(): Promise<Record<string, { keyPath: string | null; indexes: string[] }>> {
  return withDatabase(async (database) => {
    const names = [...database.objectStoreNames];
    const transaction = database.transaction(names, 'readonly');
    const stores = Object.fromEntries(
      names.map((name) => {
        const store = transaction.objectStore(name);
        return [
          name,
          {
            keyPath: store.keyPath as string | null,
            indexes: [...store.indexNames].map((index) => {
              expect(store.index(index).keyPath).toBe(index);
              return index;
            }),
          },
        ];
      }),
    );
    await transaction.done;
    return stores;
  });
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('database schema', () => {
  it('creates every store and index in a new database', async () => {
    const version = await withDatabase(async (database) => database.version);

    expect(SCHEMA_VERSION).toBe(2);
    expect(version).toBe(2);
    expect(await describeStores()).toEqual(EXPECTED_INDEXES);
  });

  it('keeps the meta record on the upgrade from version 1', async () => {
    const record = { createdAt: '2026-12-01T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' };
    const legacy = await openDB(DATABASE_NAME, 1, {
      upgrade(database) {
        database.createObjectStore('meta');
      },
    });
    await legacy.put('meta', record, 'demoStatus');
    legacy.close();

    const stored = await withDatabase(async (database) => ({
      version: database.version,
      record: await database.get('meta', 'demoStatus'),
    }));

    expect(stored).toEqual({ version: 2, record });
    expect(await describeStores()).toEqual(EXPECTED_INDEXES);
  });
});

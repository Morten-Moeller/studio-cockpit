import type { IDBPTransaction, StoreNames } from 'idb';
import { z } from 'zod';
import { withDatabase, type CockpitDatabase, type CockpitSchema } from '../db/database.ts';
import {
  DEFAULT_NETWORK_SETTINGS,
  NetworkSettings,
  storeNetworkSettings,
  type NetworkSimulator,
} from '../platform/network-simulator.ts';
import { createExampleData, type ExampleData } from './example-data.ts';
import { createLongWordsData } from './long-words.ts';

export const EXAMPLE_DATA_KEY = 'exampleData';

export const APPLIED_E2E_SETUP_KEY = 'e2eSetup';

export const TestState = z.enum(['fresh', 'example-data', 'empty', 'long-words']);

export type TestState = z.infer<typeof TestState>;

const ALL_STORES: StoreNames<CockpitSchema>[] = [
  'meta',
  'customers',
  'orders',
  'briefingDrafts',
  'dashboardLayouts',
  'notes',
  'photos',
  'photoContents',
];

const EXAMPLE_DATA_STORES: StoreNames<CockpitSchema>[] = ['meta', 'customers', 'orders', 'notes'];

type WriteTransaction = IDBPTransaction<CockpitSchema, StoreNames<CockpitSchema>[], 'readwrite'>;

function writeMarker(transaction: WriteTransaction, now: Date): Promise<unknown> {
  const timestamp = now.toISOString();
  return transaction
    .objectStore('meta')
    .put({ createdAt: timestamp, updatedAt: timestamp }, EXAMPLE_DATA_KEY);
}

function writeData(transaction: WriteTransaction, data: ExampleData): Promise<unknown>[] {
  const customers = transaction.objectStore('customers');
  const orders = transaction.objectStore('orders');
  const notes = transaction.objectStore('notes');
  return [
    ...data.customers.map((customer) => customers.put(customer)),
    ...data.orders.map((order) => orders.put(order)),
    ...data.notes.map((note) => notes.put(note)),
  ];
}

function writeExampleData(transaction: WriteTransaction, now: Date): Promise<unknown>[] {
  return [...writeData(transaction, createExampleData({ now })), writeMarker(transaction, now)];
}

function abortQuietly(transaction: WriteTransaction): void {
  try {
    transaction.abort();
  } catch {
    return;
  }
}

async function runWrite(
  database: CockpitDatabase,
  storeNames: StoreNames<CockpitSchema>[],
  write: (transaction: WriteTransaction, requests: Promise<unknown>[]) => Promise<void>,
): Promise<void> {
  const transaction = database.transaction(storeNames, 'readwrite');
  const requests: Promise<unknown>[] = [];
  try {
    await write(transaction, requests);
    await Promise.all([...requests, transaction.done]);
  } catch (error) {
    abortQuietly(transaction);
    await Promise.allSettled([...requests, transaction.done]);
    throw error;
  }
}

async function replaceAll(database: CockpitDatabase, state: TestState, now: Date): Promise<void> {
  await runWrite(database, ALL_STORES, async (transaction, requests) => {
    const meta = transaction.objectStore('meta');
    const appliedSetup = await meta.get(APPLIED_E2E_SETUP_KEY);
    requests.push(...ALL_STORES.map((name) => transaction.objectStore(name).clear()));
    if (appliedSetup !== undefined) {
      requests.push(meta.put(appliedSetup, APPLIED_E2E_SETUP_KEY));
    }
    if (state === 'example-data') {
      requests.push(...writeExampleData(transaction, now));
    }
    if (state === 'long-words') {
      requests.push(...writeExampleData(transaction, now));
      requests.push(...writeData(transaction, createLongWordsData({ now })));
    }
    if (state === 'empty') {
      requests.push(writeMarker(transaction, now));
    }
  });
}

export async function ensureExampleData(
  database: CockpitDatabase,
  { now }: { now: Date },
): Promise<boolean> {
  let isWritten = false;
  await runWrite(database, EXAMPLE_DATA_STORES, async (transaction, requests) => {
    const marker = await transaction.objectStore('meta').get(EXAMPLE_DATA_KEY);
    if (marker === undefined) {
      requests.push(...writeExampleData(transaction, now));
      isWritten = true;
    }
  });
  return isWritten;
}

export function resetDemo(database: CockpitDatabase, { now }: { now: Date }): Promise<void> {
  return replaceAll(database, 'example-data', now);
}

export function applyTestState(state: TestState, { now }: { now: Date }): Promise<void> {
  const parsed = TestState.parse(state);
  return withDatabase((database) => replaceAll(database, parsed, now));
}

export interface Demo {
  readNetworkSettings(): NetworkSettings;
  updateNetworkSettings(next: NetworkSettings): Promise<void>;
  reset(): Promise<void>;
}

export function createDemo({
  simulator,
  now,
}: {
  simulator: NetworkSimulator;
  now: () => Date;
}): Demo {
  return {
    readNetworkSettings: () => simulator.read(),
    async updateNetworkSettings(next) {
      const settings = NetworkSettings.parse(next);
      await withDatabase((database) => storeNetworkSettings(database, settings, now()));
      simulator.update(settings);
    },
    async reset() {
      await withDatabase((database) => resetDemo(database, { now: now() }));
      simulator.update(DEFAULT_NETWORK_SETTINGS);
    },
  };
}

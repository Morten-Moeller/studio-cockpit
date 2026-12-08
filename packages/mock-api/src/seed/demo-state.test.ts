import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Customer, DemoStatus, Note, Order, ShootType } from '@studio-cockpit/schema';
import { withDatabase, type CockpitDatabase } from '../db/database.ts';
import { createServer } from '../node.ts';
import {
  createNetworkSimulator,
  DEFAULT_NETWORK_SETTINGS,
  readStoredNetworkSettings,
} from '../platform/network-simulator.ts';
import { buildCustomer, buildNote, buildOrder } from './builders.ts';
import { applyTestState, createDemo, EXAMPLE_DATA_KEY, ensureExampleData } from './demo-state.ts';
import { createExampleData } from './example-data.ts';
import { LONG_WORDS } from './long-words.ts';

const FIRST_START = new Date('2026-11-01T08:00:00.000Z');
const RESET_TIME = new Date('2026-12-08T10:30:00.000Z');

const server = createServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});

afterAll(() => {
  server.close();
});

function byId<Item extends { id: string }>(items: Item[]): Item[] {
  return [...items].sort((left, right) => left.id.localeCompare(right.id));
}

async function readStores(database: CockpitDatabase) {
  return {
    metaKeys: await database.getAllKeys('meta'),
    customers: await database.getAll('customers'),
    orders: await database.getAll('orders'),
    notes: await database.getAll('notes'),
    briefingDrafts: await database.getAll('briefingDrafts'),
    dashboardLayouts: await database.getAll('dashboardLayouts'),
    photos: await database.getAll('photos'),
    photoContents: await database.getAll('photoContents'),
  };
}

function snapshot() {
  return withDatabase(readStores);
}

async function changeEveryStore(): Promise<void> {
  const customer = buildCustomer();
  const order = buildOrder({ customerId: customer.id });
  const timestamp = new Date().toISOString();
  await withDatabase(async (database) => {
    const [firstOrder] = await database.getAllKeys('orders', null, 1);
    const transaction = database.transaction(
      [
        'meta',
        'customers',
        'orders',
        'notes',
        'briefingDrafts',
        'dashboardLayouts',
        'photos',
        'photoContents',
      ],
      'readwrite',
    );
    await Promise.all([
      transaction.objectStore('meta').put({ createdAt: timestamp, updatedAt: timestamp }, 'other'),
      transaction.objectStore('customers').put(customer),
      firstOrder === undefined ? undefined : transaction.objectStore('orders').delete(firstOrder),
      transaction.objectStore('orders').put(order),
      transaction.objectStore('notes').put(buildNote()),
      transaction.objectStore('briefingDrafts').put({
        id: buildNote().id,
        revision: 1,
        currentStep: 0,
        values: { title: 'Entwurf' },
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
      transaction.objectStore('dashboardLayouts').put({
        breakpoint: 'PHONE',
        widgets: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
      transaction.objectStore('photos').put({
        id: buildNote().id,
        orderId: order.id,
        fileName: 'foto.jpg',
        mediaType: 'image/jpeg',
        sizeBytes: 3,
        width: 1,
        height: 1,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
      transaction
        .objectStore('photoContents')
        .put({ photoId: order.id, bytes: new Uint8Array([1, 2, 3]).buffer }),
      transaction.done,
    ]);
  });
}

function expectExampleData(stores: Awaited<ReturnType<typeof snapshot>>, now: Date): void {
  const data = createExampleData({ now });
  expect(byId(stores.customers)).toEqual(byId(data.customers));
  expect(byId(stores.orders)).toEqual(byId(data.orders));
  expect(byId(stores.notes)).toEqual(byId(data.notes));
}

describe('first start', () => {
  it('writes the example data on the first start', async () => {
    const isWritten = await withDatabase((database) =>
      ensureExampleData(database, { now: FIRST_START }),
    );

    expect(isWritten).toBe(true);
    const stores = await snapshot();
    expectExampleData(stores, FIRST_START);
    expect(stores.metaKeys).toEqual([EXAMPLE_DATA_KEY]);
  });

  it('keeps changed data on the second start', async () => {
    await withDatabase((database) => ensureExampleData(database, { now: FIRST_START }));
    const note = buildNote();
    await withDatabase(async (database) => {
      const [firstOrder] = await database.getAllKeys('orders', null, 1);
      if (firstOrder !== undefined) {
        await database.delete('orders', firstOrder);
      }
      await database.put('notes', note);
    });
    const before = await snapshot();

    const isWritten = await withDatabase((database) =>
      ensureExampleData(database, { now: RESET_TIME }),
    );

    expect(isWritten).toBe(false);
    const after = await snapshot();
    expect(after).toEqual(before);
    expect(after.orders).toHaveLength(499);
    expect(after.notes).toContainEqual(note);
  });
});

describe('reset', () => {
  it('restores the initial state on reset', async () => {
    await withDatabase((database) => ensureExampleData(database, { now: FIRST_START }));
    await changeEveryStore();
    const simulator = createNetworkSimulator({ random: () => 0, wait: () => Promise.resolve() });
    const demo = createDemo({ simulator, now: () => RESET_TIME });

    await demo.reset();

    const stores = await snapshot();
    expectExampleData(stores, RESET_TIME);
    expect(stores.metaKeys).toEqual([EXAMPLE_DATA_KEY]);
    expect(stores.briefingDrafts).toEqual([]);
    expect(stores.dashboardLayouts).toEqual([]);
    expect(stores.photos).toEqual([]);
    expect(stores.photoContents).toEqual([]);
  });

  it('resets the network simulator', async () => {
    const simulator = createNetworkSimulator({ random: () => 0, wait: () => Promise.resolve() });
    const demo = createDemo({ simulator, now: () => RESET_TIME });
    await demo.updateNetworkSettings({ latencyMs: 900, errorRatePercent: 40, offline: true });

    await demo.reset();

    expect(demo.readNetworkSettings()).toEqual(DEFAULT_NETWORK_SETTINGS);
    expect(await withDatabase(readStoredNetworkSettings)).toEqual(DEFAULT_NETWORK_SETTINGS);
  });

  it('answers the status with a new creation time after reset', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FIRST_START);
    const first = DemoStatus.parse(await (await fetch('/api/status')).json());
    const simulator = createNetworkSimulator({ random: () => 0, wait: () => Promise.resolve() });
    const demo = createDemo({ simulator, now: () => RESET_TIME });
    vi.setSystemTime(RESET_TIME);

    await demo.reset();
    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
    const status = DemoStatus.parse(await response.json());
    expect(first.createdAt).toBe(FIRST_START.toISOString());
    expect(status.createdAt).toBe(RESET_TIME.toISOString());
  });

  it('leaves the database unchanged when the reset fails', async () => {
    await withDatabase((database) => ensureExampleData(database, { now: FIRST_START }));
    await changeEveryStore();
    const simulator = createNetworkSimulator({ random: () => 0, wait: () => Promise.resolve() });
    const failing = createDemo({ simulator, now: () => new Date(Number.NaN) });
    const offline = { ...DEFAULT_NETWORK_SETTINGS, offline: true };
    await createDemo({ simulator, now: () => RESET_TIME }).updateNetworkSettings(offline);
    const before = await snapshot();

    await expect(failing.reset()).rejects.toThrow(RangeError);

    expect(await snapshot()).toEqual(before);
    expect(failing.readNetworkSettings()).toEqual(offline);
  });
});

describe('test states', () => {
  it.each([
    { state: 'fresh', metaKeys: [], hasExampleData: false },
    { state: 'example-data', metaKeys: [EXAMPLE_DATA_KEY], hasExampleData: true },
    { state: 'empty', metaKeys: [EXAMPLE_DATA_KEY], hasExampleData: false },
  ] as const)('applies the state $state', async ({ state, metaKeys, hasExampleData }) => {
    await withDatabase((database) => ensureExampleData(database, { now: FIRST_START }));
    await changeEveryStore();

    await applyTestState(state, { now: RESET_TIME });

    const stores = await snapshot();
    expect(stores.metaKeys).toEqual(metaKeys);
    if (hasExampleData) {
      expectExampleData(stores, RESET_TIME);
    } else {
      expect(stores.customers).toEqual([]);
      expect(stores.orders).toEqual([]);
      expect(stores.notes).toEqual([]);
    }
    expect(stores.briefingDrafts).toEqual([]);
    expect(stores.dashboardLayouts).toEqual([]);
    expect(stores.photos).toEqual([]);
    expect(stores.photoContents).toEqual([]);
  });

  it('writes the example data and the long words for the state long-words', async () => {
    const data = createExampleData({ now: RESET_TIME });
    const text = LONG_WORDS.join(' ');

    await applyTestState('long-words', { now: RESET_TIME });

    const stores = await snapshot();
    expect(stores.metaKeys).toEqual([EXAMPLE_DATA_KEY]);
    expect(stores.customers).toHaveLength(data.customers.length + 1);
    expect(stores.orders).toHaveLength(data.orders.length + 1);
    expect(stores.notes).toHaveLength(data.notes.length + 1);
    expect(stores.customers).toEqual(expect.arrayContaining(data.customers));
    expect(stores.orders).toEqual(expect.arrayContaining(data.orders));
    expect(stores.notes).toEqual(expect.arrayContaining(data.notes));
    for (const customer of stores.customers) {
      expect(Customer.parse(customer)).toEqual(customer);
    }
    for (const order of stores.orders) {
      expect(Order.parse(order)).toEqual(order);
    }
    for (const note of stores.notes) {
      expect(Note.parse(note)).toEqual(note);
    }
    const customer = stores.customers.find((item) => item.name.includes(LONG_WORDS[0]));
    const order = stores.orders.find((item) => item.title.includes(LONG_WORDS[0]));
    expect(customer?.name).toContain(LONG_WORDS[1]);
    expect(order?.customerId).toBe(customer?.id);
    expect(order?.location).toContain(LONG_WORDS[1]);
    expect(order?.shootAt).toBe('2026-12-09T09:00:00.000Z');
    expect(stores.notes.map((note) => note.text)).toContain(text);
  });

  it('writes no example data after the state empty', async () => {
    await applyTestState('empty', { now: RESET_TIME });

    const isWritten = await withDatabase((database) =>
      ensureExampleData(database, { now: RESET_TIME }),
    );

    expect(isWritten).toBe(false);
    const stores = await snapshot();
    expect(stores.customers).toEqual([]);
    expect(stores.orders).toEqual([]);
    expect(stores.notes).toEqual([]);
  });
});

describe('builders', () => {
  it('builds valid records with defaults and overrides', () => {
    const customer = buildCustomer();
    const note = buildNote();
    expect(Customer.parse(customer)).toEqual(customer);
    expect(Note.parse(note)).toEqual(note);
    expect(buildCustomer().id).not.toBe(customer.id);
    expect(buildNote().id).not.toBe(note.id);
    expect(buildCustomer({ name: 'Ida Iversen' }).name).toBe('Ida Iversen');
    expect(buildNote({ text: 'Objektiv reinigen.' }).text).toBe('Objektiv reinigen.');
  });

  it.each(ShootType.options)('builds a valid order of the shoot type %s', (shootType) => {
    const order = buildOrder({ shootType });

    expect(Order.parse(order)).toEqual(order);
    expect(order.shootType).toBe(shootType);
    expect(buildOrder({ shootType }).id).not.toBe(order.id);
  });

  it('takes the given order fields', () => {
    const customer = buildCustomer();

    const order = buildOrder({ shootType: 'WEDDING', customerId: customer.id, guestCount: 120 });

    expect(order.customerId).toBe(customer.id);
    expect(order.guestCount).toBe(120);
    expect(Order.parse(order)).toEqual(order);
  });
});

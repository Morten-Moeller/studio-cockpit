import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { withDatabase } from '../db/database.ts';
import { buildNote } from '../seed/builders.ts';
import { createDemo, EXAMPLE_DATA_KEY, ensureExampleData } from '../seed/demo-state.ts';
import { applyE2eSetup, E2E_SETUP_KEY, readE2eSetup, type SetupStorage } from './e2e-setup.ts';
import {
  createNetworkSimulator,
  DEFAULT_NETWORK_SETTINGS,
  readStoredNetworkSettings,
} from './network-simulator.ts';

const NOW = new Date('2026-12-08T10:00:00.000Z');

function storageWith(text: string | null): SetupStorage {
  return { getItem: (key) => (key === E2E_SETUP_KEY ? text : null) };
}

function storageWithSetup(setup: unknown): SetupStorage {
  return storageWith(JSON.stringify(setup));
}

function readCounts() {
  return withDatabase(async (database) => ({
    customers: await database.count('customers'),
    notes: await database.count('notes'),
    marker: await database.get('meta', EXAMPLE_DATA_KEY),
  }));
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('e2e setup', () => {
  it('applies a setup once per id', async () => {
    const storage = storageWithSetup({
      id: 'run-1',
      state: 'empty',
      network: { latencyMs: 1500 },
    });
    await withDatabase((database) => ensureExampleData(database, { now: NOW }));

    expect(await applyE2eSetup({ storage, now: NOW })).toBe(true);

    const applied = await readCounts();
    expect(applied.customers).toBe(0);
    expect(applied.notes).toBe(0);
    expect(applied.marker).toBeDefined();
    expect(await withDatabase(readStoredNetworkSettings)).toEqual({
      ...DEFAULT_NETWORK_SETTINGS,
      latencyMs: 1500,
    });

    await withDatabase((database) => database.put('notes', buildNote()));

    expect(await applyE2eSetup({ storage, now: NOW })).toBe(false);
    expect((await readCounts()).notes).toBe(1);
  });

  it('does not apply the same id again after a reset', async () => {
    const storage = storageWithSetup({ id: 'run-1', state: 'empty', network: { offline: true } });
    await applyE2eSetup({ storage, now: NOW });
    const simulator = createNetworkSimulator({ random: () => 0, wait: () => Promise.resolve() });

    await createDemo({ simulator, now: () => NOW }).reset();

    expect(await applyE2eSetup({ storage, now: NOW })).toBe(false);
    expect((await readCounts()).customers).toBe(60);
    expect(await withDatabase(readStoredNetworkSettings)).toEqual(DEFAULT_NETWORK_SETTINGS);
  });

  it('applies a new id again', async () => {
    await applyE2eSetup({ storage: storageWithSetup({ id: 'run-1', state: 'empty' }), now: NOW });
    await withDatabase((database) => database.put('notes', buildNote()));

    const isApplied = await applyE2eSetup({
      storage: storageWithSetup({ id: 'run-2', state: 'example-data' }),
      now: NOW,
    });

    expect(isApplied).toBe(true);
    const counts = await readCounts();
    expect(counts.customers).toBe(60);
    expect(counts.notes).toBe(5);
  });

  it.each([
    { case: 'no value', text: null },
    { case: 'no json', text: '{id: run-1' },
    { case: 'no object', text: '"run-1"' },
    { case: 'missing id', text: JSON.stringify({ state: 'empty' }) },
    { case: 'unknown field', text: JSON.stringify({ id: 'run-1', role: 'admin' }) },
    { case: 'unknown state', text: JSON.stringify({ id: 'run-1', state: 'full' }) },
    {
      case: 'unknown network field',
      text: JSON.stringify({ id: 'run-1', network: { jitterMs: 10 } }),
    },
    {
      case: 'latency out of range',
      text: JSON.stringify({ id: 'run-1', network: { latencyMs: 5001 } }),
    },
    {
      case: 'error rate out of range',
      text: JSON.stringify({ id: 'run-1', network: { errorRatePercent: -1 } }),
    },
  ])('ignores invalid setups: $case', async ({ text }) => {
    await withDatabase((database) => ensureExampleData(database, { now: NOW }));
    const storage = storageWith(text);

    expect(readE2eSetup(storage)).toBeUndefined();
    expect(await applyE2eSetup({ storage, now: NOW })).toBe(false);

    const counts = await readCounts();
    expect(counts.customers).toBe(60);
    expect(await withDatabase(readStoredNetworkSettings)).toEqual(DEFAULT_NETWORK_SETTINGS);
  });

  it('ignores a storage that throws', async () => {
    const storage: SetupStorage = {
      getItem: () => {
        throw new DOMException('The storage is not available.', 'SecurityError');
      },
    };

    expect(await applyE2eSetup({ storage, now: NOW })).toBe(false);
  });
});

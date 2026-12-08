import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { getResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Problem } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { createServer } from '../node.ts';
import { createDemo } from '../seed/demo-state.ts';
import {
  createNetworkSimulator,
  DEFAULT_NETWORK_SETTINGS,
  NETWORK_SETTINGS_KEY,
  NetworkSettings,
  readStoredNetworkSettings,
} from './network-simulator.ts';

const NOW = new Date('2026-12-08T10:00:00.000Z');

let randomValue = 0.5;
let waits: number[] = [];

const simulator = createNetworkSimulator({
  random: () => randomValue,
  wait: (milliseconds) => {
    waits.push(milliseconds);
    return Promise.resolve();
  },
});

const server = createServer({ simulator });

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  randomValue = 0.5;
  waits = [];
  simulator.update(DEFAULT_NETWORK_SETTINGS);
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function settings(next: Partial<NetworkSettings>): NetworkSettings {
  return { ...DEFAULT_NETWORK_SETTINGS, ...next };
}

describe('offline', () => {
  it('fails every api request with a network error when offline', async () => {
    simulator.update(settings({ offline: true, latencyMs: 800 }));

    await expect(fetch('/api/status')).rejects.toThrow(TypeError);
    await expect(fetch('/api/does-not-exist')).rejects.toThrow(TypeError);
    expect(waits).toEqual([]);
  });

  it('runs no handler when offline', async () => {
    simulator.update(settings({ offline: true }));

    await expect(fetch('/api/status')).rejects.toThrow(TypeError);

    const status = await withDatabase((database) => database.get('meta', 'demoStatus'));
    expect(status).toBeUndefined();
  });

  it('ignores paths outside the api', async () => {
    simulator.update(settings({ offline: true }));

    const response = await getResponse(
      [simulator.handler],
      new Request(new URL('/index.html', document.baseURI)),
    );

    expect(response).toBeUndefined();
  });
});

describe('latency', () => {
  it('waits the latency once before the answer', async () => {
    simulator.update(settings({ latencyMs: 800 }));

    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
    expect(waits).toEqual([800]);
  });

  it('does not wait without latency', async () => {
    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
    expect(waits).toEqual([]);
  });
});

describe('error rate', () => {
  it('answers every request with service unavailable at an error rate of 100', async () => {
    simulator.update(settings({ errorRatePercent: 100 }));
    randomValue = 0.999;

    for (const path of ['/api/status', '/api/does-not-exist']) {
      const response = await fetch(path);

      expect(response.status).toBe(503);
      expect(response.headers.get('Content-Type')).toBe('application/problem+json');
      const problem = Problem.parse(await response.json());
      expect(problem.errorCode).toBe('SERVICE_UNAVAILABLE');
      expect(problem.status).toBe(503);
    }
  });

  it('fails no request at an error rate of 0', async () => {
    randomValue = 0;

    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
  });

  it.each([
    { randomValue: 0.29, status: 503 },
    { randomValue: 0.3, status: 200 },
  ])('fails below the error rate and passes at it: $randomValue', async (row) => {
    simulator.update(settings({ errorRatePercent: 30 }));
    randomValue = row.randomValue;

    const response = await fetch('/api/status');

    expect(response.status).toBe(row.status);
  });
});

describe('settings', () => {
  it.each([
    { latencyMs: -1 },
    { latencyMs: 5001 },
    { latencyMs: 1.5 },
    { errorRatePercent: -1 },
    { errorRatePercent: 101 },
    { errorRatePercent: 2.5 },
    { offline: 'yes' },
    { mode: 'slow' },
  ])('rejects settings out of range: %o', (change) => {
    expect(NetworkSettings.safeParse({ ...DEFAULT_NETWORK_SETTINGS, ...change }).success).toBe(
      false,
    );
  });

  it('accepts the limits', () => {
    expect(
      NetworkSettings.safeParse({ latencyMs: 5000, errorRatePercent: 100, offline: true }).success,
    ).toBe(true);
  });

  it('keeps the old settings after an invalid update', async () => {
    const demo = createDemo({ simulator, now: () => NOW });
    const valid = settings({ latencyMs: 300 });
    await demo.updateNetworkSettings(valid);

    await expect(demo.updateNetworkSettings(settings({ latencyMs: -1 }))).rejects.toThrow();

    expect(demo.readNetworkSettings()).toEqual(valid);
    expect(await withDatabase(readStoredNetworkSettings)).toEqual(valid);
  });

  it('applies valid settings from the next request and stores them', async () => {
    const demo = createDemo({ simulator, now: () => NOW });

    await demo.updateNetworkSettings(settings({ latencyMs: 200 }));
    await fetch('/api/status');

    expect(waits).toEqual([200]);
    const stored = await withDatabase((database) => database.get('meta', NETWORK_SETTINGS_KEY));
    expect(stored?.value).toEqual(settings({ latencyMs: 200 }));
  });

  it('keeps the settings after a new start', async () => {
    const demo = createDemo({ simulator, now: () => NOW });
    const next = settings({ latencyMs: 1500, errorRatePercent: 20, offline: true });
    await demo.updateNetworkSettings(next);

    const stored = await withDatabase(readStoredNetworkSettings);
    const restarted = createNetworkSimulator({
      settings: stored,
      random: () => 0,
      wait: () => Promise.resolve(),
    });

    expect(restarted.read()).toEqual(next);
  });

  it('falls back to the defaults for a damaged stored value', async () => {
    const timestamp = NOW.toISOString();
    await withDatabase((database) =>
      database.put(
        'meta',
        { createdAt: timestamp, updatedAt: timestamp, value: { latencyMs: 'slow' } },
        NETWORK_SETTINGS_KEY,
      ),
    );

    expect(await withDatabase(readStoredNetworkSettings)).toEqual(DEFAULT_NETWORK_SETTINGS);
  });
});

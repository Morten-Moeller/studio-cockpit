import { http, HttpResponse, type HttpHandler } from 'msw';
import { z } from 'zod';
import type { CockpitDatabase } from '../db/database.ts';
import { problemResponse } from './problem.ts';

export const LATENCY_MS_MAX = 5000;
export const ERROR_RATE_PERCENT_MAX = 100;
export const NETWORK_SETTINGS_KEY = 'networkSimulator';

export const NetworkSettings = z.strictObject({
  latencyMs: z.number().int().min(0).max(LATENCY_MS_MAX),
  errorRatePercent: z.number().int().min(0).max(ERROR_RATE_PERCENT_MAX),
  offline: z.boolean(),
});

export type NetworkSettings = z.infer<typeof NetworkSettings>;

export const DEFAULT_NETWORK_SETTINGS: NetworkSettings = Object.freeze({
  latencyMs: 0,
  errorRatePercent: 0,
  offline: false,
});

export interface NetworkSimulatorOptions {
  settings?: NetworkSettings;
  random: () => number;
  wait: (milliseconds: number) => Promise<void>;
}

export interface NetworkSimulator {
  handler: HttpHandler;
  read(): NetworkSettings;
  update(next: NetworkSettings): NetworkSettings;
}

export function createNetworkSimulator({
  settings = DEFAULT_NETWORK_SETTINGS,
  random,
  wait,
}: NetworkSimulatorOptions): NetworkSimulator {
  let current = NetworkSettings.parse(settings);

  const handler = http.all('/api/*', async () => {
    const active = current;
    if (active.offline) {
      return HttpResponse.error();
    }
    if (active.latencyMs > 0) {
      await wait(active.latencyMs);
    }
    if (random() * 100 < active.errorRatePercent) {
      return problemResponse(503, 'SERVICE_UNAVAILABLE');
    }
    return undefined;
  });

  return {
    handler,
    read: () => current,
    update(next) {
      current = NetworkSettings.parse(next);
      return current;
    },
  };
}

export async function readStoredNetworkSettings(
  database: CockpitDatabase,
): Promise<NetworkSettings> {
  const stored = await database.get('meta', NETWORK_SETTINGS_KEY);
  const parsed = NetworkSettings.safeParse(stored?.value);
  return parsed.success ? parsed.data : DEFAULT_NETWORK_SETTINGS;
}

export async function storeNetworkSettings(
  database: CockpitDatabase,
  settings: NetworkSettings,
  now: Date,
): Promise<void> {
  const value = NetworkSettings.parse(settings);
  const transaction = database.transaction('meta', 'readwrite');
  const stored = await transaction.store.get(NETWORK_SETTINGS_KEY);
  const timestamp = now.toISOString();
  await transaction.store.put(
    { createdAt: stored?.createdAt ?? timestamp, updatedAt: timestamp, value },
    NETWORK_SETTINGS_KEY,
  );
  await transaction.done;
}

export function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

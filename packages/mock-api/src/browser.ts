import { setupWorker } from 'msw/browser';
import { withDatabase } from './db/database.ts';
import { handlers } from './index.ts';
import { applyE2eSetup, type SetupStorage } from './platform/e2e-setup.ts';
import {
  createNetworkSimulator,
  readStoredNetworkSettings,
  waitFor,
} from './platform/network-simulator.ts';
import { createDemo, ensureExampleData, type Demo } from './seed/demo-state.ts';

export type { Demo } from './seed/demo-state.ts';
export {
  DEFAULT_NETWORK_SETTINGS,
  ERROR_RATE_PERCENT_MAX,
  LATENCY_MS_MAX,
  NetworkSettings,
} from './platform/network-simulator.ts';

export function createWorker() {
  return setupWorker(...handlers);
}

export interface StartDemoOptions {
  now?: () => Date;
  random?: () => number;
  storage?: SetupStorage;
}

export async function startDemo({
  now = () => new Date(),
  random = Math.random,
  storage = { getItem: (key) => window.localStorage.getItem(key) },
}: StartDemoOptions = {}): Promise<Demo> {
  await applyE2eSetup({ storage, now: now() });
  const settings = await withDatabase(async (database) => {
    await ensureExampleData(database, { now: now() });
    return readStoredNetworkSettings(database);
  });
  const simulator = createNetworkSimulator({ settings, random, wait: waitFor });
  const worker = setupWorker(simulator.handler, ...handlers);
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
  return createDemo({ simulator, now });
}

import { z } from 'zod';
import { withDatabase } from '../db/database.ts';
import { applyTestState, TestState } from '../seed/demo-state.ts';
import {
  DEFAULT_NETWORK_SETTINGS,
  NetworkSettings,
  storeNetworkSettings,
} from './network-simulator.ts';

export const E2E_SETUP_KEY = 'studio-cockpit.e2e-setup';

export type E2eSetupKey = typeof E2E_SETUP_KEY;

export const E2E_SETUP_ID_MAX = 100;

const APPLIED_SETUP_KEY = 'e2eSetup';

export const E2eSetup = z.strictObject({
  id: z.string().min(1).max(E2E_SETUP_ID_MAX),
  state: TestState.optional(),
  network: NetworkSettings.partial().optional(),
});

export type E2eSetup = z.infer<typeof E2eSetup>;

export type SetupStorage = Pick<Storage, 'getItem'>;

function readText(storage: SetupStorage): string | null {
  try {
    return storage.getItem(E2E_SETUP_KEY);
  } catch {
    return null;
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function readE2eSetup(storage: SetupStorage): E2eSetup | undefined {
  const text = readText(storage);
  if (text === null) {
    return undefined;
  }
  const parsed = E2eSetup.safeParse(parseJson(text));
  return parsed.success ? parsed.data : undefined;
}

export async function applyE2eSetup({
  storage,
  now,
}: {
  storage: SetupStorage;
  now: Date;
}): Promise<boolean> {
  const setup = readE2eSetup(storage);
  if (setup === undefined) {
    return false;
  }
  const applied = await withDatabase((database) => database.get('meta', APPLIED_SETUP_KEY));
  if (applied?.value === setup.id) {
    return false;
  }
  if (setup.state !== undefined) {
    await applyTestState(setup.state, { now });
  }
  const network = setup.network;
  await withDatabase(async (database) => {
    if (network !== undefined) {
      const settings: NetworkSettings = {
        latencyMs: network.latencyMs ?? DEFAULT_NETWORK_SETTINGS.latencyMs,
        errorRatePercent: network.errorRatePercent ?? DEFAULT_NETWORK_SETTINGS.errorRatePercent,
        offline: network.offline ?? DEFAULT_NETWORK_SETTINGS.offline,
      };
      await storeNetworkSettings(database, settings, now);
    }
    const timestamp = now.toISOString();
    await database.put(
      'meta',
      { createdAt: timestamp, updatedAt: timestamp, value: setup.id },
      APPLIED_SETUP_KEY,
    );
  });
  return true;
}

import { randomUUID } from 'node:crypto';
import { test as base } from '@playwright/test';
import type {
  E2eSetup,
  E2eSetupKey,
  NetworkSettings,
  TestState,
} from '@studio-cockpit/mock-api/node';

const E2E_SETUP_KEY: E2eSetupKey = 'studio-cockpit.e2e-setup';

interface DemoOptions {
  demoState: TestState | undefined;
  network: Partial<NetworkSettings> | undefined;
}

export const test = base.extend<DemoOptions>({
  demoState: [undefined, { option: true }],
  network: [undefined, { option: true }],
  context: async ({ context, demoState, network }, provide) => {
    if (demoState !== undefined || network !== undefined) {
      const setup: E2eSetup = {
        id: randomUUID(),
        ...(demoState === undefined ? {} : { state: demoState }),
        ...(network === undefined ? {} : { network }),
      };
      await context.addInitScript(
        ([key, value]) => {
          window.localStorage.setItem(key, value);
        },
        [E2E_SETUP_KEY, JSON.stringify(setup)] as const,
      );
    }
    await provide(context);
  },
});

export { expect } from '@playwright/test';

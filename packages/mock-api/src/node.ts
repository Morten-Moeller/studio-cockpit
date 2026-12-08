import { setupServer } from 'msw/node';
import { handlers } from './index.ts';
import type { NetworkSimulator } from './platform/network-simulator.ts';

export { buildCustomer, buildNote, buildOrder } from './seed/builders.ts';
export { applyTestState, createDemo, TestState } from './seed/demo-state.ts';
export type { Demo } from './seed/demo-state.ts';
export { createNetworkSimulator } from './platform/network-simulator.ts';
export type { E2eSetup, E2eSetupKey } from './platform/e2e-setup.ts';
export type { NetworkSettings } from './platform/network-simulator.ts';

export function createServer({ simulator }: { simulator?: NetworkSimulator } = {}) {
  return setupServer(...(simulator === undefined ? [] : [simulator.handler]), ...handlers);
}

import { setupWorker } from 'msw/browser';
import { handlers } from './index.ts';

export function createWorker() {
  return setupWorker(...handlers);
}

import { setupServer } from 'msw/node';
import { handlers } from './index.ts';

export function createServer() {
  return setupServer(...handlers);
}

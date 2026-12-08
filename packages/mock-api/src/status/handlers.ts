import { http, HttpResponse } from 'msw';
import type { DemoStatus } from '@studio-cockpit/schema';
import { withDatabase, type CockpitDatabase } from '../db/database.ts';
import { withProblemDetails } from '../platform/problem.ts';

const STATUS_KEY = 'demoStatus';

async function readOrCreateStatus(database: CockpitDatabase): Promise<DemoStatus> {
  const transaction = database.transaction('meta', 'readwrite');
  const stored = await transaction.store.get(STATUS_KEY);
  if (stored !== undefined) {
    await transaction.done;
    return { schemaVersion: database.version, createdAt: stored.createdAt };
  }
  const now = new Date().toISOString();
  await transaction.store.put({ createdAt: now, updatedAt: now }, STATUS_KEY);
  await transaction.done;
  return { schemaVersion: database.version, createdAt: now };
}

export const handlers = [
  http.get(
    '/api/status',
    withProblemDetails(async () => {
      const status = await withDatabase(readOrCreateStatus);
      return HttpResponse.json(status);
    }),
  ),
];

import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DemoStatus, Problem } from '@studio-cockpit/schema';
import { SCHEMA_VERSION } from '../db/database.ts';
import { handlers } from '../index.ts';
import indexSource from '../index.ts?raw';
import { createServer } from '../node.ts';

const server = createServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe('GET /api/status', () => {
  it('creates the status on the first call', async () => {
    const before = Date.now();

    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
    const status = DemoStatus.parse(await response.json());
    expect(status.schemaVersion).toBe(SCHEMA_VERSION);
    expect(status.createdAt).toMatch(/(Z|[+-]\d{2}:\d{2})$/);
    expect(Date.parse(status.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(status.createdAt)).toBeLessThanOrEqual(Date.now());
  });

  it('returns the same status on the second call', async () => {
    const first = DemoStatus.parse(await (await fetch('/api/status')).json());
    await new Promise((resolve) => setTimeout(resolve, 5));

    const response = await fetch('/api/status');

    expect(response.status).toBe(200);
    expect(DemoStatus.parse(await response.json())).toEqual(first);
  });
});

describe('unknown api path', () => {
  it('answers an unknown api path with problem details', async () => {
    const response = await fetch('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toBe('application/problem+json');
    const problem = Problem.parse(await response.json());
    expect(problem.errorCode).toBe('NOT_FOUND');
    expect(problem.status).toBe(404);
  });
});

describe('handler registration', () => {
  it('registers the handlers of every feature directory', () => {
    const modules = import.meta.glob<{ handlers: unknown[] }>('/src/*/handlers.ts', {
      eager: true,
    });
    const features = Object.keys(modules).map((path) => path.split('/')[2]);

    expect(features).toContain('status');
    for (const module of Object.values(modules)) {
      expect(module.handlers.length).toBeGreaterThan(0);
      for (const handler of module.handlers) {
        expect(handlers).toContain(handler);
      }
    }
    for (const feature of features) {
      expect(indexSource).not.toContain(`/${feature}/`);
    }
  });
});

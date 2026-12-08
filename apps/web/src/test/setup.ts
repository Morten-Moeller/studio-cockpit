import 'fake-indexeddb/auto';
import { File as NodeFile } from 'node:buffer';
import { cleanup } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { createServer } from '@studio-cockpit/mock-api/node';

export const server = createServer();

const nodeForm = await new Response(new URLSearchParams()).formData();

Object.assign(globalThis, { File: NodeFile, FormData: nodeForm.constructor });

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

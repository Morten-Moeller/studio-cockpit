import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { http } from 'msw';
import type { z } from 'zod';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CustomerInput, OrderPatch, Problem } from '@studio-cockpit/schema';
import { createServer } from '../node.ts';
import { validationProblem, withProblemDetails } from './problem.ts';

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

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

function zodError(schema: z.ZodType, input: unknown): z.ZodError {
  const result = schema.safeParse(input, { reportInput: true });
  if (result.success) {
    throw new Error('The input passed the schema.');
  }
  return result.error;
}

describe('validationProblem', () => {
  it.each([
    {
      case: 'missing value',
      error: () => zodError(CustomerInput, {}),
      invalidParams: [{ name: 'name', code: 'REQUIRED' }],
    },
    {
      case: 'too long value',
      error: () => zodError(CustomerInput, { name: 'x'.repeat(121) }),
      invalidParams: [{ name: 'name', code: 'TOO_LONG' }],
    },
    {
      case: 'wrong format',
      error: () => zodError(CustomerInput, { name: 'Anna', email: 'keine-adresse' }),
      invalidParams: [{ name: 'email', code: 'INVALID_FORMAT' }],
    },
    {
      case: 'nested values',
      error: () => zodError(OrderPatch, { fee: { amountMinor: -1 } }),
      invalidParams: [
        { name: 'fee.amountMinor', code: 'TOO_SMALL' },
        { name: 'fee.currency', code: 'REQUIRED' },
      ],
    },
    {
      case: 'unknown field',
      error: () => zodError(CustomerInput, { name: 'Anna', role: 'admin' }),
      invalidParams: [{ name: 'role', code: 'INVALID_VALUE' }],
    },
    {
      case: 'wrong type',
      error: () => zodError(CustomerInput, { name: 42 }),
      invalidParams: [{ name: 'name', code: 'INVALID_VALUE' }],
    },
  ])('maps a zod error to invalid params: $case', async ({ error, invalidParams }) => {
    const response = validationProblem(error());

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.status).toBe(400);
    expect(problem.invalidParams).toEqual(invalidParams);
  });
});

describe('withProblemDetails', () => {
  it('turns a thrown error into an internal error without details', async () => {
    server.use(
      http.get(
        '/api/failing',
        withProblemDetails(() => {
          throw new Error('hidden failure text');
        }),
      ),
    );

    const response = await fetch('/api/failing');

    expect(response.status).toBe(500);
    const text = await response.clone().text();
    expect(text).not.toContain('hidden failure text');
    expect(text).not.toContain('problem.test.ts');
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('INTERNAL_ERROR');
    expect(problem.status).toBe(500);
  });

  it('sends problem details with the problem content type when the status fails', async () => {
    globalThis.indexedDB = {
      open() {
        throw new Error('The database is not available.');
      },
    } as unknown as IDBFactory;

    const response = await fetch('/api/status');

    expect(response.status).toBe(500);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('INTERNAL_ERROR');
  });
});

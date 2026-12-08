import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CUSTOMER_NAME_MAX,
  Created,
  Customer,
  Page,
  Problem,
  type InvalidParam,
} from '@studio-cockpit/schema';
import { createServer } from '../node.ts';
import { applyTestState } from '../seed/demo-state.ts';
import { createExampleData } from '../seed/example-data.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

const CustomerPage = Page(Customer);

const server = createServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function compareIds(left: Customer, right: Customer): number {
  if (left.id === right.id) {
    return 0;
  }
  return left.id < right.id ? -1 : 1;
}

async function listCustomers(search = '') {
  const response = await fetch(`/api/customers${search}`);
  expect(response.status).toBe(200);
  return CustomerPage.parse(await response.json());
}

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

describe('GET /api/customers', () => {
  it('lists the customers sorted by name', async () => {
    const page = await listCustomers('?pageSize=100');

    const expected = [...example.customers].sort(
      (left, right) => left.name.localeCompare(right.name, 'de') || compareIds(left, right),
    );
    expect(page.totalItems).toBe(60);
    expect(page.totalPages).toBe(1);
    expect(page.items).toEqual(expected);
  });

  it('sorts the customers by creation time', async () => {
    const page = await listCustomers('?pageSize=100&sort=CREATED_AT&direction=DESC');

    const expected = [...example.customers].sort(
      (left, right) =>
        Date.parse(right.createdAt) - Date.parse(left.createdAt) || compareIds(left, right),
    );
    expect(page.items.map((customer) => customer.id)).toEqual(
      expected.map((customer) => customer.id),
    );
  });

  it('searches name and email ignoring case', async () => {
    const customer = example.customers.find((candidate) => candidate.email !== undefined);
    if (customer?.email === undefined) {
      throw new Error('The example data has no customer with an email address.');
    }
    const byName = customer.name.slice(1, 5).toUpperCase();
    const byEmail = (customer.email.split('@')[0] ?? '').toUpperCase();

    for (const search of [byName, byEmail]) {
      const page = await listCustomers(`?pageSize=100&q=${encodeURIComponent(` ${search} `)}`);

      const text = search.toLowerCase();
      const expected = example.customers.filter((candidate) =>
        [candidate.name, candidate.email ?? ''].some((value) => value.toLowerCase().includes(text)),
      );
      expect(page.items.map((item) => item.id)).toContain(customer.id);
      expect(page.totalItems).toBe(expected.length);
    }
  });

  it.each<{ search: string; invalidParam: InvalidParam }>([
    { search: 'page=0', invalidParam: { name: 'page', code: 'TOO_SMALL' } },
    { search: 'pageSize=101', invalidParam: { name: 'pageSize', code: 'TOO_LARGE' } },
    { search: 'sort=EMAIL', invalidParam: { name: 'sort', code: 'INVALID_VALUE' } },
    { search: `q=${'x'.repeat(101)}`, invalidParam: { name: 'q', code: 'TOO_LONG' } },
  ])(
    'rejects invalid list parameters with invalid params: $search',
    async ({ search, invalidParam }) => {
      const response = await fetch(`/api/customers?${search}`);

      expect(response.status).toBe(400);
      const problem = await readProblem(response);
      expect(problem.errorCode).toBe('VALIDATION_FAILED');
      expect(problem.invalidParams).toEqual([invalidParam]);
    },
  );
});

describe('GET /api/customers/{customerId}', () => {
  it('returns a customer', async () => {
    const expected = example.customers[0];

    const response = await fetch(`/api/customers/${expected?.id ?? ''}`);

    expect(response.status).toBe(200);
    expect(Customer.parse(await response.json())).toEqual(expected);
  });

  it.each([
    { case: 'unknown id', id: () => v7() },
    { case: 'malformed id', id: () => 'abc' },
  ])('answers not found for an unknown customer: $case', async ({ id }) => {
    const response = await fetch(`/api/customers/${id()}`);

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });
});

describe('POST /api/customers', () => {
  function postCustomer(body: string) {
    return fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
  }

  it('creates a customer', async () => {
    const response = await postCustomer(
      JSON.stringify({ name: '  Ada Beispiel ', email: 'ada@example.com' }),
    );

    expect(response.status).toBe(201);
    const { id } = Created.parse(await response.json());
    const read = await fetch(`/api/customers/${id}`);
    expect(read.status).toBe(200);
    const customer = Customer.parse(await read.json());
    expect(customer.name).toBe('Ada Beispiel');
    expect(customer.email).toBe('ada@example.com');
    expect(customer.createdAt).toBe(customer.updatedAt);
    expect((await listCustomers('?pageSize=100')).totalItems).toBe(61);
  });

  it.each<{ case: string; body: string; invalidParam: InvalidParam }>([
    {
      case: 'body that is not json',
      body: 'name=Ada',
      invalidParam: { name: '$', code: 'REQUIRED' },
    },
    { case: 'empty object', body: '{}', invalidParam: { name: 'name', code: 'REQUIRED' } },
    {
      case: 'only spaces',
      body: JSON.stringify({ name: '   ' }),
      invalidParam: { name: 'name', code: 'TOO_SHORT' },
    },
    {
      case: 'name too long',
      body: JSON.stringify({ name: 'x'.repeat(CUSTOMER_NAME_MAX + 1) }),
      invalidParam: { name: 'name', code: 'TOO_LONG' },
    },
    {
      case: 'invalid email',
      body: JSON.stringify({ name: 'Ada Beispiel', email: 'x' }),
      invalidParam: { name: 'email', code: 'INVALID_FORMAT' },
    },
    {
      case: 'unknown field',
      body: JSON.stringify({ name: 'Ada Beispiel', vip: true }),
      invalidParam: { name: 'vip', code: 'INVALID_VALUE' },
    },
  ])('rejects invalid customers with validation problems: $case', async (row) => {
    const before = await listCustomers('?pageSize=100');

    const response = await postCustomer(row.body);

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual([row.invalidParam]);
    expect(await listCustomers('?pageSize=100')).toEqual(before);
  });
});

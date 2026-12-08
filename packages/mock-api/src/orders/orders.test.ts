import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderListItem, Page, Problem, type InvalidParam } from '@studio-cockpit/schema';
import { createServer } from '../node.ts';
import { applyTestState } from '../seed/demo-state.ts';
import { createExampleData } from '../seed/example-data.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

const OrderPage = Page(OrderListItem);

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

function firstOrder(): Order {
  const order = example.orders[0];
  if (order === undefined) {
    throw new Error('The example data has no order.');
  }
  return order;
}

async function listOrders(search = '') {
  const response = await fetch(`/api/orders${search}`);
  expect(response.status).toBe(200);
  return OrderPage.parse(await response.json());
}

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

async function readOrder(id: string): Promise<Order> {
  const response = await fetch(`/api/orders/${id}`);
  expect(response.status).toBe(200);
  return Order.parse(await response.json());
}

function patch(id: string, body: string) {
  return fetch(`/api/orders/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

describe('GET /api/orders', () => {
  it('lists the first page of orders with the defaults', async () => {
    const page = await listOrders();

    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(25);
    expect(page.totalItems).toBe(500);
    expect(page.totalPages).toBe(20);
    expect(page.items).toHaveLength(25);
    const times = page.items.map((item) => Date.parse(item.shootAt));
    expect(times).toEqual([...times].sort((left, right) => left - right));
  });

  it('joins the customer name to every order', async () => {
    const names = new Map(example.customers.map((customer) => [customer.id, customer.name]));

    const page = await listOrders('?pageSize=100');

    for (const item of page.items) {
      expect(item.customerName).toBe(names.get(item.customerId));
    }
  });

  it('returns every order once across all pages', async () => {
    const first = await listOrders('?sort=CUSTOMER_NAME&direction=DESC&pageSize=100');
    const ids = [...first.items.map((item) => item.id)];
    for (let number = 2; number <= first.totalPages; number += 1) {
      const page = await listOrders(
        `?sort=CUSTOMER_NAME&direction=DESC&pageSize=100&page=${number}`,
      );
      ids.push(...page.items.map((item) => item.id));
    }

    expect(first.totalPages).toBe(5);
    expect(new Set(ids).size).toBe(500);
    expect(ids).toHaveLength(500);
  });

  it('returns an empty page for a customer without orders', async () => {
    const page = await listOrders(`?customerId=${v7()}`);

    expect(page.items).toEqual([]);
    expect(page.totalItems).toBe(0);
    expect(page.totalPages).toBe(0);
  });

  it('combines the filters of the query', async () => {
    const order = firstOrder();
    const shootAt = encodeURIComponent(order.shootAt);

    const page = await listOrders(
      `?status=${order.status}&customerId=${order.customerId}&shootFrom=${shootAt}&shootTo=${shootAt}`,
    );

    expect(page.items.map((item) => item.id)).toContain(order.id);
    for (const item of page.items) {
      expect(item.status).toBe(order.status);
      expect(item.customerId).toBe(order.customerId);
      expect(item.shootAt).toBe(order.shootAt);
    }
  });

  it('returns no items behind the last page', async () => {
    const page = await listOrders('?page=21');

    expect(page.items).toEqual([]);
    expect(page.page).toBe(21);
    expect(page.totalItems).toBe(500);
    expect(page.totalPages).toBe(20);
  });

  it.each<{ search: string; invalidParam: InvalidParam }>([
    { search: 'page=0', invalidParam: { name: 'page', code: 'TOO_SMALL' } },
    { search: 'pageSize=101', invalidParam: { name: 'pageSize', code: 'TOO_LARGE' } },
    { search: 'sort=PRICE', invalidParam: { name: 'sort', code: 'INVALID_VALUE' } },
    { search: 'status=OPEN', invalidParam: { name: 'status', code: 'INVALID_VALUE' } },
    { search: 'customerId=abc', invalidParam: { name: 'customerId', code: 'INVALID_FORMAT' } },
    {
      search: 'shootFrom=2026-06-01T10:00:00',
      invalidParam: { name: 'shootFrom', code: 'INVALID_FORMAT' },
    },
    { search: `q=${'x'.repeat(101)}`, invalidParam: { name: 'q', code: 'TOO_LONG' } },
  ])(
    'rejects invalid list parameters with invalid params: $search',
    async ({ search, invalidParam }) => {
      const response = await fetch(`/api/orders?${search}`);

      expect(response.status).toBe(400);
      const problem = await readProblem(response);
      expect(problem.errorCode).toBe('VALIDATION_FAILED');
      expect(problem.invalidParams).toEqual([invalidParam]);
    },
  );

  it('rejects a repeated status', async () => {
    const response = await fetch('/api/orders?status=CONFIRMED&status=DELIVERED');

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.invalidParams).toEqual([{ name: 'status', code: 'INVALID_VALUE' }]);
  });
});

describe('GET /api/orders/{orderId}', () => {
  it('returns an order with the fields of its shoot type', async () => {
    for (const expected of example.orders.slice(0, 5)) {
      const order = await readOrder(expected.id);

      expect(order).toEqual(expected);
    }
  });

  it('answers not found for an unknown order', async () => {
    const response = await fetch(`/api/orders/${v7()}`);

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });

  it('answers not found for a malformed order id', async () => {
    const response = await fetch('/api/orders/abc');

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });
});

describe('PATCH /api/orders/{orderId}', () => {
  it('changes the given fields of an order', async () => {
    const before = firstOrder();
    const nextStatus = before.status === 'DELIVERED' ? 'CANCELLED' : 'DELIVERED';
    const fee = { amountMinor: before.fee.amountMinor + 12_345, currency: 'EUR' };
    const start = Date.now();

    const response = await patch(before.id, JSON.stringify({ status: nextStatus, fee }));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const after = await readOrder(before.id);
    expect(after).toEqual({ ...before, status: nextStatus, fee, updatedAt: after.updatedAt });
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
    expect(Date.parse(after.updatedAt)).toBeGreaterThanOrEqual(start);
    const listed = await listOrders(`?customerId=${before.customerId}&pageSize=100`);
    const item = listed.items.find((candidate) => candidate.id === before.id);
    expect(item?.status).toBe(nextStatus);
    expect(item?.fee).toEqual(fee);
  });

  it('keeps the order unchanged for an empty patch', async () => {
    const before = firstOrder();

    const response = await patch(before.id, '{}');

    expect(response.status).toBe(204);
    expect(await readOrder(before.id)).toEqual(before);
  });

  it.each([
    { case: 'unknown field', body: { color: 'red' }, name: 'color' },
    { case: 'unknown status', body: { status: 'OPEN' }, name: 'status' },
    { case: 'empty title', body: { title: '' }, name: 'title' },
    {
      case: 'fraction of minor units',
      body: { fee: { amountMinor: 100.5, currency: 'EUR' } },
      name: 'fee.amountMinor',
    },
  ])('rejects an invalid patch and keeps the order: $case', async ({ body, name }) => {
    const before = firstOrder();

    const response = await patch(before.id, JSON.stringify(body));

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams?.map((param) => param.name)).toEqual([name]);
    expect(await readOrder(before.id)).toEqual(before);
  });

  it('rejects a body that is not json', async () => {
    const before = firstOrder();

    const response = await patch(before.id, 'status=DELIVERED');

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.invalidParams).toEqual([{ name: '$', code: 'REQUIRED' }]);
    expect(await readOrder(before.id)).toEqual(before);
  });

  it.each([
    { case: 'unknown id', id: () => v7() },
    { case: 'malformed id', id: () => 'abc' },
  ])('answers not found when patching an unknown order: $case', async ({ id }) => {
    const response = await patch(id(), JSON.stringify({ status: 'DELIVERED' }));

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
    expect(await readOrder(firstOrder().id)).toEqual(firstOrder());
  });
});

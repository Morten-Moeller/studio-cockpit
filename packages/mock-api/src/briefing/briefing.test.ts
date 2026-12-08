import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { v4, v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BriefingDraft,
  Created,
  Customer,
  Order,
  OrderListItem,
  Page,
  Problem,
  TITLE_MAX,
  type BriefingDraftValues,
  type InvalidParam,
} from '@studio-cockpit/schema';
import { createServer } from '../node.ts';
import { applyTestState } from '../seed/demo-state.ts';
import { createExampleData } from '../seed/example-data.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

const DraftPage = Page(BriefingDraft);
const CustomerPage = Page(Customer);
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
  vi.useRealTimers();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function existingCustomer(): Customer {
  const customer = example.customers[0];
  if (customer === undefined) {
    throw new Error('The example data has no customer.');
  }
  return customer;
}

function completeWedding(): BriefingDraftValues {
  return {
    shootType: 'WEDDING',
    customer: { kind: 'EXISTING', customerId: existingCustomer().id },
    title: '  Hochzeit Beispiel ',
    shootAt: '2026-07-04T14:00:00+02:00',
    durationMinutes: 240,
    location: ' Gut Kaden ',
    fee: { amountMinor: 250_000, currency: 'EUR' },
    notes: ' Blumen am Eingang ',
    guestCount: 80,
    roomCount: 4,
  };
}

function freezeTime(iso: string): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

function putDraft(id: string, body: unknown) {
  return fetch(`/api/briefing-drafts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function createDraft(values: BriefingDraftValues, currentStep = 0): Promise<string> {
  const id = v7();
  const response = await putDraft(id, { revision: 0, currentStep, values });
  expect(response.status).toBe(201);
  return id;
}

function readDraftResponse(id: string) {
  return fetch(`/api/briefing-drafts/${id}`);
}

async function readDraft(id: string): Promise<BriefingDraft> {
  const response = await readDraftResponse(id);
  expect(response.status).toBe(200);
  return BriefingDraft.parse(await response.json());
}

async function listDrafts(search = '') {
  const response = await fetch(`/api/briefing-drafts${search}`);
  expect(response.status).toBe(200);
  return DraftPage.parse(await response.json());
}

function removeDraft(id: string) {
  return fetch(`/api/briefing-drafts/${id}`, { method: 'DELETE' });
}

function submit(id: string) {
  return fetch(`/api/briefing-drafts/${id}/submit`, { method: 'POST' });
}

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

async function countCustomers(): Promise<number> {
  const response = await fetch('/api/customers?pageSize=1');
  return CustomerPage.parse(await response.json()).totalItems;
}

async function countOrders(): Promise<number> {
  const response = await fetch('/api/orders?pageSize=1');
  return OrderPage.parse(await response.json()).totalItems;
}

async function readOrder(id: string): Promise<Order> {
  const response = await fetch(`/api/orders/${id}`);
  expect(response.status).toBe(200);
  return Order.parse(await response.json());
}

async function createTimedDrafts(times: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const time of times) {
    vi.setSystemTime(new Date(time));
    ids.push(await createDraft({ title: time }));
  }
  return ids;
}

describe('GET /api/briefing-drafts', () => {
  it('lists drafts by update time in both directions', async () => {
    freezeTime('2026-06-15T11:00:00.000Z');
    const ids = await createTimedDrafts([
      '2026-06-15T11:00:00.000Z',
      '2026-06-15T11:02:00.000Z',
      '2026-06-15T11:01:00.000Z',
    ]);
    const [first, second, third] = ids;

    const ascending = await listDrafts();
    const descending = await listDrafts('?direction=DESC');

    expect(ascending.page).toBe(1);
    expect(ascending.pageSize).toBe(25);
    expect(ascending.totalItems).toBe(3);
    expect(ascending.items.map((draft) => draft.id)).toEqual([first, third, second]);
    expect(descending.items.map((draft) => draft.id)).toEqual([second, third, first]);
  });

  it('breaks ties by id', async () => {
    freezeTime('2026-06-15T11:00:00.000Z');
    const ids = [v7(), v7(), v7()].sort();
    for (const id of [...ids].reverse()) {
      expect((await putDraft(id, { revision: 0, currentStep: 0, values: {} })).status).toBe(201);
    }

    const page = await listDrafts();

    expect(page.items.map((draft) => draft.id)).toEqual(ids);
  });

  it('returns the requested page', async () => {
    freezeTime('2026-06-15T11:00:00.000Z');
    const ids = await createTimedDrafts([
      '2026-06-15T11:00:00.000Z',
      '2026-06-15T11:01:00.000Z',
      '2026-06-15T11:02:00.000Z',
      '2026-06-15T11:03:00.000Z',
      '2026-06-15T11:04:00.000Z',
    ]);

    const page = await listDrafts('?page=2&pageSize=2');

    expect(page.items.map((draft) => draft.id)).toEqual(ids.slice(2, 4));
    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(2);
    expect(page.totalItems).toBe(5);
    expect(page.totalPages).toBe(3);
  });

  it.each<{ search: string; invalidParam: InvalidParam }>([
    { search: 'page=0', invalidParam: { name: 'page', code: 'TOO_SMALL' } },
    { search: 'pageSize=101', invalidParam: { name: 'pageSize', code: 'TOO_LARGE' } },
    { search: 'sort=TITLE', invalidParam: { name: 'sort', code: 'INVALID_VALUE' } },
    { search: 'direction=UP', invalidParam: { name: 'direction', code: 'INVALID_VALUE' } },
  ])('rejects invalid list queries: $search', async ({ search, invalidParam }) => {
    const response = await fetch(`/api/briefing-drafts?${search}`);

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual([invalidParam]);
  });
});

describe('PUT /api/briefing-drafts/{draftId}', () => {
  it('creates a draft with revision one', async () => {
    const id = v7();
    const values: BriefingDraftValues = { shootType: 'PORTRAIT', title: 'Bewerbung' };

    const response = await putDraft(id, { revision: 0, currentStep: 2, values });

    expect(response.status).toBe(201);
    expect(Created.parse(await response.json())).toEqual({ id });
    const draft = await readDraft(id);
    expect(draft.revision).toBe(1);
    expect(draft.currentStep).toBe(2);
    expect(draft.values).toEqual(values);
    expect(draft.createdAt).toBe(draft.updatedAt);
  });

  it('raises the revision with every accepted change', async () => {
    freezeTime('2026-06-15T11:00:00.000Z');
    const id = await createDraft({ shootType: 'PORTRAIT' });
    const before = await readDraft(id);
    vi.setSystemTime(new Date('2026-06-15T11:05:00.000Z'));

    const response = await putDraft(id, {
      revision: 1,
      currentStep: 1,
      values: { shootType: 'WEDDING' },
    });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const after = await readDraft(id);
    expect(after.revision).toBe(2);
    expect(after.values).toEqual({ shootType: 'WEDDING' });
    expect(after.createdAt).toBe(before.createdAt);
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
  });

  it.each([
    { case: 'stale revision', existing: true, revision: 1 },
    { case: 'revision zero for an existing draft', existing: true, revision: 0 },
    { case: 'revision for a missing draft', existing: false, revision: 3 },
  ])('answers a conflict for a stale revision: $case', async (row) => {
    let id = v7();
    if (row.existing) {
      id = await createDraft({ title: 'Erste Fassung' });
      expect(
        (await putDraft(id, { revision: 1, currentStep: 0, values: { title: 'Zweite' } })).status,
      ).toBe(204);
    }
    const before = row.existing ? await readDraft(id) : undefined;

    const response = await putDraft(id, {
      revision: row.revision,
      currentStep: 0,
      values: { title: 'Dritte' },
    });

    expect(response.status).toBe(409);
    expect((await readProblem(response)).errorCode).toBe('REVISION_CONFLICT');
    if (before === undefined) {
      expect((await readDraftResponse(id)).status).toBe(404);
    } else {
      expect(await readDraft(id)).toEqual(before);
    }
  });

  it.each([
    { case: 'unknown id', id: () => v7() },
    { case: 'malformed id', id: () => 'abc' },
  ])('answers not found for an unknown or malformed draft id: $case', async ({ id }) => {
    const response = await readDraftResponse(id());

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });

  it.each<{ case: string; id: () => string; body: unknown; invalidParams: InvalidParam[] }>([
    {
      case: 'body that is not json',
      id: v7,
      body: 'revision=0',
      invalidParams: [{ name: '$', code: 'REQUIRED' }],
    },
    {
      case: 'empty object',
      id: v7,
      body: {},
      invalidParams: [
        { name: 'revision', code: 'REQUIRED' },
        { name: 'currentStep', code: 'REQUIRED' },
        { name: 'values', code: 'REQUIRED' },
      ],
    },
    {
      case: 'step too large',
      id: v7,
      body: { revision: 0, currentStep: 11, values: {} },
      invalidParams: [{ name: 'currentStep', code: 'TOO_LARGE' }],
    },
    {
      case: 'title too long',
      id: v7,
      body: { revision: 0, currentStep: 0, values: { title: 'x'.repeat(TITLE_MAX + 1) } },
      invalidParams: [{ name: 'values.title', code: 'TOO_LONG' }],
    },
    {
      case: 'too many persons',
      id: v7,
      body: { revision: 0, currentStep: 0, values: { personCount: 21 } },
      invalidParams: [{ name: 'values.personCount', code: 'TOO_LARGE' }],
    },
    {
      case: 'time without offset',
      id: v7,
      body: { revision: 0, currentStep: 0, values: { shootAt: '2026-07-04T14:00:00' } },
      invalidParams: [{ name: 'values.shootAt', code: 'INVALID_FORMAT' }],
    },
    {
      case: 'unknown field',
      id: v7,
      body: { revision: 0, currentStep: 0, values: { color: 'blue' } },
      invalidParams: [{ name: 'values.color', code: 'INVALID_VALUE' }],
    },
    {
      case: 'malformed id',
      id: () => 'abc',
      body: { revision: 0, currentStep: 0, values: {} },
      invalidParams: [{ name: 'draftId', code: 'INVALID_FORMAT' }],
    },
    {
      case: 'uuidv4 id',
      id: v4,
      body: { revision: 0, currentStep: 0, values: {} },
      invalidParams: [{ name: 'draftId', code: 'INVALID_FORMAT' }],
    },
  ])('rejects invalid drafts with validation problems: $case', async (row) => {
    const response = await putDraft(row.id(), row.body);

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual(row.invalidParams);
  });

  it('leaves the store unchanged after a rejected write', async () => {
    const id = await createDraft({ title: 'Bleibt' });
    const before = await listDrafts();

    await putDraft(id, { revision: 1, currentStep: 0, values: { personCount: 21 } });
    await putDraft(id, 'kein json');
    await putDraft(v7(), { revision: 0, currentStep: 11, values: {} });

    expect(await listDrafts()).toEqual(before);
  });

  it('accepts incomplete values', async () => {
    const id = v7();

    const response = await putDraft(id, {
      revision: 0,
      currentStep: 0,
      values: { shootType: 'EVENT' },
    });

    expect(response.status).toBe(201);
    expect((await readDraft(id)).values).toEqual({ shootType: 'EVENT' });
  });
});

describe('DELETE /api/briefing-drafts/{draftId}', () => {
  it('removes a draft', async () => {
    const kept = await createDraft({ title: 'Bleibt' });
    const removed = await createDraft({ title: 'Geht' });

    const response = await removeDraft(removed);

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect((await readDraftResponse(removed)).status).toBe(404);
    expect((await listDrafts()).items.map((draft) => draft.id)).toEqual([kept]);
  });

  it.each([
    { case: 'removed id', removeFirst: true, id: () => v7() },
    { case: 'unknown id', removeFirst: false, id: () => v7() },
    { case: 'malformed id', removeFirst: false, id: () => 'abc' },
  ])('answers not found for a removed, unknown or malformed draft id: $case', async (row) => {
    const id = row.removeFirst ? await createDraft({}) : row.id();
    if (row.removeFirst) {
      expect((await removeDraft(id)).status).toBe(204);
    }

    const response = await removeDraft(id);

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
  });
});

describe('POST /api/briefing-drafts/{draftId}/submit', () => {
  it('submits a draft with an existing customer', async () => {
    const customers = await countCustomers();
    const id = await createDraft(completeWedding(), 4);

    const response = await submit(id);

    expect(response.status).toBe(201);
    const created = Created.parse(await response.json());
    const order = await readOrder(created.id);
    expect(order).toMatchObject({
      status: 'REQUESTED',
      shootType: 'WEDDING',
      guestCount: 80,
      customerId: existingCustomer().id,
      title: 'Hochzeit Beispiel',
      shootAt: '2026-07-04T14:00:00+02:00',
      durationMinutes: 240,
      location: 'Gut Kaden',
      fee: { amountMinor: 250_000, currency: 'EUR' },
      notes: 'Blumen am Eingang',
    });
    expect(order.createdAt).toBe(order.updatedAt);
    expect((await readDraftResponse(id)).status).toBe(404);
    expect(await countCustomers()).toBe(customers);
  });

  it('submits a draft with a new customer', async () => {
    const customers = await countCustomers();
    const id = await createDraft({
      ...completeWedding(),
      customer: { kind: 'NEW', name: ' Ada Beispiel ', email: 'ada@example.com', phone: '' },
    });

    const response = await submit(id);

    expect(response.status).toBe(201);
    const order = await readOrder(Created.parse(await response.json()).id);
    expect(await countCustomers()).toBe(customers + 1);
    const customerResponse = await fetch(`/api/customers/${order.customerId}`);
    expect(customerResponse.status).toBe(200);
    const customer = Customer.parse(await customerResponse.json());
    expect(customer).toMatchObject({ name: 'Ada Beispiel', email: 'ada@example.com' });
    expect(customer.phone).toBeUndefined();
  });

  it('ignores values of another shoot type', async () => {
    const id = await createDraft({ ...completeWedding(), personCount: 3, eventName: 'Fest' });

    const response = await submit(id);

    expect(response.status).toBe(201);
    const order = await readOrder(Created.parse(await response.json()).id);
    expect(order).not.toHaveProperty('roomCount');
    expect(order).not.toHaveProperty('personCount');
    expect(order).not.toHaveProperty('eventName');
  });

  it('treats empty notes as not given', async () => {
    const id = await createDraft({ ...completeWedding(), notes: '' });

    const response = await submit(id);

    expect(response.status).toBe(201);
    const order = await readOrder(Created.parse(await response.json()).id);
    expect(order).not.toHaveProperty('notes');
  });

  it.each<{ case: string; values: () => BriefingDraftValues; invalidParam: InvalidParam }>([
    {
      case: 'empty draft',
      values: () => ({}),
      invalidParam: { name: 'shootType', code: 'REQUIRED' },
    },
    {
      case: 'wedding without guests',
      values: () => ({ ...completeWedding(), guestCount: undefined }),
      invalidParam: { name: 'guestCount', code: 'REQUIRED' },
    },
    {
      case: 'event without attendees',
      values: () => ({
        ...completeWedding(),
        shootType: 'EVENT',
        eventName: 'Sommerfest',
        attendeeCount: 0,
      }),
      invalidParam: { name: 'attendeeCount', code: 'TOO_SMALL' },
    },
    {
      case: 'new customer without name',
      values: () => ({ ...completeWedding(), customer: { kind: 'NEW', email: '' } }),
      invalidParam: { name: 'customer.name', code: 'REQUIRED' },
    },
    {
      case: 'short duration',
      values: () => ({ ...completeWedding(), durationMinutes: 10 }),
      invalidParam: { name: 'durationMinutes', code: 'TOO_SMALL' },
    },
    {
      case: 'unknown existing customer',
      values: () => ({ ...completeWedding(), customer: { kind: 'EXISTING', customerId: v7() } }),
      invalidParam: { name: 'customer.customerId', code: 'INVALID_VALUE' },
    },
  ])('rejects incomplete drafts with validation problems: $case', async (row) => {
    const id = await createDraft(row.values());

    const response = await submit(id);

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual([row.invalidParam]);
  });

  it('writes nothing after a rejected submit', async () => {
    const id = await createDraft({
      ...completeWedding(),
      customer: { kind: 'EXISTING', customerId: v7() },
    });
    const draft = await readDraft(id);
    const customers = await countCustomers();
    const orders = await countOrders();

    expect((await submit(id)).status).toBe(400);

    expect(await readDraft(id)).toEqual(draft);
    expect(await countCustomers()).toBe(customers);
    expect(await countOrders()).toBe(orders);
  });

  it.each([
    { case: 'unknown id', id: () => v7() },
    { case: 'malformed id', id: () => 'abc' },
  ])('answers not found for an unknown or malformed draft id: $case', async ({ id }) => {
    const orders = await countOrders();

    const response = await submit(id());

    expect(response.status).toBe(404);
    expect((await readProblem(response)).errorCode).toBe('NOT_FOUND');
    expect(await countOrders()).toBe(orders);
  });
});

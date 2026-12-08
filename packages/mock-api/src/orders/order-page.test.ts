import { describe, expect, it } from 'vitest';
import {
  OrderListQuery,
  OrderStatus,
  type OrderListItem,
  type OrderSort,
  type SortDirection,
} from '@studio-cockpit/schema';
import { buildCustomer, buildOrder } from '../seed/builders.ts';
import { createExampleData } from '../seed/example-data.ts';
import { OrderWithoutCustomer, selectOrderPage } from './order-page.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

function query(input: Record<string, unknown> = {}): OrderListQuery {
  return OrderListQuery.parse(input);
}

function keyOf(sort: OrderSort, item: OrderListItem): number | string {
  switch (sort) {
    case 'SHOOT_AT':
      return Date.parse(item.shootAt);
    case 'CREATED_AT':
      return Date.parse(item.createdAt);
    case 'TITLE':
      return item.title;
    case 'CUSTOMER_NAME':
      return item.customerName;
    case 'FEE':
      return item.fee.amountMinor;
    case 'STATUS':
      return OrderStatus.options.indexOf(item.status);
  }
}

function compareKeys(left: number | string, right: number | string): number {
  if (typeof left === 'string' && typeof right === 'string') {
    return left.localeCompare(right, 'de');
  }
  return Number(left) - Number(right);
}

const SORT_CASES = OrderListQuery.shape.sort
  .unwrap()
  .options.flatMap((sort) =>
    (['ASC', 'DESC'] as SortDirection[]).map((direction) => ({ sort, direction })),
  );

describe('selectOrderPage', () => {
  it.each(SORT_CASES)(
    'sorts by every key in both directions: $sort $direction',
    ({ sort, direction }) => {
      const page = selectOrderPage(
        example.orders,
        example.customers,
        query({ sort, direction, pageSize: 100, page: 1 }),
      );
      const all = [1, 2, 3, 4, 5].flatMap(
        (number) =>
          selectOrderPage(
            example.orders,
            example.customers,
            query({ sort, direction, pageSize: 100, page: number }),
          ).items,
      );

      expect(page.totalItems).toBe(500);
      expect(all).toHaveLength(500);
      const sign = direction === 'ASC' ? 1 : -1;
      for (let index = 1; index < all.length; index += 1) {
        const previous = all[index - 1] as OrderListItem;
        const current = all[index] as OrderListItem;
        const order = sign * compareKeys(keyOf(sort, previous), keyOf(sort, current));
        expect(order).toBeLessThanOrEqual(0);
        if (order === 0) {
          expect(previous.id < current.id).toBe(true);
        }
      }
    },
  );

  it('breaks ties by id', () => {
    const customer = buildCustomer();
    const fee = { amountMinor: 50_000, currency: 'EUR' as const };
    const orders = [
      buildOrder({ customerId: customer.id, fee }),
      buildOrder({ customerId: customer.id, fee }),
      buildOrder({ customerId: customer.id, fee }),
    ];
    const ids = orders.map((order) => order.id).sort();

    for (const direction of ['ASC', 'DESC']) {
      const page = selectOrderPage(
        [...orders].reverse(),
        [customer],
        query({ sort: 'FEE', direction }),
      );

      expect(page.items.map((item) => item.id)).toEqual(ids);
    }
  });

  it('filters by status', () => {
    const page = selectOrderPage(
      example.orders,
      example.customers,
      query({ status: 'CANCELLED', pageSize: 100 }),
    );

    const expected = example.orders.filter((order) => order.status === 'CANCELLED');
    expect(page.totalItems).toBe(expected.length);
    expect(page.items.every((item) => item.status === 'CANCELLED')).toBe(true);
  });

  it('filters by customer', () => {
    const customer = example.customers[0];
    if (customer === undefined) {
      throw new Error('The example data has no customer.');
    }

    const page = selectOrderPage(
      example.orders,
      example.customers,
      query({ customerId: customer.id, pageSize: 100 }),
    );

    const expected = example.orders.filter((order) => order.customerId === customer.id);
    expect(page.totalItems).toBe(expected.length);
    expect(page.totalItems).toBeGreaterThan(0);
    expect(page.items.every((item) => item.customerId === customer.id)).toBe(true);
  });

  it('returns an empty page for a customer without orders', () => {
    const customer = buildCustomer();

    const page = selectOrderPage(
      example.orders,
      [...example.customers, customer],
      query({ customerId: customer.id }),
    );

    expect(page).toEqual({ items: [], page: 1, pageSize: 25, totalItems: 0, totalPages: 0 });
  });

  it('filters by shoot time with both bounds included', () => {
    const customer = buildCustomer();
    const orders = [
      buildOrder({ customerId: customer.id, shootAt: '2026-05-31T21:59:59.999Z' }),
      buildOrder({ customerId: customer.id, shootAt: '2026-05-31T22:00:00.000Z' }),
      buildOrder({ customerId: customer.id, shootAt: '2026-06-10T12:00:00.000Z' }),
      buildOrder({ customerId: customer.id, shootAt: '2026-06-30T21:59:59.999Z' }),
      buildOrder({ customerId: customer.id, shootAt: '2026-06-30T22:00:00.000Z' }),
    ];

    const page = selectOrderPage(
      orders,
      [customer],
      query({ shootFrom: '2026-05-31T22:00:00.000Z', shootTo: '2026-06-30T21:59:59.999Z' }),
    );

    expect(page.items.map((item) => item.id)).toEqual(
      [orders[1], orders[2], orders[3]].map((order) => order?.id),
    );
  });

  it('compares shoot times with different offsets', () => {
    const customer = buildCustomer();
    const order = buildOrder({ customerId: customer.id, shootAt: '2026-05-31T22:00:00Z' });

    const from = selectOrderPage(
      [order],
      [customer],
      query({ shootFrom: '2026-06-01T00:00:00+02:00' }),
    );
    const to = selectOrderPage(
      [order],
      [customer],
      query({ shootTo: '2026-06-01T00:00:00+02:00' }),
    );

    expect(from.totalItems).toBe(1);
    expect(to.totalItems).toBe(1);
  });

  it('returns an empty page when the start is after the end', () => {
    const page = selectOrderPage(
      example.orders,
      example.customers,
      query({ shootFrom: '2026-07-01T00:00:00Z', shootTo: '2026-06-01T00:00:00Z' }),
    );

    expect(page.items).toEqual([]);
    expect(page.totalItems).toBe(0);
    expect(page.totalPages).toBe(0);
  });

  it.each([
    { field: 'title', search: '  BEWERBUNG ', hit: 0 },
    { field: 'customerName', search: 'grünwald', hit: 1 },
    { field: 'location', search: 'KIEL', hit: 2 },
  ])('searches title, customer name and location ignoring case: $field', ({ search, hit }) => {
    const customer = buildCustomer({ name: 'Atelier Grünwald' });
    const other = buildCustomer({ name: 'Paul Muster' });
    const orders = [
      buildOrder({ customerId: other.id, title: 'Bewerbungsfotos', location: 'Hamburg' }),
      buildOrder({ customerId: customer.id, title: 'Porträt', location: 'Hamburg' }),
      buildOrder({ customerId: other.id, title: 'Porträt', location: 'Hafen Kiel' }),
      buildOrder({ customerId: other.id, title: 'Porträt', location: 'Hamburg' }),
    ];

    const page = selectOrderPage(orders, [customer, other], query({ q: search }));

    expect(page.items.map((item) => item.id)).toEqual([orders[hit]?.id]);
  });

  it('does not filter with an empty search', () => {
    const page = selectOrderPage(example.orders, example.customers, query({ q: '   ' }));

    expect(page.totalItems).toBe(500);
  });

  it('combines all filters', () => {
    const customer = buildCustomer({ name: 'Studio Nord' });
    const other = buildCustomer({ name: 'Studio Süd' });
    const shootAt = '2026-06-10T10:00:00.000Z';
    const hit = buildOrder({
      customerId: customer.id,
      status: 'CONFIRMED',
      shootAt,
      title: 'Hochzeit Meyer',
    });
    const orders = [
      hit,
      buildOrder({ customerId: other.id, status: 'CONFIRMED', shootAt, title: 'Hochzeit Meyer' }),
      buildOrder({
        customerId: customer.id,
        status: 'REQUESTED',
        shootAt,
        title: 'Hochzeit Meyer',
      }),
      buildOrder({
        customerId: customer.id,
        status: 'CONFIRMED',
        shootAt: '2026-07-10T10:00:00.000Z',
        title: 'Hochzeit Meyer',
      }),
      buildOrder({ customerId: customer.id, status: 'CONFIRMED', shootAt, title: 'Porträt' }),
    ];

    const page = selectOrderPage(
      orders,
      [customer, other],
      query({
        q: 'meyer',
        status: 'CONFIRMED',
        customerId: customer.id,
        shootFrom: '2026-06-01T00:00:00Z',
        shootTo: '2026-06-30T00:00:00Z',
      }),
    );

    expect(page.items.map((item) => item.id)).toEqual([hit.id]);
    expect(page.totalItems).toBe(1);
  });

  it('fails for an order without its customer', () => {
    expect(() => selectOrderPage([buildOrder()], [], query())).toThrow(OrderWithoutCustomer);
  });
});

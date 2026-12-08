import { describe, expect, it } from 'vitest';
import { Customer, Note, Order, OrderStatus, ShootType } from '@studio-cockpit/schema';
import { createExampleData } from './example-data.ts';

const DAY = 24 * 60 * 60 * 1000;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const NOWS = [
  new Date('2026-12-08T09:15:42.123Z'),
  new Date('2026-01-01T00:00:00.000Z'),
  new Date('2027-06-30T23:59:59.999Z'),
  new Date('2026-03-29T01:30:00.000Z'),
];

describe.each(NOWS)('example data at %s', (now) => {
  const data = createExampleData({ now });
  const nowMs = now.getTime();
  const records = [...data.customers, ...data.orders, ...data.notes];

  it('creates the same example data for the same time', () => {
    expect(createExampleData({ now: new Date(nowMs) })).toEqual(data);
  });

  it('creates 60 customers, 500 orders and 5 notes', () => {
    expect(data.customers).toHaveLength(60);
    expect(data.orders).toHaveLength(500);
    expect(data.notes).toHaveLength(5);
  });

  it('accepts every record with its schema', () => {
    for (const customer of data.customers) {
      expect(Customer.parse(customer)).toEqual(customer);
    }
    for (const order of data.orders) {
      expect(Order.parse(order)).toEqual(order);
    }
    for (const note of data.notes) {
      expect(Note.parse(note)).toEqual(note);
    }
  });

  it('uses unique UUIDv7 ids', () => {
    const ids = records.map((record) => record.id);
    for (const id of ids) {
      expect(id).toMatch(UUID_V7);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps createdAt before updatedAt before now', () => {
    for (const record of records) {
      const createdMs = Date.parse(record.createdAt);
      const updatedMs = Date.parse(record.updatedAt);
      expect(createdMs).toBeLessThanOrEqual(updatedMs);
      expect(updatedMs).toBeLessThanOrEqual(nowMs);
    }
  });

  it('covers every shoot type and every order status', () => {
    for (const shootType of ShootType.options) {
      const count = data.orders.filter((order) => order.shootType === shootType).length;
      expect(count, shootType).toBeGreaterThanOrEqual(50);
    }
    for (const status of OrderStatus.options) {
      const count = data.orders.filter((order) => order.status === status).length;
      expect(count, status).toBeGreaterThanOrEqual(1);
    }
  });

  it('links every order to a customer and every customer to an order', () => {
    const customerIds = new Set(data.customers.map((customer) => customer.id));
    const orderedIds = new Set(data.orders.map((order) => order.customerId));
    for (const order of data.orders) {
      expect(customerIds.has(order.customerId)).toBe(true);
    }
    for (const customerId of customerIds) {
      expect(orderedIds.has(customerId)).toBe(true);
    }
  });

  it('matches the status to the shoot time', () => {
    for (const order of data.orders) {
      const shootMs = Date.parse(order.shootAt);
      if (shootMs < nowMs - 14 * DAY) {
        expect(['DELIVERED', 'CANCELLED']).toContain(order.status);
      }
      if (shootMs > nowMs) {
        expect(['REQUESTED', 'CONFIRMED', 'CANCELLED']).toContain(order.status);
      }
    }
  });

  it('plans at least five orders in the next seven days', () => {
    const upcoming = data.orders.filter((order) => {
      const shootMs = Date.parse(order.shootAt);
      return (
        (order.status === 'REQUESTED' || order.status === 'CONFIRMED') &&
        shootMs > nowMs &&
        shootMs <= nowMs + 7 * DAY
      );
    });
    expect(upcoming.length).toBeGreaterThanOrEqual(5);
  });

  it('uses only example domains and no phone numbers', () => {
    for (const customer of data.customers) {
      expect(customer.email).toMatch(/@example\.(com|org)$/);
      expect(customer).not.toHaveProperty('phone');
    }
  });
});

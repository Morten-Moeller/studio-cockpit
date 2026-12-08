import { v7 } from 'uuid';
import type { Customer, Note, Order, OrderStatus, ShootType } from '@studio-cockpit/schema';
import {
  COMPANY_NAMES,
  EVENT_NAMES,
  FIRST_NAMES,
  LAST_NAMES,
  LOCATIONS,
  NOTE_TEXTS,
  ORDER_NOTES,
  TITLES,
} from './fictional-names.ts';

export const EXAMPLE_PERSON_COUNT = 40;
export const EXAMPLE_COMPANY_COUNT = 20;
export const EXAMPLE_ORDER_COUNT = 500;
export const EXAMPLE_NOTE_COUNT = 5;

const SEED = 0x5eed2026;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SETTLED_AFTER_DAYS = 14;
const UPCOMING_ORDER_COUNT = 8;
const IN_PROGRESS_ORDER_COUNT = 4;
const CANCELLED_ORDER_INDEX = UPCOMING_ORDER_COUNT + IN_PROGRESS_ORDER_COUNT;

const SHOOT_TYPES: readonly ShootType[] = [
  'PORTRAIT',
  'WEDDING',
  'EVENT',
  'PRODUCT',
  'REAL_ESTATE',
];

export interface ExampleData {
  customers: Customer[];
  orders: Order[];
  notes: Note[];
}

export type Random = () => number;

export function createSeededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function integerBetween(random: Random, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

function pick<Item>(random: Random, items: readonly Item[]): Item {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error('The list to pick from is empty.');
  }
  return item;
}

function shuffled<Item>(random: Random, items: readonly Item[]): Item[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const current = result[index] as Item;
    result[index] = result[other] as Item;
    result[other] = current;
  }
  return result;
}

function createId(random: Random, msecs: number): string {
  const bytes = new Uint8Array(16);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(random() * 256);
  }
  return v7({ msecs, random: bytes });
}

function toEmailPart(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}

function timeBetween(random: Random, from: number, to: number): number {
  return from + Math.floor(random() * (to - from));
}

function createCustomers(random: Random, nowMs: number): Customer[] {
  const companies = shuffled(random, COMPANY_NAMES).slice(0, EXAMPLE_COMPANY_COUNT);
  const customers: Customer[] = [];
  for (let index = 0; index < EXAMPLE_PERSON_COUNT + EXAMPLE_COMPANY_COUNT; index += 1) {
    const company = companies[index - EXAMPLE_PERSON_COUNT];
    let name: string;
    let email: string;
    if (company === undefined) {
      const firstName = pick(random, FIRST_NAMES);
      const lastName = pick(random, LAST_NAMES);
      name = `${firstName} ${lastName}`;
      email = `${toEmailPart(firstName)}.${toEmailPart(lastName)}@example.com`;
    } else {
      name = company;
      email = `${toEmailPart(company)}@example.org`;
    }
    const createdMs =
      nowMs - integerBetween(random, 30, 500) * DAY - integerBetween(random, 0, DAY);
    const updatedMs = timeBetween(random, createdMs, nowMs);
    customers.push({
      id: createId(random, createdMs),
      name,
      email,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    });
  }
  return customers;
}

function shootDayOffset(random: Random, index: number): number {
  if (index < UPCOMING_ORDER_COUNT) {
    return integerBetween(random, 1, 6);
  }
  if (index < CANCELLED_ORDER_INDEX) {
    return integerBetween(random, -10, -2);
  }
  if (index === CANCELLED_ORDER_INDEX) {
    return integerBetween(random, -60, -20);
  }
  return integerBetween(random, -365, 120);
}

function orderStatus(random: Random, index: number, shootMs: number, nowMs: number): OrderStatus {
  if (index < UPCOMING_ORDER_COUNT) {
    return index % 2 === 0 ? 'REQUESTED' : 'CONFIRMED';
  }
  if (index < CANCELLED_ORDER_INDEX) {
    return 'IN_PROGRESS';
  }
  if (index === CANCELLED_ORDER_INDEX) {
    return 'CANCELLED';
  }
  const roll = random();
  if (shootMs > nowMs) {
    return roll < 0.55 ? 'CONFIRMED' : roll < 0.9 ? 'REQUESTED' : 'CANCELLED';
  }
  if (shootMs < nowMs - SETTLED_AFTER_DAYS * DAY) {
    return roll < 0.9 ? 'DELIVERED' : 'CANCELLED';
  }
  return roll < 0.5 ? 'IN_PROGRESS' : roll < 0.9 ? 'DELIVERED' : 'CANCELLED';
}

function shootTypeFields(random: Random, shootType: ShootType) {
  switch (shootType) {
    case 'PORTRAIT':
      return {
        shootType,
        personCount: integerBetween(random, 1, 6),
        durationMinutes: integerBetween(random, 2, 6) * 30,
        feeEuros: integerBetween(random, 150, 600),
      } as const;
    case 'WEDDING':
      return {
        shootType,
        guestCount: integerBetween(random, 30, 180),
        durationMinutes: integerBetween(random, 8, 24) * 30,
        feeEuros: integerBetween(random, 1500, 4500),
      } as const;
    case 'EVENT':
      return {
        shootType,
        eventName: pick(random, EVENT_NAMES),
        attendeeCount: integerBetween(random, 50, 800),
        durationMinutes: integerBetween(random, 4, 16) * 30,
        feeEuros: integerBetween(random, 600, 2500),
      } as const;
    case 'PRODUCT':
      return {
        shootType,
        productCount: integerBetween(random, 5, 120),
        durationMinutes: integerBetween(random, 4, 16) * 30,
        feeEuros: integerBetween(random, 400, 2000),
      } as const;
    case 'REAL_ESTATE':
      return {
        shootType,
        roomCount: integerBetween(random, 2, 12),
        durationMinutes: integerBetween(random, 2, 6) * 30,
        feeEuros: integerBetween(random, 250, 900),
      } as const;
  }
}

function createOrders(random: Random, nowMs: number, customers: Customer[]): Order[] {
  const startOfToday = Math.floor(nowMs / DAY) * DAY;
  const orders: Order[] = [];
  for (let index = 0; index < EXAMPLE_ORDER_COUNT; index += 1) {
    const shootType = SHOOT_TYPES[index % SHOOT_TYPES.length] as ShootType;
    const customer = customers[index] ?? pick(random, customers);
    const shootMs =
      startOfToday +
      shootDayOffset(random, index) * DAY +
      integerBetween(random, 7, 16) * HOUR +
      integerBetween(random, 0, 1) * 30 * MINUTE;
    const status = orderStatus(random, index, shootMs, nowMs);
    const customerCreatedMs = Date.parse(customer.createdAt);
    const bookedMs =
      shootMs - integerBetween(random, 7, 180) * DAY - integerBetween(random, 0, DAY);
    const createdMs = Math.min(Math.max(bookedMs, customerCreatedMs), nowMs);
    const updatedMs = timeBetween(random, createdMs, nowMs);
    const { feeEuros, ...fields } = shootTypeFields(random, shootType);
    const hasNotes = random() < 0.2;
    orders.push({
      ...fields,
      id: createId(random, createdMs),
      customerId: customer.id,
      status,
      title: pick(random, TITLES[shootType]),
      shootAt: new Date(shootMs).toISOString(),
      location: pick(random, LOCATIONS),
      fee: { amountMinor: feeEuros * 100, currency: 'EUR' },
      ...(hasNotes ? { notes: pick(random, ORDER_NOTES) } : {}),
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    });
  }
  return orders;
}

function createNotes(random: Random, nowMs: number): Note[] {
  return NOTE_TEXTS.slice(0, EXAMPLE_NOTE_COUNT).map((text) => {
    const createdMs = nowMs - integerBetween(random, 1, 30) * DAY - integerBetween(random, 0, DAY);
    const updatedMs = timeBetween(random, createdMs, nowMs);
    return {
      id: createId(random, createdMs),
      text,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    };
  });
}

export function createExampleData({ now }: { now: Date }): ExampleData {
  const nowMs = now.getTime();
  const random = createSeededRandom(SEED);
  const customers = createCustomers(random, nowMs);
  const orders = createOrders(random, nowMs, customers);
  const notes = createNotes(random, nowMs);
  return { customers, orders, notes };
}

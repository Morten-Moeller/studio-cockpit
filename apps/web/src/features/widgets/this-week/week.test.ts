import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { OrderListItem, OrderStatus } from '@studio-cockpit/schema';
import { buildOrder } from '@studio-cockpit/mock-api/node';
import { dayKey, groupByDay, startOfMinute, weekOf } from './week.ts';

const originalTimeZone = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'Europe/Berlin';
});

afterAll(() => {
  if (originalTimeZone === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTimeZone;
  }
});

function listItem(shootAt: string, status: OrderStatus = 'CONFIRMED', id?: string): OrderListItem {
  return {
    ...buildOrder({ shootAt, status, ...(id === undefined ? {} : { id }) }),
    customerName: 'Erika Beispiel',
  };
}

describe('weekOf', () => {
  it.each([
    {
      name: 'wednesday',
      now: '2026-06-17T10:00:00+02:00',
      start: '2026-06-15T00:00:00.000+02:00',
      end: '2026-06-21T23:59:59.999+02:00',
      first: '2026-06-15',
      last: '2026-06-21',
    },
    {
      name: 'monday 00:00',
      now: '2026-06-15T00:00:00+02:00',
      start: '2026-06-15T00:00:00.000+02:00',
      end: '2026-06-21T23:59:59.999+02:00',
      first: '2026-06-15',
      last: '2026-06-21',
    },
    {
      name: 'sunday 23:59:59.999',
      now: '2026-06-21T23:59:59.999+02:00',
      start: '2026-06-15T00:00:00.000+02:00',
      end: '2026-06-21T23:59:59.999+02:00',
      first: '2026-06-15',
      last: '2026-06-21',
    },
    {
      name: 'week with the start of summer time',
      now: '2026-03-25T12:00:00+01:00',
      start: '2026-03-23T00:00:00.000+01:00',
      end: '2026-03-29T23:59:59.999+02:00',
      first: '2026-03-23',
      last: '2026-03-29',
    },
    {
      name: 'week with the end of summer time',
      now: '2026-10-25T12:00:00+01:00',
      start: '2026-10-19T00:00:00.000+02:00',
      end: '2026-10-25T23:59:59.999+01:00',
      first: '2026-10-19',
      last: '2026-10-25',
    },
  ])(
    'starts the week on monday in the local time zone: $name',
    ({ now, start, end, first, last }) => {
      const week = weekOf(new Date(now));

      expect(week.start).toBe(start);
      expect(week.end).toBe(end);
      expect(week.days).toHaveLength(7);
      expect(week.days[0]).toBe(first);
      expect(week.days[6]).toBe(last);
    },
  );

  it('lists the seven calendar days of a week with a change of the time', () => {
    expect(weekOf(new Date('2026-03-29T12:00:00+02:00')).days).toEqual([
      '2026-03-23',
      '2026-03-24',
      '2026-03-25',
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
    ]);
  });
});

describe('dayKey', () => {
  it.each([
    { timestamp: '2026-06-17T21:30:00Z', expected: '2026-06-17' },
    { timestamp: '2026-06-17T22:30:00Z', expected: '2026-06-18' },
    { timestamp: '2026-06-17T23:30:00+02:00', expected: '2026-06-17' },
    { timestamp: '2026-06-14T22:00:00Z', expected: '2026-06-15' },
  ])('assigns an order to the local calendar day: $timestamp', ({ timestamp, expected }) => {
    expect(dayKey(timestamp)).toBe(expected);
  });
});

describe('groupByDay', () => {
  it('groups the orders of the week into seven days without cancelled orders', () => {
    const week = weekOf(new Date('2026-06-17T10:00:00+02:00'));
    const late = listItem('2026-06-17T23:30:00+02:00');
    const early = listItem('2026-06-17T08:00:00+02:00', 'DELIVERED');
    const sameTimeB = listItem('2026-06-15T09:00:00+02:00', 'REQUESTED', 'b');
    const sameTimeA = listItem('2026-06-15T09:00:00+02:00', 'IN_PROGRESS', 'a');
    const cancelled = listItem('2026-06-18T10:00:00+02:00', 'CANCELLED');
    const sunday = listItem('2026-06-21T23:59:00+02:00');

    const days = groupByDay([late, cancelled, sunday, sameTimeB, early, sameTimeA], week);

    expect(days.map((day) => day.day)).toEqual(week.days);
    expect(days.map((day) => day.items)).toEqual([
      [sameTimeA, sameTimeB],
      [],
      [early, late],
      [],
      [],
      [],
      [sunday],
    ]);
  });
});

describe('startOfMinute', () => {
  it('drops seconds and milliseconds', () => {
    expect(startOfMinute(new Date('2026-06-17T08:05:42.123Z')).toISOString()).toBe(
      '2026-06-17T08:05:00.000Z',
    );
  });
});

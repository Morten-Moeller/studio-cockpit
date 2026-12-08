import { describe, expect, it } from 'vitest';
import type { OrderListItem, OrderStatus, Page } from '@studio-cockpit/schema';
import { buildOrder } from '@studio-cockpit/mock-api/node';
import {
  UPCOMING_LIMIT,
  allOrdersPath,
  selectUpcomingOrders,
  startOfMinute,
  upcomingQuery,
} from './upcomingOrders.ts';

function listItem(shootAt: string, status: OrderStatus, id?: string): OrderListItem {
  return {
    ...buildOrder({ shootAt, status, ...(id === undefined ? {} : { id }) }),
    customerName: 'Erika Beispiel',
  };
}

function page(items: OrderListItem[]): Page<OrderListItem> {
  return { items, page: 1, pageSize: UPCOMING_LIMIT, totalItems: items.length, totalPages: 1 };
}

function hours(count: number, status: OrderStatus, offset = 0): OrderListItem[] {
  return Array.from({ length: count }, (_, index) =>
    listItem(`2026-06-${String(17 + index).padStart(2, '0')}T${10 + offset}:00:00Z`, status),
  );
}

const confirmedLate = listItem('2026-06-18T10:00:00Z', 'CONFIRMED');
const requestedEarly = listItem('2026-06-17T12:00:00Z', 'REQUESTED');
const confirmedEarly = listItem('2026-06-17T11:00:00Z', 'CONFIRMED');
const sameTimeB = listItem('2026-06-19T09:00:00Z', 'CONFIRMED', 'b');
const sameTimeA = listItem('2026-06-19T09:00:00Z', 'REQUESTED', 'a');
const manyConfirmed = hours(5, 'CONFIRMED');
const manyRequested = hours(5, 'REQUESTED', 1);

describe('selectUpcomingOrders', () => {
  it.each([
    { name: 'both empty', pages: [page([]), page([])], expected: [] },
    {
      name: 'only one status',
      pages: [page([confirmedEarly, confirmedLate]), page([])],
      expected: [confirmedEarly, confirmedLate],
    },
    {
      name: 'both statuses',
      pages: [page([confirmedEarly, confirmedLate]), page([requestedEarly])],
      expected: [confirmedEarly, requestedEarly, confirmedLate],
    },
    {
      name: 'same shoot time',
      pages: [page([sameTimeB]), page([sameTimeA])],
      expected: [sameTimeA, sameTimeB],
    },
    {
      name: 'more than five per status',
      pages: [page(manyConfirmed), page(manyRequested)],
      expected: [
        manyConfirmed[0],
        manyRequested[0],
        manyConfirmed[1],
        manyRequested[1],
        manyConfirmed[2],
      ],
    },
  ])('merges both statuses in the order of the shoot time: $name', ({ pages, expected }) => {
    expect(selectUpcomingOrders(pages, UPCOMING_LIMIT)).toEqual(expected);
  });

  it('limits the result to five orders', () => {
    const result = selectUpcomingOrders([page(manyConfirmed), page(manyRequested)], UPCOMING_LIMIT);

    expect(result).toHaveLength(5);
    expect(selectUpcomingOrders([page(manyConfirmed)], 2)).toEqual(manyConfirmed.slice(0, 2));
  });

  it('leaves out orders of other statuses', () => {
    const cancelled = listItem('2026-06-17T09:00:00Z', 'CANCELLED');

    expect(selectUpcomingOrders([page([cancelled, confirmedEarly])], UPCOMING_LIMIT)).toEqual([
      confirmedEarly,
    ]);
  });
});

describe('upcomingQuery', () => {
  it('reads five orders of one status from now in the order of the shoot time', () => {
    expect(upcomingQuery('REQUESTED', '2026-06-17T08:00:00.000Z')).toEqual({
      page: 1,
      pageSize: 5,
      sort: 'SHOOT_AT',
      direction: 'ASC',
      status: 'REQUESTED',
      shootFrom: '2026-06-17T08:00:00.000Z',
    });
  });

  it('rounds now down to the full minute', () => {
    expect(startOfMinute(new Date('2026-06-17T08:05:42.123Z')).toISOString()).toBe(
      '2026-06-17T08:05:00.000Z',
    );
  });

  it('links all orders from today', () => {
    expect(allOrdersPath('2026-06-17')).toBe(
      '/auftraege?from=2026-06-17&sort=SHOOT_AT&direction=ASC',
    );
  });
});

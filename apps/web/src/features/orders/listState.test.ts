import { describe, expect, it } from 'vitest';
import { OrderListQuery } from '@studio-cockpit/schema';
import {
  DEFAULT_LIST_STATE,
  readListState,
  toOrderListQuery,
  writeListState,
  type ListState,
} from './listState.ts';

const CUSTOMER_ID = '019a1b2c-3d4e-7f80-9a1b-2c3d4e5f6071';

describe('readListState', () => {
  it('reads the defaults without parameters', () => {
    expect(readListState(new URLSearchParams())).toEqual(DEFAULT_LIST_STATE);
  });

  it.each<{ search: string; expected: Partial<ListState> }>([
    { search: 'q=Hochzeit', expected: { q: 'Hochzeit' } },
    { search: 'q=%20Kiel%20', expected: { q: 'Kiel' } },
    { search: 'status=CONFIRMED', expected: { status: 'CONFIRMED' } },
    { search: `customerId=${CUSTOMER_ID}`, expected: { customerId: CUSTOMER_ID } },
    { search: 'from=2026-06-01', expected: { from: '2026-06-01' } },
    { search: 'to=2026-06-30', expected: { to: '2026-06-30' } },
    { search: 'sort=FEE', expected: { sort: 'FEE' } },
    { search: 'direction=ASC', expected: { direction: 'ASC' } },
    { search: 'page=3', expected: { page: 3 } },
    { search: 'pageSize=100', expected: { pageSize: 100 } },
  ])('reads every list parameter: $search', ({ search, expected }) => {
    expect(readListState(new URLSearchParams(search))).toEqual({
      ...DEFAULT_LIST_STATE,
      ...expected,
    });
  });

  it.each([
    'q=' + 'x'.repeat(101),
    'status=OPEN',
    'customerId=abc',
    'from=2026-13-01',
    'from=2026-02-30',
    'to=morgen',
    'sort=PRICE',
    'direction=UP',
    'page=abc',
    'page=0',
    'page=1.5',
    'pageSize=30',
    'pageSize=abc',
  ])('replaces invalid values with defaults: %s', (search) => {
    expect(readListState(new URLSearchParams(search))).toEqual(DEFAULT_LIST_STATE);
  });
});

describe('writeListState', () => {
  it('writes a state that reads back the same', () => {
    const state: ListState = {
      q: 'Hochzeit',
      status: 'DELIVERED',
      customerId: CUSTOMER_ID,
      from: '2026-06-01',
      to: '2026-06-30',
      sort: 'CUSTOMER_NAME',
      direction: 'ASC',
      page: 2,
      pageSize: 25,
    };

    expect(readListState(writeListState(state))).toEqual(state);
  });
});

describe('toOrderListQuery', () => {
  it('converts the dates to the bounds of the day', () => {
    const query = toOrderListQuery({ ...DEFAULT_LIST_STATE, from: '2026-06-01', to: '2026-06-30' });

    expect(OrderListQuery.parse(query)).toEqual(query);
    expect(query.shootFrom).toMatch(/[+-]\d{2}:\d{2}$/);
    expect(query.shootTo).toMatch(/[+-]\d{2}:\d{2}$/);
    expect(Date.parse(query.shootFrom ?? '')).toBe(new Date(2026, 5, 1, 0, 0, 0, 0).getTime());
    expect(Date.parse(query.shootTo ?? '')).toBe(new Date(2026, 5, 30, 23, 59, 59, 999).getTime());
  });

  it('sends only valid values to the api', () => {
    const state = readListState(new URLSearchParams('status=OPEN&page=abc&pageSize=30&q=%20'));

    expect(toOrderListQuery(state)).toEqual({
      page: 1,
      pageSize: 50,
      sort: 'SHOOT_AT',
      direction: 'DESC',
    });
  });
});

import { z } from 'zod';
import {
  Id,
  OrderSort,
  OrderStatus,
  SEARCH_TEXT_MAX,
  SortDirection,
  type OrderListQuery,
} from '@studio-cockpit/schema';

export const PAGE_SIZES = [25, 50, 100] as const;

export type PageSizeOption = (typeof PAGE_SIZES)[number];

const PageNumber = z.coerce.number().int().min(1);

const PageSizeOption = z.coerce
  .number()
  .pipe(z.union([z.literal(25), z.literal(50), z.literal(100)]));

const SearchText = z.string().trim().max(SEARCH_TEXT_MAX);

const CalendarDay = z.iso.date();

export interface ListState {
  q: string;
  status: OrderStatus | undefined;
  customerId: string | undefined;
  from: string | undefined;
  to: string | undefined;
  sort: OrderSort;
  direction: SortDirection;
  page: number;
  pageSize: PageSizeOption;
}

export const DEFAULT_LIST_STATE: ListState = {
  q: '',
  status: undefined,
  customerId: undefined,
  from: undefined,
  to: undefined,
  sort: 'SHOOT_AT',
  direction: 'DESC',
  page: 1,
  pageSize: 50,
};

function readValue<Value>(
  searchParams: URLSearchParams,
  key: string,
  schema: z.ZodType<Value>,
  fallback: Value,
): Value {
  const raw = searchParams.get(key);
  if (raw === null) {
    return fallback;
  }
  const result = schema.safeParse(raw);
  return result.success ? result.data : fallback;
}

export function readListState(searchParams: URLSearchParams): ListState {
  return {
    q: readValue(searchParams, 'q', SearchText, DEFAULT_LIST_STATE.q),
    status: readValue(searchParams, 'status', OrderStatus.optional(), undefined),
    customerId: readValue(searchParams, 'customerId', Id.optional(), undefined),
    from: readValue(searchParams, 'from', CalendarDay.optional(), undefined),
    to: readValue(searchParams, 'to', CalendarDay.optional(), undefined),
    sort: readValue(searchParams, 'sort', OrderSort, DEFAULT_LIST_STATE.sort),
    direction: readValue(searchParams, 'direction', SortDirection, DEFAULT_LIST_STATE.direction),
    page: readValue(searchParams, 'page', PageNumber, DEFAULT_LIST_STATE.page),
    pageSize: readValue(searchParams, 'pageSize', PageSizeOption, DEFAULT_LIST_STATE.pageSize),
  };
}

export function writeListState(state: ListState): URLSearchParams {
  const searchParams = new URLSearchParams();
  const entries: [string, string | number | undefined][] = [
    ['q', state.q === '' ? undefined : state.q],
    ['status', state.status],
    ['customerId', state.customerId],
    ['from', state.from],
    ['to', state.to],
    ['sort', state.sort],
    ['direction', state.direction],
    ['page', state.page],
    ['pageSize', state.pageSize],
  ];
  for (const [key, value] of entries) {
    if (value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  return searchParams;
}

export function hasFilters(state: ListState): boolean {
  return (
    state.q !== '' ||
    state.status !== undefined ||
    state.customerId !== undefined ||
    state.from !== undefined ||
    state.to !== undefined
  );
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

function toLocalTimestamp(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absolute = Math.abs(offsetMinutes);
  const offset = `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
  return (
    `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `.${pad(date.getMilliseconds(), 3)}${offset}`
  );
}

function dayParts(day: string): [number, number, number] {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return [year, month - 1, date];
}

export function startOfDay(day: string): string {
  const [year, month, date] = dayParts(day);
  return toLocalTimestamp(new Date(year, month, date, 0, 0, 0, 0));
}

export function endOfDay(day: string): string {
  const [year, month, date] = dayParts(day);
  return toLocalTimestamp(new Date(year, month, date, 23, 59, 59, 999));
}

export function toOrderListQuery(state: ListState): OrderListQuery {
  return {
    page: state.page,
    pageSize: state.pageSize,
    sort: state.sort,
    direction: state.direction,
    ...(state.q === '' ? {} : { q: state.q }),
    ...(state.status === undefined ? {} : { status: state.status }),
    ...(state.customerId === undefined ? {} : { customerId: state.customerId }),
    ...(state.from === undefined ? {} : { shootFrom: startOfDay(state.from) }),
    ...(state.to === undefined ? {} : { shootTo: endOfDay(state.to) }),
  };
}

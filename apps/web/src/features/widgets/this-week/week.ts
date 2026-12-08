import { queryOptions } from '@tanstack/react-query';
import { OrderListItem, Page, type OrderListQuery } from '@studio-cockpit/schema';
import { getJson } from '../../../api/http.ts';

const OrderPage = Page(OrderListItem);

const DAYS_PER_WEEK = 7;

export const WEEK_PAGE_SIZE = 100;

export const WEEKDAY_KEYS = [
  'weekday.monday',
  'weekday.tuesday',
  'weekday.wednesday',
  'weekday.thursday',
  'weekday.friday',
  'weekday.saturday',
  'weekday.sunday',
] as const;

export interface Week {
  start: string;
  end: string;
  days: string[];
}

export interface WeekDay {
  day: string;
  items: OrderListItem[];
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

function toDayKey(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toLocalTimestamp(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absolute = Math.abs(offsetMinutes);
  const offset = `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
  return (
    `${toDayKey(date)}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `.${pad(date.getMilliseconds(), 3)}${offset}`
  );
}

export function startOfMinute(date: Date): Date {
  const result = new Date(date.getTime());
  result.setSeconds(0, 0);
  return result;
}

export function weekOf(now: Date): Week {
  const daysSinceMonday = (now.getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  const year = now.getFullYear();
  const month = now.getMonth();
  const monday = now.getDate() - daysSinceMonday;
  return {
    start: toLocalTimestamp(new Date(year, month, monday, 0, 0, 0, 0)),
    end: toLocalTimestamp(new Date(year, month, monday + DAYS_PER_WEEK - 1, 23, 59, 59, 999)),
    days: Array.from({ length: DAYS_PER_WEEK }, (_, index) =>
      toDayKey(new Date(year, month, monday + index)),
    ),
  };
}

export function dayKey(timestamp: string): string {
  return toDayKey(new Date(timestamp));
}

export function dayDate(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

function byShootTime(left: OrderListItem, right: OrderListItem): number {
  return Date.parse(left.shootAt) - Date.parse(right.shootAt) || left.id.localeCompare(right.id);
}

export function groupByDay(items: readonly OrderListItem[], week: Week): WeekDay[] {
  const active = items.filter((item) => item.status !== 'CANCELLED').sort(byShootTime);
  return week.days.map((day) => ({
    day,
    items: active.filter((item) => dayKey(item.shootAt) === day),
  }));
}

export function weekQuery(week: Week): OrderListQuery {
  return {
    page: 1,
    pageSize: WEEK_PAGE_SIZE,
    sort: 'SHOOT_AT',
    direction: 'ASC',
    shootFrom: week.start,
    shootTo: week.end,
  };
}

function toSearch(values: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  return searchParams.toString();
}

export function weekOrdersQuery(week: Week) {
  const query = weekQuery(week);
  return queryOptions({
    queryKey: ['orders', 'list', query],
    queryFn: ({ signal }) => getJson(`/api/orders?${toSearch({ ...query })}`, OrderPage, signal),
  });
}

export function weekListPath(week: Week): string {
  return `/auftraege?${toSearch({
    from: week.days[0],
    to: week.days[DAYS_PER_WEEK - 1],
    sort: 'SHOOT_AT',
    direction: 'ASC',
  })}`;
}

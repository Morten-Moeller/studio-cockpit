import { queryOptions } from '@tanstack/react-query';
import { OrderListItem, Page, type OrderListQuery } from '@studio-cockpit/schema';
import { getJson } from '../../../api/http.ts';

const OrderPage = Page(OrderListItem);

export const UPCOMING_LIMIT = 5;

export const UPCOMING_STATUSES = ['CONFIRMED', 'REQUESTED'] as const;

export type UpcomingStatus = (typeof UPCOMING_STATUSES)[number];

export type UpcomingOrder = OrderListItem & { status: UpcomingStatus };

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function startOfMinute(date: Date): Date {
  const result = new Date(date.getTime());
  result.setSeconds(0, 0);
  return result;
}

export function localDay(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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

export function upcomingQuery(status: UpcomingStatus, shootFrom: string): OrderListQuery {
  return {
    page: 1,
    pageSize: UPCOMING_LIMIT,
    sort: 'SHOOT_AT',
    direction: 'ASC',
    status,
    shootFrom,
  };
}

export function upcomingOrdersQuery(status: UpcomingStatus, shootFrom: string) {
  const query = upcomingQuery(status, shootFrom);
  return queryOptions({
    queryKey: ['orders', 'list', query],
    queryFn: ({ signal }) => getJson(`/api/orders?${toSearch({ ...query })}`, OrderPage, signal),
  });
}

function isUpcoming(item: OrderListItem): item is UpcomingOrder {
  return UPCOMING_STATUSES.some((status) => status === item.status);
}

function byShootTime(left: OrderListItem, right: OrderListItem): number {
  return Date.parse(left.shootAt) - Date.parse(right.shootAt) || left.id.localeCompare(right.id);
}

export function selectUpcomingOrders(
  pages: readonly Page<OrderListItem>[],
  limit: number,
): UpcomingOrder[] {
  return pages
    .flatMap((page) => page.items)
    .filter(isUpcoming)
    .sort(byShootTime)
    .slice(0, limit);
}

export function allOrdersPath(today: string): string {
  return `/auftraege?${toSearch({ from: today, sort: 'SHOOT_AT', direction: 'ASC' })}`;
}

import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import {
  Customer,
  Order,
  OrderListItem,
  Page,
  type CustomerListQuery,
  type OrderListQuery,
} from '@studio-cockpit/schema';
import { ApiError, getJson } from '../../api/http.ts';

const OrderPage = Page(OrderListItem);

const CustomerPage = Page(Customer);

export const CUSTOMER_FILTER_QUERY: CustomerListQuery = {
  page: 1,
  pageSize: 100,
  sort: 'NAME',
  direction: 'ASC',
};

function toSearch(query: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  return searchParams.toString();
}

async function orNullWhenNotFound<Value>(request: Promise<Value>): Promise<Value | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.errorCode === 'NOT_FOUND') {
      return null;
    }
    throw error;
  }
}

export function orderListQuery(query: OrderListQuery) {
  return queryOptions({
    queryKey: ['orders', 'list', query],
    queryFn: ({ signal }) => getJson(`/api/orders?${toSearch(query)}`, OrderPage, signal),
    placeholderData: keepPreviousData,
  });
}

export function orderQuery(orderId: string) {
  return queryOptions({
    queryKey: ['orders', 'detail', orderId],
    queryFn: ({ signal }) =>
      orNullWhenNotFound(getJson(`/api/orders/${encodeURIComponent(orderId)}`, Order, signal)),
  });
}

export function customerListQuery(query: CustomerListQuery) {
  return queryOptions({
    queryKey: ['customers', 'list', query],
    queryFn: ({ signal }) => getJson(`/api/customers?${toSearch(query)}`, CustomerPage, signal),
  });
}

export function customerQuery(customerId: string) {
  return queryOptions({
    queryKey: ['customers', 'detail', customerId],
    queryFn: ({ signal }) =>
      orNullWhenNotFound(
        getJson(`/api/customers/${encodeURIComponent(customerId)}`, Customer, signal),
      ),
  });
}

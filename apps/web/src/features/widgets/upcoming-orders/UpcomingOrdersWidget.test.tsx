import '../../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, useParams } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  OrderListItem,
  Page,
  type OrderListItem as OrderListItemType,
} from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { formatDate, formatTime } from '../../../i18n/format.ts';
import { createI18n, type Language } from '../../../i18n/i18n.ts';
import { server } from '../../../test/setup.ts';
import UpcomingOrdersWidget from './UpcomingOrdersWidget.tsx';

const NOW = new Date('2026-06-17T08:00:42.500Z');

const SHOOT_FROM = '2026-06-17T08:00:00.000Z';

const OrderPage = Page(OrderListItem);

function serviceUnavailable() {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      errorCode: 'SERVICE_UNAVAILABLE',
    },
    { status: 503 },
  );
}

function OrderProbe() {
  const { orderId } = useParams();
  return <p data-testid="order-probe">{orderId}</p>;
}

async function renderWidget(language: Language = 'de') {
  const i18n = await createI18n(language);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/', element: <UpcomingOrdersWidget now={() => NOW} /> },
      { path: '/auftraege/:orderId?', element: <OrderProbe /> },
    ],
    { initialEntries: ['/'] },
  );
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { queryClient, router };
}

async function readUpcoming(): Promise<OrderListItemType[]> {
  const items: OrderListItemType[] = [];
  for (const status of ['CONFIRMED', 'REQUESTED']) {
    const search = new URLSearchParams({
      status,
      shootFrom: SHOOT_FROM,
      sort: 'SHOOT_AT',
      direction: 'ASC',
      pageSize: '100',
    });
    const response = await fetch(`/api/orders?${search.toString()}`);
    items.push(...OrderPage.parse(await response.json()).items);
  }
  return items
    .sort(
      (left, right) =>
        Date.parse(left.shootAt) - Date.parse(right.shootAt) || left.id.localeCompare(right.id),
    )
    .slice(0, 5);
}

function items(): HTMLElement[] {
  return screen.queryAllByTestId('widget-upcoming-orders-item');
}

function recordOrderRequests(): URLSearchParams[] {
  const requests: URLSearchParams[] = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/orders') {
      requests.push(url.searchParams);
    }
  });
  return requests;
}

beforeEach(async () => {
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  server.events.removeAllListeners();
});

describe('UpcomingOrdersWidget', () => {
  it('shows the next five upcoming orders with title, customer and status', async () => {
    const requests = recordOrderRequests();
    await renderWidget();

    const list = await screen.findByTestId('widget-upcoming-orders-list');
    const widgetRequests = [...requests];
    const expected = await readUpcoming();
    expect(expected).toHaveLength(5);
    expect(items().map((item) => item.getAttribute('data-order-id'))).toEqual(
      expected.map((order) => order.id),
    );
    for (const [index, order] of expected.entries()) {
      const item = items()[index];
      if (item === undefined) {
        throw new Error('The list shows too few orders.');
      }
      expect(item.getAttribute('href')).toBe(`/auftraege/${order.id}`);
      expect(item.getAttribute('data-status')).toBe(order.status);
      expect(Date.parse(item.getAttribute('data-shoot-at') ?? '')).toBeGreaterThanOrEqual(
        Date.parse(SHOOT_FROM),
      );
      expect(item.textContent).toContain(order.title);
      expect(item.textContent).toContain(order.customerName);
      expect(item.textContent).toContain(
        `${formatDate(order.shootAt, 'de')}, ${formatTime(order.shootAt, 'de')}`,
      );
      expect(item.textContent).toContain(order.status === 'CONFIRMED' ? 'Bestätigt' : 'Angefragt');
    }
    expect(
      within(list.parentElement ?? list).getByTestId('widget-upcoming-orders-all'),
    ).toBeDefined();
    expect(screen.getByRole('list', { name: 'Nächste Aufträge' })).toBe(list);
    expect(widgetRequests.map((search) => search.get('status')).sort()).toEqual([
      'CONFIRMED',
      'REQUESTED',
    ]);
    for (const search of widgetRequests) {
      expect(search.get('shootFrom')).toBe(SHOOT_FROM);
      expect(search.get('pageSize')).toBe('5');
      expect(search.get('sort')).toBe('SHOOT_AT');
      expect(search.get('direction')).toBe('ASC');
    }
  });

  it('links all orders from today', async () => {
    await renderWidget();

    const all = await screen.findByTestId('widget-upcoming-orders-all');

    expect(all.getAttribute('href')).toBe('/auftraege?from=2026-06-17&sort=SHOOT_AT&direction=ASC');
    expect(all.textContent).toBe('Alle Aufträge');
  });

  it('opens the order detail of an entry', async () => {
    const user = userEvent.setup();
    const { router } = await renderWidget();
    await screen.findByTestId('widget-upcoming-orders-list');
    const first = items()[0];
    const orderId = first?.getAttribute('data-order-id') ?? '';

    await user.click(first ?? document.body);

    expect((await screen.findByTestId('order-probe')).textContent).toBe(orderId);
    expect(router.state.location.pathname).toBe(`/auftraege/${orderId}`);
  });

  it('shows the empty state without orders', async () => {
    await applyTestState('empty', { now: NOW });
    await renderWidget();

    const empty = await screen.findByTestId('widget-upcoming-orders-empty');

    expect(empty.textContent).toContain('Keine anstehenden Aufträge');
    expect(within(empty).getByTestId('widget-upcoming-orders-all')).toBeDefined();
    expect(screen.queryByTestId('widget-upcoming-orders-list')).toBeNull();
  });

  it('shows the error state and retries', async () => {
    server.use(http.get('/api/orders', serviceUnavailable));
    const user = userEvent.setup();
    await renderWidget();

    expect(await screen.findByTestId('widget-upcoming-orders-error')).toBeDefined();
    expect(screen.queryByTestId('widget-upcoming-orders-list')).toBeNull();

    server.resetHandlers();
    await user.click(screen.getByTestId('widget-upcoming-orders-retry'));

    expect(await screen.findByTestId('widget-upcoming-orders-list')).toBeDefined();
    expect(screen.queryByTestId('widget-upcoming-orders-error')).toBeNull();
  });

  it('shows the error state when one status query fails', async () => {
    server.use(
      http.get('/api/orders', ({ request }) => {
        if (new URL(request.url).searchParams.get('status') === 'REQUESTED') {
          return serviceUnavailable();
        }
        return undefined;
      }),
    );
    await renderWidget();

    expect(await screen.findByTestId('widget-upcoming-orders-error')).toBeDefined();
    expect(screen.queryByTestId('widget-upcoming-orders-list')).toBeNull();
    expect(items()).toHaveLength(0);
  });

  it('keeps the list when a later read fails', async () => {
    const { queryClient } = await renderWidget();
    await screen.findByTestId('widget-upcoming-orders-list');
    const before = items().map((item) => item.getAttribute('data-order-id'));
    server.use(http.get('/api/orders', serviceUnavailable));

    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .findAll({ queryKey: ['orders'] })
          .map((query) => query.state.status),
      ).toEqual(['error', 'error']),
    );
    expect(items().map((item) => item.getAttribute('data-order-id'))).toEqual(before);
    expect(screen.queryByTestId('widget-upcoming-orders-error')).toBeNull();
    expect(screen.queryByTestId('widget-upcoming-orders-loading')).toBeNull();
  });

  it('shows english texts', async () => {
    await renderWidget('en');

    const list = await screen.findByRole('list', { name: 'Upcoming orders' });
    const texts = items().map((item) => item.textContent ?? '');
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) {
      expect(text).toMatch(/Requested|Confirmed/);
      expect(text).toMatch(/\d{1,2}:\d{2}\s(?:AM|PM)/);
    }
    expect(
      within(list.parentElement ?? list).getByTestId('widget-upcoming-orders-all').textContent,
    ).toBe('All orders');
  });

  it('shows the english empty state', async () => {
    await applyTestState('empty', { now: NOW });
    await renderWidget('en');

    expect((await screen.findByTestId('widget-upcoming-orders-empty')).textContent).toContain(
      'No upcoming orders',
    );
  });
});

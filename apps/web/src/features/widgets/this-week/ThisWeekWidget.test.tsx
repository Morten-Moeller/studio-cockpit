import '../../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, useParams } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OrderListItem, Page } from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { createI18n, type Language } from '../../../i18n/i18n.ts';
import { server } from '../../../test/setup.ts';
import ThisWeekWidget from './ThisWeekWidget.tsx';

const NOW = new Date('2026-06-17T08:00:00.000Z');

const WEEK_DAYS = [
  '2026-06-15',
  '2026-06-16',
  '2026-06-17',
  '2026-06-18',
  '2026-06-19',
  '2026-06-20',
  '2026-06-21',
];

const OrderPage = Page(OrderListItem);

const originalTimeZone = process.env.TZ;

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
      { path: '/', element: <ThisWeekWidget now={() => NOW} /> },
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

async function countWeekOrders(): Promise<number> {
  const search = new URLSearchParams({
    shootFrom: '2026-06-15T00:00:00.000+02:00',
    shootTo: '2026-06-21T23:59:59.999+02:00',
    pageSize: '100',
  });
  const response = await fetch(`/api/orders?${search.toString()}`);
  const page = OrderPage.parse(await response.json());
  return page.items.filter((item) => item.status !== 'CANCELLED').length;
}

function days(): HTMLElement[] {
  return screen.queryAllByTestId('widget-this-week-day');
}

function items(): HTMLElement[] {
  return screen.queryAllByTestId('widget-this-week-item');
}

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

beforeEach(async () => {
  await applyTestState('example-data', { now: NOW });
});

describe('ThisWeekWidget', () => {
  it('shows seven days and marks today', async () => {
    await renderWidget();

    await screen.findByTestId('widget-this-week-days');

    expect(screen.getByTestId('widget-this-week-range').textContent).toBe(
      '15.06.2026 – 21.06.2026',
    );
    expect(days().map((day) => day.getAttribute('data-day'))).toEqual(WEEK_DAYS);
    expect(days().map((day) => within(day).getByRole('heading').firstChild?.textContent)).toEqual([
      'Mo',
      'Di',
      'Mi',
      'Do',
      'Fr',
      'Sa',
      'So',
    ]);
    expect(days().map((day) => day.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'date',
      null,
      null,
      null,
      null,
    ]);
    const expectedCount = await countWeekOrders();
    expect(expectedCount).toBeGreaterThan(0);
    expect(items()).toHaveLength(expectedCount);
    for (const day of days()) {
      const dayItems = within(day).queryAllByTestId('widget-this-week-item');
      if (dayItems.length === 0) {
        expect(within(day).getByTestId('widget-this-week-day-empty').textContent).toBe(
          'Keine Aufträge',
        );
      }
      const times = dayItems.map((item) => Date.parse(item.getAttribute('data-shoot-at') ?? ''));
      expect(times).toEqual([...times].sort((left, right) => left - right));
      for (const item of dayItems) {
        expect(item.getAttribute('data-status')).not.toBe('CANCELLED');
        expect(item.textContent).toMatch(/^\d{2}:\d{2}/);
        expect(item.getAttribute('href')).toBe(`/auftraege/${item.getAttribute('data-order-id')}`);
      }
    }
    expect(screen.getByRole('list', { name: 'Tage der Woche' })).toBeDefined();
    expect(screen.queryByTestId('widget-this-week-empty')).toBeNull();
  });

  it('links the orders list filtered to the week', async () => {
    await renderWidget();

    const all = await screen.findByTestId('widget-this-week-all');

    expect(all.getAttribute('href')).toBe(
      '/auftraege?from=2026-06-15&to=2026-06-21&sort=SHOOT_AT&direction=ASC',
    );
    expect(all.textContent).toBe('In der Liste öffnen');
  });

  it('opens the order detail of an entry', async () => {
    const user = userEvent.setup();
    const { router } = await renderWidget();
    await screen.findByTestId('widget-this-week-days');
    const first = items()[0];
    const orderId = first?.getAttribute('data-order-id') ?? '';

    await user.click(first ?? document.body);

    expect((await screen.findByTestId('order-probe')).textContent).toBe(orderId);
    expect(router.state.location.pathname).toBe(`/auftraege/${orderId}`);
  });

  it('shows the empty state without orders', async () => {
    await applyTestState('empty', { now: NOW });
    await renderWidget();

    expect((await screen.findByTestId('widget-this-week-empty')).textContent).toContain(
      'Keine Aufträge in dieser Woche',
    );
    expect(days()).toHaveLength(7);
    expect(screen.getAllByTestId('widget-this-week-day-empty')).toHaveLength(7);
    expect(items()).toHaveLength(0);
  });

  it('shows the error state and retries', async () => {
    server.use(http.get('/api/orders', serviceUnavailable));
    const user = userEvent.setup();
    await renderWidget();

    expect(await screen.findByTestId('widget-this-week-error')).toBeDefined();
    expect(screen.queryByTestId('widget-this-week-days')).toBeNull();

    server.resetHandlers();
    await user.click(screen.getByTestId('widget-this-week-retry'));

    expect(await screen.findByTestId('widget-this-week-days')).toBeDefined();
    expect(screen.queryByTestId('widget-this-week-error')).toBeNull();
  });

  it('keeps the list when a later read fails', async () => {
    const { queryClient } = await renderWidget();
    await screen.findByTestId('widget-this-week-days');
    const before = items().map((item) => item.getAttribute('data-order-id'));
    server.use(http.get('/api/orders', serviceUnavailable));

    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .findAll({ queryKey: ['orders'] })
          .map((query) => query.state.status),
      ).toEqual(['error']),
    );
    expect(items().map((item) => item.getAttribute('data-order-id'))).toEqual(before);
    expect(screen.queryByTestId('widget-this-week-error')).toBeNull();
    expect(screen.queryByTestId('widget-this-week-loading')).toBeNull();
  });

  it('shows english texts', async () => {
    await renderWidget('en');

    await screen.findByRole('list', { name: 'Days of the week' });

    expect(days().map((day) => within(day).getByRole('heading').firstChild?.textContent)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
    expect(items().length).toBeGreaterThan(0);
    for (const item of items()) {
      expect(item.textContent).toMatch(/^\d{1,2}:\d{2}\s(?:AM|PM)/);
    }
    expect(screen.getByTestId('widget-this-week-all').textContent).toBe('Open in the list');
  });

  it('shows the english empty state', async () => {
    await applyTestState('empty', { now: NOW });
    await renderWidget('en');

    expect((await screen.findByTestId('widget-this-week-empty')).textContent).toContain(
      'No orders this week',
    );
    expect(
      screen.getAllByTestId('widget-this-week-day-empty').map((empty) => empty.textContent),
    ).toEqual(Array.from({ length: 7 }, () => 'No orders'));
  });
});

import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { createI18n, type Language } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { OrdersScreen } from './OrdersScreen.tsx';
import { SEARCH_DELAY_MS } from './useDebouncedValue.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const EXAMPLE_CUSTOMER_COUNT = 60;

const TABLE_QUERY = '(width >= 600px)';

const originalMatchMedia = window.matchMedia;

const VIEWPORT = { clientWidth: 1024, clientHeight: 640 };

function stubLayout() {
  for (const [name, value] of Object.entries(VIEWPORT)) {
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
  }
}

function restoreLayout() {
  for (const name of Object.keys(VIEWPORT)) {
    Reflect.deleteProperty(HTMLElement.prototype, name);
  }
}

function matchQueries(matching: readonly string[]) {
  window.matchMedia = (query: string) =>
    Object.assign(new EventTarget(), {
      media: query,
      matches: matching.includes(query),
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    }) as unknown as MediaQueryList;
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

async function renderOrders(path = '/auftraege', language: Language = 'de') {
  const i18n = await createI18n(language);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/auftraege/:orderId?', element: <OrdersScreen /> }], {
    initialEntries: [path],
  });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return router;
}

function rows(): HTMLElement[] {
  return screen.queryAllByTestId('orders-row').concat(screen.queryAllByTestId('orders-card'));
}

beforeEach(async () => {
  stubLayout();
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  restoreLayout();
  window.matchMedia = originalMatchMedia;
  server.events.removeAllListeners();
  vi.useRealTimers();
});

describe('OrdersScreen', () => {
  it('formats shoot time and fee with the language', async () => {
    matchQueries([TABLE_QUERY]);
    await renderOrders('/auftraege?sort=FEE&direction=ASC');

    const row = (await screen.findAllByTestId('orders-row'))[0];
    if (row === undefined) {
      throw new Error('The table shows no row.');
    }
    const fee = Number(row.getAttribute('data-fee'));
    const shootAt = row.getAttribute('data-shoot-at') ?? '';
    expect(within(row).getByTestId('orders-row-fee').textContent).toBe(
      new Intl.NumberFormat('de', { style: 'currency', currency: 'EUR' }).format(fee / 100),
    );
    expect(
      within(row).getByText(
        new Intl.DateTimeFormat('de', { dateStyle: 'medium', timeStyle: 'medium' }).format(
          new Date(shootAt),
        ),
      ),
    ).toBeDefined();
    expect(screen.getByTestId('orders-total').textContent).toBe('500 Aufträge');
  });

  it('sends one search request after the typing pause', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const requests = recordOrderRequests();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const router = await renderOrders();
    await screen.findAllByTestId('orders-card');

    await user.type(screen.getByTestId('orders-search'), 'Kiel');

    expect(requests.filter((request) => request.has('q'))).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    });
    await waitFor(() => {
      expect(requests.filter((request) => request.has('q'))).toHaveLength(1);
    });
    expect(requests.find((request) => request.has('q'))?.get('q')).toBe('Kiel');
    const search = new URLSearchParams(router.state.location.search);
    expect(search.get('q')).toBe('Kiel');
    expect(search.get('page')).toBe('1');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('lists the customers in the customer filter', async () => {
    const user = userEvent.setup();
    await renderOrders();
    await screen.findAllByTestId('orders-card');

    await user.click(screen.getByTestId('orders-filter-open'));

    const select = await screen.findByTestId('orders-filter-customer');
    await waitFor(() => {
      expect(within(select).getAllByRole('option')).toHaveLength(EXAMPLE_CUSTOMER_COUNT + 1);
    });
    const names = within(select)
      .getAllByRole('option')
      .slice(1)
      .map((option) => option.textContent);
    expect(names).toEqual([...names].sort((left, right) => left.localeCompare(right, 'de')));
  });

  it('sorts by shoot time descending without parameters', async () => {
    const requests = recordOrderRequests();
    await renderOrders();

    await screen.findAllByTestId('orders-card');

    expect(requests[0]?.get('sort')).toBe('SHOOT_AT');
    expect(requests[0]?.get('direction')).toBe('DESC');
    expect(requests[0]?.get('pageSize')).toBe('50');
    const times = rows().map((row) => Date.parse(row.getAttribute('data-shoot-at') ?? ''));
    expect(times.length).toBeGreaterThan(1);
    expect(times).toEqual([...times].sort((left, right) => right - left));
  });

  it('replaces a page behind the last page with the last page', async () => {
    const router = await renderOrders('/auftraege?page=99&pageSize=50');

    await waitFor(() => {
      expect(new URLSearchParams(router.state.location.search).get('page')).toBe('10');
    });
    expect(router.state.historyAction).toBe('REPLACE');
    expect((await screen.findByTestId('orders-page-position')).textContent).toBe('Seite 10 von 10');
  });

  it('keeps the previous rows while the next page loads', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get('/api/orders', async ({ request }) => {
        if (new URL(request.url).searchParams.get('page') === '2') {
          await gate;
        }
      }),
    );
    const user = userEvent.setup();
    await renderOrders();
    await screen.findAllByTestId('orders-card');
    const firstIds = rows().map((row) => row.getAttribute('data-shoot-at'));

    await user.click(screen.getByTestId('orders-page-next'));

    await waitFor(() => {
      expect(screen.getByTestId('orders-scroll').getAttribute('aria-busy')).toBe('true');
    });
    expect(screen.queryByTestId('orders-loading')).toBeNull();
    expect(rows().map((row) => row.getAttribute('data-shoot-at'))).toEqual(firstIds);

    release();

    await waitFor(() => {
      expect(screen.getByTestId('orders-scroll').getAttribute('aria-busy')).toBe('false');
    });
    expect(rows().map((row) => row.getAttribute('data-shoot-at'))).not.toEqual(firstIds);
  });
});

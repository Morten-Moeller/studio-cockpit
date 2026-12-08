import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { createI18n, type Language } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { toaster } from '../../ui/toast.ts';
import { ToastRegion } from '../../ui/ToastRegion.tsx';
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
        <ToastRegion />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return router;
}

function problem(status: number, errorCode: string) {
  return HttpResponse.json(
    { type: 'about:blank', title: errorCode, status, errorCode },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

interface RecordedRequest {
  method: string;
  path: string;
  status: string | undefined;
}

function recordRequests(): RecordedRequest[] {
  const requests: RecordedRequest[] = [];
  server.events.on('request:start', ({ request }) => {
    const { pathname } = new URL(request.url);
    if (request.method === 'PATCH') {
      void request
        .clone()
        .json()
        .then((body: { status?: string }) => {
          requests.push({ method: 'PATCH', path: pathname, status: body.status });
        });
    } else if (pathname === '/api/orders') {
      requests.push({ method: request.method, path: pathname, status: undefined });
    }
  });
  return requests;
}

async function rowWithStatus(status: string, skip = 0): Promise<HTMLElement> {
  const found = (await screen.findAllByTestId('orders-row')).filter(
    (row) => row.getAttribute('data-status') === status,
  )[skip];
  if (found === undefined) {
    throw new Error(`The table shows no row with the status ${status}.`);
  }
  return found;
}

function orderIdOf(row: HTMLElement): string {
  return within(row).getByTestId('orders-row-link').getAttribute('data-order-link') ?? '';
}

function rowOf(orderId: string): HTMLElement | undefined {
  return screen
    .queryAllByTestId('orders-row')
    .find((row) => row.querySelector(`[data-order-link="${orderId}"]`) !== null);
}

function statusOf(orderId: string): string | undefined {
  const row = rowOf(orderId);
  return row === undefined
    ? undefined
    : (within(row).getByTestId('orders-row-status').textContent ?? '');
}

async function chooseStatus(
  user: ReturnType<typeof userEvent.setup>,
  row: HTMLElement,
  status: string,
): Promise<void> {
  await user.click(within(row).getByTestId('orders-status-menu'));
  const items = await screen.findAllByTestId('ui-menu-item');
  const item = items.find((element) => element.getAttribute('data-value') === status);
  if (item === undefined) {
    throw new Error(`The status menu offers no item ${status}.`);
  }
  await user.click(item);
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
  toaster.dismiss();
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
      expect(screen.getByTestId('orders-page-position').textContent).toBe('Seite 10 von 10');
    });
    expect(new URLSearchParams(router.state.location.search).get('page')).toBe('10');
    expect(router.state.historyAction).toBe('REPLACE');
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

  it.each<{ status: string; expected: string[] }>([
    { status: 'REQUESTED', expected: ['CONFIRMED', 'CANCELLED'] },
    { status: 'DELIVERED', expected: ['IN_PROGRESS'] },
  ])('offers only the next statuses in the status menu: $status', async ({ status, expected }) => {
    matchQueries([TABLE_QUERY]);
    const user = userEvent.setup();
    await renderOrders(`/auftraege?status=${status}`);
    const row = await rowWithStatus(status);
    const title = within(row).getByTestId('orders-row-link').textContent ?? '';

    const trigger = within(row).getByTestId('orders-status-menu');
    expect(trigger.getAttribute('aria-label')).toBe(`Status ändern: ${title}`);
    await user.click(trigger);

    const items = await screen.findAllByTestId('ui-menu-item');
    expect(items.map((item) => item.getAttribute('data-value'))).toEqual(expected);
  });

  it('sends the previous status on undo', async () => {
    matchQueries([TABLE_QUERY]);
    const requests = recordRequests();
    const user = userEvent.setup();
    await renderOrders();
    const row = await rowWithStatus('REQUESTED');
    const orderId = orderIdOf(row);
    const title = within(row).getByTestId('orders-row-link').textContent ?? '';

    await chooseStatus(user, row, 'CONFIRMED');

    expect(statusOf(orderId)).toBe('Bestätigt');
    const toast = (await screen.findByText(`„${title}“: Bestätigt`)).closest(
      '[data-testid="ui-toast"]',
    );
    if (!(toast instanceof HTMLElement)) {
      throw new Error('The status change shows no notification.');
    }
    await user.click(within(toast).getByTestId('ui-toast-undo'));

    expect(statusOf(orderId)).toBe('Angefragt');
    await waitFor(() => {
      expect(
        requests.filter((request) => request.method === 'PATCH').map((request) => request.status),
      ).toEqual(['CONFIRMED', 'REQUESTED']);
    });
    expect(requests.filter((request) => request.method === 'PATCH')[0]?.path).toBe(
      `/api/orders/${orderId}`,
    );
    expect(await screen.findByText(`„${title}“: Angefragt`)).toBeDefined();
    await waitFor(() => {
      expect(rowOf(orderId)?.getAttribute('aria-busy')).toBeNull();
    });
    expect(statusOf(orderId)).toBe('Angefragt');
  });

  it.each<{ name: string; respond: () => Response }>([
    { name: '503', respond: () => problem(503, 'SERVICE_UNAVAILABLE') },
    { name: 'network error', respond: () => HttpResponse.error() },
  ])('restores the status when the change fails: $name', async ({ respond }) => {
    matchQueries([TABLE_QUERY]);
    server.use(http.patch('/api/orders/:orderId', respond));
    const user = userEvent.setup();
    await renderOrders();
    const row = await rowWithStatus('REQUESTED');
    const orderId = orderIdOf(row);
    const title = within(row).getByTestId('orders-row-link').textContent ?? '';

    await chooseStatus(user, row, 'CONFIRMED');

    const message = await screen.findByText(`Der Status von „${title}“ wurde nicht geändert.`);
    expect(statusOf(orderId)).toBe('Angefragt');
    const toast = message.closest('[data-testid="ui-toast"]');
    expect(toast).not.toBeNull();
    expect(toast?.querySelector('[data-testid="ui-toast-undo"]')).toBeNull();
  });

  it('keeps an earlier successful change of another order', async () => {
    matchQueries([TABLE_QUERY]);
    const user = userEvent.setup();
    await renderOrders();
    const first = await rowWithStatus('REQUESTED');
    const second = await rowWithStatus('REQUESTED', 1);
    const firstId = orderIdOf(first);
    const secondId = orderIdOf(second);
    server.use(http.patch(`/api/orders/${secondId}`, () => problem(503, 'SERVICE_UNAVAILABLE')));

    await chooseStatus(user, first, 'CONFIRMED');
    await chooseStatus(user, second, 'CANCELLED');

    await waitFor(() => {
      expect(statusOf(secondId)).toBe('Angefragt');
    });
    expect(statusOf(firstId)).toBe('Bestätigt');
    await waitFor(() => {
      expect(rowOf(firstId)?.getAttribute('data-status')).toBe('CONFIRMED');
    });
    expect(statusOf(firstId)).toBe('Bestätigt');
  });

  it('reads the list again after a not found answer', async () => {
    matchQueries([TABLE_QUERY]);
    server.use(http.patch('/api/orders/:orderId', () => problem(404, 'NOT_FOUND')));
    const requests = recordRequests();
    const user = userEvent.setup();
    await renderOrders();
    const row = await rowWithStatus('REQUESTED');
    const orderId = orderIdOf(row);
    const title = within(row).getByTestId('orders-row-link').textContent ?? '';
    const readsBefore = requests.filter((request) => request.method === 'GET').length;

    await chooseStatus(user, row, 'CONFIRMED');

    expect(
      await screen.findByText(`Der Status von „${title}“ wurde nicht geändert.`),
    ).toBeDefined();
    expect(statusOf(orderId)).toBe('Angefragt');
    await waitFor(() => {
      expect(requests.filter((request) => request.method === 'GET').length).toBeGreaterThan(
        readsBefore,
      );
    });
  });

  it('sends status changes in order and reads the list again after the last', async () => {
    matchQueries([TABLE_QUERY]);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const events: string[] = [];
    server.events.on('request:start', ({ request }) => {
      const { pathname } = new URL(request.url);
      if (request.method === 'PATCH') {
        events.push(`PATCH ${pathname}`);
      } else if (pathname === '/api/orders') {
        events.push('GET');
      }
    });
    server.use(
      http.patch('/api/orders/:orderId', async () => {
        await gate;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    await renderOrders();
    const first = await rowWithStatus('REQUESTED');
    const second = await rowWithStatus('REQUESTED', 1);
    const firstId = orderIdOf(first);
    const secondId = orderIdOf(second);
    events.length = 0;

    await chooseStatus(user, first, 'CONFIRMED');
    await chooseStatus(user, second, 'CONFIRMED');

    expect(first.getAttribute('aria-busy')).toBe('true');
    expect(second.getAttribute('aria-busy')).toBe('true');
    await waitFor(() => {
      expect(events).toEqual([`PATCH /api/orders/${firstId}`]);
    });

    release();

    await waitFor(() => {
      expect(events).toEqual([
        `PATCH /api/orders/${firstId}`,
        `PATCH /api/orders/${secondId}`,
        'GET',
      ]);
    });
    await waitFor(() => {
      expect(rowOf(secondId)?.getAttribute('aria-busy')).toBeNull();
    });
  });

  it('keeps the changed row until the list is read again', async () => {
    matchQueries([TABLE_QUERY]);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.patch('/api/orders/:orderId', async () => {
        await gate;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    await renderOrders('/auftraege?status=REQUESTED');
    const row = await rowWithStatus('REQUESTED');
    const orderId = orderIdOf(row);
    const total = screen.getByTestId('orders-total').textContent ?? '';
    const count = Number(/\d+/.exec(total)?.[0]);

    await chooseStatus(user, row, 'CONFIRMED');

    expect(statusOf(orderId)).toBe('Bestätigt');

    release();

    await waitFor(() => {
      expect(rowOf(orderId)).toBeUndefined();
    });
    expect(screen.getByTestId('orders-total').textContent).toBe(`${count - 1} Aufträge`);
  });
});

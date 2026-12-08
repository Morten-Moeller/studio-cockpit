import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { Customer, Order, OrderListItem, Page, type ShootType } from '@studio-cockpit/schema';
import { applyTestState, buildOrder } from '@studio-cockpit/mock-api/node';
import { createI18n } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { OrderDetail } from './OrderDetail.tsx';

const NOW = new Date('2026-06-15T10:00:00.000Z');

async function renderDetail(orderId: string) {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        path: '/auftraege/:orderId',
        element: <OrderDetail orderId={orderId} listSearch="?page=2" showBack focusHeading />,
      },
    ],
    { initialEntries: [`/auftraege/${orderId}`] },
  );
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

async function readJson<Value>(path: string, parse: (value: unknown) => Value): Promise<Value> {
  const response = await fetch(path);
  return parse(await response.json());
}

async function findOrder(match: (order: Order) => boolean): Promise<Order> {
  for (let page = 1; page <= 5; page += 1) {
    const list = await readJson(`/api/orders?pageSize=100&page=${page}`, (value) =>
      Page(OrderListItem).parse(value),
    );
    for (const item of list.items) {
      const order = await readJson(`/api/orders/${item.id}`, (value) => Order.parse(value));
      if (match(order)) {
        return order;
      }
    }
  }
  throw new Error('The example data has no matching order.');
}

function fieldText(key: string): string | null {
  const field = screen.getByTestId(`orders-detail-${key}`);
  return within(field).getByRole('definition').textContent;
}

const SHOOT_TYPE_FIELDS: { shootType: ShootType; key: string; value: (order: Order) => string }[] =
  [
    {
      shootType: 'PORTRAIT',
      key: 'personCount',
      value: (order) => (order.shootType === 'PORTRAIT' ? String(order.personCount) : ''),
    },
    {
      shootType: 'WEDDING',
      key: 'guestCount',
      value: (order) => (order.shootType === 'WEDDING' ? String(order.guestCount) : ''),
    },
    {
      shootType: 'EVENT',
      key: 'eventName',
      value: (order) => (order.shootType === 'EVENT' ? order.eventName : ''),
    },
    {
      shootType: 'PRODUCT',
      key: 'productCount',
      value: (order) => (order.shootType === 'PRODUCT' ? String(order.productCount) : ''),
    },
    {
      shootType: 'REAL_ESTATE',
      key: 'roomCount',
      value: (order) => (order.shootType === 'REAL_ESTATE' ? String(order.roomCount) : ''),
    },
  ];

describe('OrderDetail', () => {
  it('shows every field of the order and its customer', async () => {
    await applyTestState('example-data', { now: NOW });
    const withNotes = await findOrder((order) => order.notes !== undefined);
    const customer = await readJson(`/api/customers/${withNotes.customerId}`, (value) =>
      Customer.parse(value),
    );

    await renderDetail(withNotes.id);

    const heading = await screen.findByTestId('orders-detail-title');
    expect(heading.textContent).toBe(withNotes.title);
    expect(document.activeElement).toBe(heading);
    expect(fieldText('location')).toBe(withNotes.location);
    expect(fieldText('fee')).toBe(
      new Intl.NumberFormat('de', { style: 'currency', currency: 'EUR' }).format(
        withNotes.fee.amountMinor / 100,
      ),
    );
    expect(fieldText('shootAt')).toBe(
      new Intl.DateTimeFormat('de', { dateStyle: 'medium', timeStyle: 'medium' }).format(
        new Date(withNotes.shootAt),
      ),
    );
    expect(fieldText('duration')).toBe(`${withNotes.durationMinutes} Minuten`);
    expect(fieldText('notes')).toBe(withNotes.notes);
    expect(fieldText('status')).not.toBe('');
    expect(fieldText('shootType')).not.toBe('');
    expect(await screen.findByTestId('orders-detail-customerName')).toBeDefined();
    expect(fieldText('customerName')).toBe(customer.name);
    if (customer.email !== undefined) {
      expect(fieldText('email')).toBe(customer.email);
    }
    expect(screen.getByTestId('orders-back').getAttribute('href')).toBe('/auftraege?page=2');
  });

  it.each(SHOOT_TYPE_FIELDS)(
    'shows the field of every shoot type: $shootType',
    async ({ shootType, key, value }) => {
      await applyTestState('example-data', { now: NOW });
      const order = await findOrder((candidate) => candidate.shootType === shootType);

      await renderDetail(order.id);

      await screen.findByTestId('orders-detail');
      expect(fieldText(key)).toBe(value(order));
    },
  );

  it.each([
    { case: 'unknown id', id: () => buildOrder().id },
    { case: 'malformed id', id: () => 'abc' },
  ])('shows not found for an unknown order: $case', async ({ id }) => {
    await applyTestState('example-data', { now: NOW });

    await renderDetail(id());

    const notFound = await screen.findByTestId('orders-detail-not-found');
    expect(within(notFound).getByTestId('orders-detail-list-link').getAttribute('href')).toBe(
      '/auftraege?page=2',
    );
    expect(screen.queryByTestId('orders-detail')).toBeNull();
  });

  it('shows the error state and retries', async () => {
    await applyTestState('example-data', { now: NOW });
    const order = await findOrder(() => true);
    server.use(
      http.get('/api/orders/:orderId', () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Service Unavailable',
            status: 503,
            errorCode: 'SERVICE_UNAVAILABLE',
          },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    await renderDetail(order.id);

    const retry = await screen.findByTestId('orders-detail-retry');
    expect(screen.getByTestId('orders-detail-error').contains(retry)).toBe(true);

    server.resetHandlers();
    await user.click(retry);

    expect((await screen.findByTestId('orders-detail-title')).textContent).toBe(order.title);
    expect(screen.queryByTestId('orders-detail-error')).toBeNull();
  });
});

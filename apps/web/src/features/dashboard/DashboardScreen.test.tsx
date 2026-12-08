import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { lazy } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { DashboardLayout, DashboardLayoutInput, type WidgetType } from '@studio-cockpit/schema';
import { getJson, sendJson } from '../../api/http.ts';
import { createI18n } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { ToastRegion } from '../../ui/ToastRegion.tsx';
import { DashboardScreen } from './DashboardScreen.tsx';
import type { WidgetDefinition, WidgetDefinitions } from './widgetRegistry.ts';

const PHONE_PATH = '/api/dashboard-layouts/PHONE';

const TEST_IDS = ['upcoming-orders', 'this-week', 'notes', 'network-simulator'];

function serviceUnavailable() {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      errorCode: 'SERVICE_UNAVAILABLE',
    },
    { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

async function renderScreen(definitions: WidgetDefinitions = new Map()) {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <DashboardScreen definitions={definitions} />
        <ToastRegion />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return queryClient;
}

async function renderDashboard(definitions: WidgetDefinitions = new Map()) {
  const queryClient = await renderScreen(definitions);
  await screen.findByTestId('dashboard-grid');
  return queryClient;
}

function cardOrder(): string[] {
  return [...screen.getByTestId('dashboard-grid').querySelectorAll('article')].map(
    (card) => card.getAttribute('data-testid')?.replace('dashboard-widget-', '') ?? '',
  );
}

async function storedTypes(): Promise<WidgetType[]> {
  const layout = await getJson(PHONE_PATH, DashboardLayout);
  return layout.widgets.map((widget) => widget.type);
}

function definition(type: WidgetType, component: WidgetDefinition['component']) {
  return [type, { type, component }] as const;
}

afterEach(() => {
  server.events.removeAllListeners();
});

describe('DashboardScreen', () => {
  it('shows the initial layout with a placeholder in every card', async () => {
    await renderDashboard();

    expect(cardOrder()).toEqual(TEST_IDS);
    expect(screen.getAllByTestId('dashboard-widget-placeholder')).toHaveLength(4);
    expect(
      within(screen.getByTestId('dashboard-widget-upcoming-orders')).getByRole('heading')
        .textContent,
    ).toBe('Nächste Aufträge');
  });

  it('shows the empty state for a layout without widgets', async () => {
    await sendJson(PHONE_PATH, { method: 'PUT', body: { widgets: [] } });
    const i18n = await createI18n('de');
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={new QueryClient()}>
          <DashboardScreen definitions={new Map()} />
        </QueryClientProvider>
      </I18nextProvider>,
    );

    const empty = await screen.findByTestId('dashboard-empty');

    expect(within(empty).getByTestId('dashboard-add').textContent).toBe('Widget hinzufügen');
    expect(screen.queryByTestId('dashboard-grid')).toBeNull();
    expect(screen.getAllByTestId('dashboard-add')).toHaveLength(1);
  });

  it('restores the previous layout when saving fails', async () => {
    server.use(http.put(PHONE_PATH, serviceUnavailable));
    const user = userEvent.setup();
    await renderDashboard();

    await user.click(screen.getByTestId('dashboard-remove-this-week'));

    expect(await screen.findAllByText('Das Layout wurde nicht gespeichert.')).not.toHaveLength(0);
    await waitFor(() => expect(cardOrder()).toEqual(TEST_IDS));
    expect(await storedTypes()).toEqual([
      'UPCOMING_ORDERS',
      'THIS_WEEK',
      'NOTES',
      'NETWORK_SIMULATOR',
    ]);
  });

  it('reads the layout again after saving', async () => {
    const reads: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'GET') {
        reads.push(new URL(request.url).pathname);
      }
    });
    const user = userEvent.setup();
    await renderDashboard();
    expect(reads).toEqual([PHONE_PATH]);

    await user.click(screen.getByTestId('dashboard-remove-this-week'));

    await waitFor(() => expect(reads).toEqual([PHONE_PATH, PHONE_PATH]));
    expect(cardOrder()).toEqual(['upcoming-orders', 'notes', 'network-simulator']);
    expect(await storedTypes()).toEqual(['UPCOMING_ORDERS', 'NOTES', 'NETWORK_SIMULATOR']);
  });

  it('saves changes in their order', async () => {
    const steps: string[] = [];
    const bodies: number[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PUT') {
        steps.push('start');
        const body = DashboardLayoutInput.parse(await request.clone().json());
        bodies.push(body.widgets.length);
      }
    });
    server.events.on('response:mocked', ({ request }) => {
      if (request.method === 'PUT') {
        steps.push('end');
      }
    });
    const user = userEvent.setup();
    await renderDashboard();

    await user.click(screen.getByTestId('dashboard-remove-this-week'));
    await user.click(screen.getByTestId('dashboard-remove-notes'));

    await waitFor(() => expect(steps).toEqual(['start', 'end', 'start', 'end']));
    expect(bodies).toEqual([3, 2]);
    await waitFor(async () =>
      expect(await storedTypes()).toEqual(['UPCOMING_ORDERS', 'NETWORK_SIMULATOR']),
    );
    expect(cardOrder()).toEqual(['upcoming-orders', 'network-simulator']);
  });

  it('restores a removed widget with undo', async () => {
    const user = userEvent.setup();
    await renderDashboard();

    await user.click(screen.getByTestId('dashboard-remove-this-week'));
    const [toast] = await screen.findAllByText('Diese Woche wurde entfernt.');
    const undo = toast
      ?.closest('[data-testid="ui-toast"]')
      ?.querySelector('[data-testid="ui-toast-undo"]');
    expect(undo).toBeInstanceOf(HTMLElement);
    await user.click(undo as HTMLElement);

    await waitFor(() => expect(cardOrder()).toEqual(TEST_IDS));
    await waitFor(async () =>
      expect(await storedTypes()).toEqual([
        'UPCOMING_ORDERS',
        'THIS_WEEK',
        'NOTES',
        'NETWORK_SIMULATOR',
      ]),
    );
  });

  it('shows the loading state until the widget is loaded', async () => {
    let resolveNotes: (module: { default: () => React.ReactNode }) => void = () => undefined;
    const notes = lazy(
      () =>
        new Promise<{ default: () => React.ReactNode }>((resolve) => {
          resolveNotes = resolve;
        }),
    );
    await renderDashboard(new Map([definition('NOTES', notes)]));

    const card = screen.getByTestId('dashboard-widget-notes');
    expect(within(card).getByTestId('dashboard-widget-loading')).toBeDefined();
    expect(within(card).queryByTestId('dashboard-widget-placeholder')).toBeNull();

    resolveNotes({ default: () => <p data-testid="notes-content">Inhalt</p> });

    expect(await within(card).findByTestId('notes-content')).toBeDefined();
    expect(within(card).queryByTestId('dashboard-widget-loading')).toBeNull();
  });

  it('shows the error state only in the card of a failing widget', async () => {
    const failing = lazy(() => Promise.reject(new Error('The chunk did not load.')));
    const throwing = lazy(() =>
      Promise.resolve({
        default: () => {
          throw new Error('The widget failed.');
        },
      }),
    );
    const working = lazy(() =>
      Promise.resolve({ default: () => <p data-testid="week-content">Woche</p> }),
    );
    await renderDashboard(
      new Map([
        definition('NOTES', failing),
        definition('NETWORK_SIMULATOR', throwing),
        definition('THIS_WEEK', working),
      ]),
    );

    const notes = screen.getByTestId('dashboard-widget-notes');
    const simulator = screen.getByTestId('dashboard-widget-network-simulator');
    expect(await within(notes).findByTestId('dashboard-widget-error')).toBeDefined();
    expect(await within(simulator).findByTestId('dashboard-widget-error')).toBeDefined();
    expect(
      await within(screen.getByTestId('dashboard-widget-this-week')).findByTestId('week-content'),
    ).toBeDefined();
    expect(
      within(screen.getByTestId('dashboard-widget-upcoming-orders')).getByTestId(
        'dashboard-widget-placeholder',
      ),
    ).toBeDefined();
    expect(screen.getAllByTestId('dashboard-widget-error')).toHaveLength(2);
    expect(cardOrder()).toEqual(TEST_IDS);
  });

  it('keeps the grid when reading the layout again fails', async () => {
    const queryClient = await renderDashboard();
    server.use(http.get(PHONE_PATH, serviceUnavailable));

    await queryClient.refetchQueries();

    await waitFor(() =>
      expect(queryClient.getQueryState(['dashboard-layouts', 'PHONE'])?.status).toBe('error'),
    );
    expect(cardOrder()).toEqual(TEST_IDS);
    expect(screen.queryByTestId('dashboard-error')).toBeNull();
    expect(screen.queryByTestId('dashboard-loading')).toBeNull();
  });

  it('shows the simulator below the error state', async () => {
    server.use(http.get(PHONE_PATH, serviceUnavailable));
    const simulator = lazy(() =>
      Promise.resolve({ default: () => <p data-testid="simulator-content">Simulator</p> }),
    );
    await renderScreen(
      new Map([
        definition('NETWORK_SIMULATOR', simulator),
        definition(
          'NOTES',
          lazy(() => Promise.resolve({ default: () => null })),
        ),
      ]),
    );

    const error = await screen.findByTestId('dashboard-error');
    const fallback = screen.getByTestId('dashboard-fallback');
    expect(error.compareDocumentPosition(fallback) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(fallback).getByRole('heading', { level: 2 }).textContent).toBe(
      'Netzwerk-Simulator',
    );
    expect(await within(fallback).findByTestId('simulator-content')).toBeDefined();
    expect(screen.queryByTestId('dashboard-grid')).toBeNull();
  });

  it('shows no fallback without a simulator widget', async () => {
    server.use(http.get(PHONE_PATH, serviceUnavailable));
    await renderScreen(
      new Map([
        definition(
          'NOTES',
          lazy(() => Promise.resolve({ default: () => null })),
        ),
      ]),
    );

    expect(await screen.findByTestId('dashboard-error')).toBeDefined();
    expect(screen.queryByTestId('dashboard-fallback')).toBeNull();
  });
});

import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BriefingDraft,
  Customer,
  Page,
  type BriefingDraftInput,
  type BriefingDraftValues,
} from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { createId } from '../../api/id.ts';
import { createI18n } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { ToastRegion } from '../../ui/ToastRegion.tsx';
import { BriefingScreen } from './BriefingScreen.tsx';
import { AUTOSAVE_DELAY_MS } from './useDraftAutosave.ts';
import { DRAFT_CHANNEL } from './useDraftSync.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const CustomerPage = Page(Customer);

function draftPath(draftId: string): string {
  return `/api/briefing-drafts/${draftId}`;
}

async function putDraft(draftId: string, input: BriefingDraftInput): Promise<number> {
  const response = await fetch(draftPath(draftId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return response.status;
}

async function readDraft(draftId: string): Promise<BriefingDraft> {
  const response = await fetch(draftPath(draftId));
  return BriefingDraft.parse(await response.json());
}

async function firstCustomerId(): Promise<string> {
  const response = await fetch('/api/customers?pageSize=1');
  const customer = CustomerPage.parse(await response.json()).items[0];
  if (customer === undefined) {
    throw new Error('The example data has no customer.');
  }
  return customer.id;
}

async function createDraft(values: BriefingDraftValues, currentStep: number): Promise<string> {
  const draftId = createId();
  expect(await putDraft(draftId, { revision: 0, currentStep, values })).toBe(201);
  return draftId;
}

async function completePortrait(): Promise<BriefingDraftValues> {
  return {
    shootType: 'PORTRAIT',
    customer: { kind: 'EXISTING', customerId: await firstCustomerId() },
    title: 'Bewerbung',
    shootAt: '2026-07-04T14:00:00+02:00',
    durationMinutes: 60,
    location: 'Hamburg',
    fee: { amountMinor: 25_000, currency: 'EUR' },
    personCount: 1,
  };
}

interface RecordedPut {
  revision: number;
  currentStep: number;
  values: BriefingDraftValues;
  status: number;
}

function recordPuts(draftId: string): RecordedPut[] {
  const puts: RecordedPut[] = [];
  const bodies = new Map<string, Promise<BriefingDraftInput>>();
  server.events.on('request:start', ({ request, requestId }) => {
    if (request.method === 'PUT' && new URL(request.url).pathname === draftPath(draftId)) {
      bodies.set(requestId, request.clone().json() as Promise<BriefingDraftInput>);
    }
  });
  server.events.on('response:mocked', ({ response, requestId }) => {
    const body = bodies.get(requestId);
    if (body !== undefined) {
      void body.then((input) => puts.push({ ...input, status: response.status }));
    }
  });
  return puts;
}

async function renderBriefing(draftId: string) {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/briefing/:draftId', element: <BriefingScreen /> },
      { path: '/auftraege/:orderId', element: <p data-testid="order-page" /> },
    ],
    { initialEntries: [`/briefing/${draftId}`] },
  );
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ToastRegion />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  await screen.findByTestId('briefing-form');
  return { router, queryClient };
}

function saveStatus(): HTMLElement {
  return screen.getByTestId('briefing-save-status');
}

beforeEach(async () => {
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  server.events.removeAllListeners();
  vi.useRealTimers();
});

describe('autosave', () => {
  it('sends changes in order with rising revisions', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const values = await completePortrait();
    const draftId = await createDraft(values, 2);
    const puts = recordPuts(draftId);
    server.use(
      http.put(draftPath(draftId), async () => {
        await gate;
      }),
    );
    const user = userEvent.setup();
    await renderBriefing(draftId);

    await user.type(screen.getByTestId('briefing-field-title'), ' Ada');
    await user.click(screen.getByTestId('briefing-back'));
    await user.click(screen.getByTestId('briefing-next'));
    await user.click(screen.getByTestId('briefing-back'));
    expect(saveStatus().textContent).toBe('Wird gespeichert …');
    release();

    await waitFor(() => expect(saveStatus().textContent).toBe('Gespeichert'));
    await waitFor(() => expect(puts).toHaveLength(3));
    expect(puts.map((put) => [put.revision, put.currentStep, put.status])).toEqual([
      [1, 1, 204],
      [2, 2, 204],
      [3, 1, 204],
    ]);
    expect(puts.every((put) => put.values.title === 'Bewerbung Ada')).toBe(true);
    expect((await readDraft(draftId)).revision).toBe(4);
  });

  it('saves once after a pause and sends nothing without a change', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ title: 'Bewerbung' }, 2);
    const puts = recordPuts(draftId);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    const title = screen.getByTestId('briefing-field-title');

    await user.type(title, 'x');
    await user.type(title, '{Backspace}');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2));
    expect(puts).toHaveLength(0);
    expect(saveStatus().textContent).toBe('Gespeichert');

    await user.type(title, ' für Ada');
    expect(saveStatus().textContent).toBe('Wird gespeichert …');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));

    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]?.values.title).toBe('Bewerbung für Ada');
    await waitFor(() => expect(saveStatus().textContent).toBe('Gespeichert'));
  });

  it('keeps rejected values out of the saved draft', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ shootType: 'PORTRAIT', personCount: 2 }, 3);
    const puts = recordPuts(draftId);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    const persons = screen.getByTestId('briefing-field-personCount');

    await user.clear(persons);
    await user.type(persons, '25');

    expect(screen.getByTestId('briefing-field-error-personCount').textContent).toContain(
      'Höchstens 20.',
    );
    expect(persons.getAttribute('aria-invalid')).toBe('true');
    await user.type(screen.getByTestId('briefing-field-notes'), 'Blumen');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]?.values).toEqual({ shootType: 'PORTRAIT', notes: 'Blumen' });
    expect(saveStatus().textContent).toBe('Nicht gespeichert');
  });

  it('shows the draft as saved again when a failed change is undone', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ title: 'Bewerbung' }, 2);
    server.use(
      http.put(draftPath(draftId), () =>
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
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    const title = screen.getByTestId('briefing-field-title');

    await user.type(title, 'x');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    await waitFor(() => expect(saveStatus().textContent).toBe('Nicht gespeichert'));
    await user.type(title, '{Backspace}');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));

    await waitFor(() => expect(saveStatus().textContent).toBe('Gespeichert'));
    expect(screen.queryByTestId('briefing-save-retry')).toBeNull();
  });
});

describe('server errors', () => {
  it('maps invalid params of the server to fields and steps', async () => {
    const values = await completePortrait();
    const draftId = await createDraft(
      { ...values, customer: { kind: 'NEW', name: 'Ada Beispiel' } },
      4,
    );
    server.use(
      http.post(`${draftPath(draftId)}/submit`, () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Bad Request',
            status: 400,
            errorCode: 'VALIDATION_FAILED',
            invalidParams: [
              { name: 'customer.name', code: 'REQUIRED' },
              { name: 'fee', code: 'REQUIRED' },
              { name: '$', code: 'INVALID_VALUE' },
            ],
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    await renderBriefing(draftId);

    await user.click(screen.getByTestId('briefing-submit'));

    const summary = await screen.findByTestId('briefing-error-summary');
    await waitFor(() => expect(document.activeElement).toBe(summary));
    expect(screen.getByTestId('briefing-step-heading').textContent).toContain('Kunde');
    expect(within(summary).getByRole('heading').textContent).toContain(
      'Bitte prüfen Sie 3 Angaben',
    );
    const links = within(summary).getAllByTestId('briefing-error-summary-link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Name: Bitte ausfüllen.',
      'Honorar: Bitte ausfüllen.',
    ]);
    expect(summary.textContent).toContain('Bitte prüfen Sie diese Angabe.');
    expect(screen.getByTestId('briefing-field-error-customer-name').textContent).toContain(
      'Bitte ausfüllen.',
    );
    expect(
      screen.getByTestId('briefing-field-customer-name').getAttribute('aria-describedby'),
    ).toBe('briefing-customer-name-error');

    await user.click(links[1] as HTMLElement);

    expect(screen.getByTestId('briefing-step-heading').textContent).toContain('Details');
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('briefing-field-fee-amountMinor')),
    );
    expect(screen.getByTestId('briefing-field-error-fee-amountMinor').textContent).toContain(
      'Bitte ausfüllen.',
    );
  });

  it('shows the same text for a browser check and a server error', async () => {
    const draftId = await createDraft({ customer: { kind: 'NEW' } }, 1);
    const user = userEvent.setup();
    await renderBriefing(draftId);

    await user.click(screen.getByTestId('briefing-next'));

    expect((await screen.findByTestId('briefing-field-error-customer-name')).textContent).toContain(
      'Bitte ausfüllen.',
    );
    expect(screen.getByTestId('briefing-error-summary-link').textContent).toContain(
      'Name: Bitte ausfüllen.',
    );
  });

  it('keeps the form after a failed submit', async () => {
    const draftId = await createDraft(await completePortrait(), 4);
    server.use(
      http.post(`${draftPath(draftId)}/submit`, () =>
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
    const { router } = await renderBriefing(draftId);

    await user.click(screen.getByTestId('briefing-submit'));

    expect((await screen.findByTestId('briefing-submit-error')).textContent).toContain(
      'Das Briefing wurde nicht abgeschickt.',
    );
    expect(router.state.location.pathname).toBe(`/briefing/${draftId}`);
    expect(screen.getByTestId('briefing-review').textContent).toContain('Bewerbung');
    expect(screen.getByTestId('briefing-submit').hasAttribute('disabled')).toBe(false);
    expect((await readDraft(draftId)).values.title).toBe('Bewerbung');
  });

  it('opens the order after a submit', async () => {
    const draftId = await createDraft(await completePortrait(), 4);
    const user = userEvent.setup();
    const { router } = await renderBriefing(draftId);

    await user.click(screen.getByTestId('briefing-submit'));

    await screen.findByTestId('order-page');
    expect((await screen.findByTestId('ui-toast')).textContent).toContain('Auftrag angelegt.');
    expect(router.state.location.pathname).toMatch(/^\/auftraege\/[0-9a-f-]{36}$/);
    expect((await fetch(draftPath(draftId))).status).toBe(404);
  });
});

describe('second tab', () => {
  it('shows the conflict notice after a stale save', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    expect(
      await putDraft(draftId, { revision: 1, currentStep: 2, values: { title: 'Andere' } }),
    ).toBe(204);

    await user.type(screen.getByTestId('briefing-field-title'), ' Meine');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));

    expect((await screen.findByTestId('briefing-conflict')).textContent).toContain(
      'Dieser Entwurf wurde in einem anderen Tab geändert.',
    );
    await waitFor(() =>
      expect(screen.getByTestId('briefing-conflict-load').hasAttribute('disabled')).toBe(false),
    );
  });

  it('loads the other version', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    const puts = recordPuts(draftId);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    await putDraft(draftId, { revision: 1, currentStep: 2, values: { title: 'Andere' } });
    const title = screen.getByTestId('briefing-field-title');
    await user.type(title, ' Meine');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    const load = await screen.findByTestId('briefing-conflict-load');
    await waitFor(() => expect(load.hasAttribute('disabled')).toBe(false));

    await user.click(load);

    expect((title as HTMLInputElement).value).toBe('Andere');
    expect(screen.queryByTestId('briefing-conflict')).toBeNull();
    await user.type(title, '!');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    await waitFor(() => expect(puts.at(-1)?.status).toBe(204));
    expect(puts.at(-1)?.revision).toBe(2);
    expect((await readDraft(draftId)).values.title).toBe('Andere!');
  });

  it('keeps the own version', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    const puts = recordPuts(draftId);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderBriefing(draftId);
    await putDraft(draftId, { revision: 1, currentStep: 2, values: { title: 'Andere' } });
    await user.type(screen.getByTestId('briefing-field-title'), ' Meine');
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));
    const keep = await screen.findByTestId('briefing-conflict-keep');
    await waitFor(() => expect(keep.hasAttribute('disabled')).toBe(false));

    await user.click(keep);

    await waitFor(() => expect(saveStatus().textContent).toBe('Gespeichert'));
    expect(puts.at(-1)).toMatchObject({ revision: 2, status: 204 });
    expect((await readDraft(draftId)).values.title).toBe('Erste Fassung Meine');
  });

  it('takes a broadcast update without local changes', async () => {
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    await renderBriefing(draftId);
    const channel = new BroadcastChannel(DRAFT_CHANNEL);

    try {
      await putDraft(draftId, { revision: 1, currentStep: 2, values: { title: 'Andere' } });
      channel.postMessage({ draftId, revision: 2 });

      await waitFor(() =>
        expect((screen.getByTestId('briefing-field-title') as HTMLInputElement).value).toBe(
          'Andere',
        ),
      );
      expect(screen.queryByTestId('briefing-conflict')).toBeNull();
      expect(saveStatus().textContent).toBe('Gespeichert');
    } finally {
      channel.close();
    }
  });

  it('shows a removed draft as gone', async () => {
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    await renderBriefing(draftId);
    const channel = new BroadcastChannel(DRAFT_CHANNEL);

    try {
      await fetch(draftPath(draftId), { method: 'DELETE' });
      channel.postMessage({ draftId, revision: 1 });

      expect((await screen.findByTestId('briefing-gone')).textContent).toContain(
        'Dieser Entwurf wurde abgeschickt oder entfernt.',
      );
    } finally {
      channel.close();
    }
  });
});

describe('states', () => {
  it('shows not found for a malformed and an unknown draft id', async () => {
    const requests: string[] = [];
    server.events.on('request:start', ({ request }) => {
      requests.push(new URL(request.url).pathname);
    });
    const i18n = await createI18n('de');
    const router = createMemoryRouter(
      [{ path: '/briefing/:draftId', element: <BriefingScreen /> }],
      {
        initialEntries: ['/briefing/abc'],
      },
    );
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <RouterProvider router={router} />
          <ToastRegion />
        </QueryClientProvider>
      </I18nextProvider>,
    );

    expect(await screen.findByTestId('briefing-not-found')).toBeTruthy();
    expect(requests).toEqual([]);

    await act(() => router.navigate(`/briefing/${createId()}`));

    expect(await screen.findByTestId('briefing-not-found')).toBeTruthy();
    expect(requests).toHaveLength(1);
  });

  it('shows the error state and loads again on retry', async () => {
    const draftId = await createDraft({ title: 'Erste Fassung' }, 2);
    server.use(
      http.get(
        draftPath(draftId),
        () =>
          HttpResponse.json(
            {
              type: 'about:blank',
              title: 'Service Unavailable',
              status: 503,
              errorCode: 'SERVICE_UNAVAILABLE',
            },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        { once: true },
      ),
    );
    const i18n = await createI18n('de');
    const router = createMemoryRouter(
      [{ path: '/briefing/:draftId', element: <BriefingScreen /> }],
      {
        initialEntries: [`/briefing/${draftId}`],
      },
    );
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <RouterProvider router={router} />
          <ToastRegion />
        </QueryClientProvider>
      </I18nextProvider>,
    );

    await user.click(await screen.findByTestId('briefing-retry'));

    expect(await screen.findByTestId('briefing-form')).toBeTruthy();
  });
});

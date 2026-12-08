import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { BriefingDraft } from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { createId } from '../../api/id.ts';
import { createI18n } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { ToastRegion } from '../../ui/ToastRegion.tsx';
import { DraftListScreen } from './DraftListScreen.tsx';

const NOW = new Date('2026-06-15T10:00:00.000Z');

async function renderList() {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/briefing', element: <DraftListScreen /> },
      { path: '/briefing/:draftId', element: <p data-testid="draft-page" /> },
    ],
    { initialEntries: ['/briefing'] },
  );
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

beforeEach(async () => {
  await applyTestState('example-data', { now: NOW });
});

describe('DraftListScreen', () => {
  it('shows the error state and loads again on retry', async () => {
    server.use(
      http.get(
        '/api/briefing-drafts',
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
    const user = userEvent.setup();
    await renderList();

    const error = await screen.findByTestId('briefing-list-error');
    expect(error.textContent).toContain('Entwürfe nicht geladen');
    await user.click(screen.getByTestId('briefing-list-retry'));

    expect((await screen.findByTestId('briefing-list-empty')).textContent).toContain(
      'Noch keine Entwürfe',
    );
  });

  it('lists drafts with title, shoot type and step', async () => {
    const draftId = createId();
    await fetch(`/api/briefing-drafts/${draftId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision: 0, currentStep: 2, values: { shootType: 'WEDDING' } }),
    });
    await renderList();

    const item = await screen.findByTestId('briefing-draft-item');

    expect(item.getAttribute('data-draft-id')).toBe(draftId);
    expect(within(item).getByTestId('briefing-draft-title').textContent).toBe('Ohne Titel');
    expect(item.textContent).toContain('Hochzeit');
    expect(within(item).getByTestId('briefing-draft-step').textContent).toBe('Schritt 3 von 5');
    expect(within(item).getByTestId('briefing-draft-remove').getAttribute('aria-label')).toBe(
      'Entwurf entfernen: Ohne Titel',
    );
  });

  it('creates a draft and opens it', async () => {
    const user = userEvent.setup();
    const router = await renderList();
    await screen.findByTestId('briefing-list-empty');

    await user.click(screen.getByTestId('briefing-new'));

    await screen.findByTestId('draft-page');
    const draftId = router.state.location.pathname.split('/').at(-1) ?? '';
    const response = await fetch(`/api/briefing-drafts/${draftId}`);
    expect(response.status).toBe(200);
    expect(BriefingDraft.parse(await response.json())).toMatchObject({
      revision: 1,
      currentStep: 0,
      values: {},
    });
  });

  it('removes a draft from the list', async () => {
    const draftId = createId();
    await fetch(`/api/briefing-drafts/${draftId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision: 0, currentStep: 0, values: { title: 'Hochzeit Ada' } }),
    });
    const user = userEvent.setup();
    await renderList();

    await user.click(await screen.findByTestId('briefing-draft-remove'));

    await screen.findByTestId('briefing-list-empty');
    expect((await screen.findByTestId('ui-toast')).textContent).toContain('Entwurf entfernt.');
    await waitFor(async () =>
      expect((await fetch(`/api/briefing-drafts/${draftId}`)).status).toBe(404),
    );
  });
});

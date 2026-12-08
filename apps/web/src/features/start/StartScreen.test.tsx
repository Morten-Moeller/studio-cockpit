import '../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../i18n/i18n.ts';
import { server } from '../../test/setup.ts';
import { StartScreen } from './StartScreen.tsx';

async function renderStartScreen() {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <StartScreen />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

function formatInGerman(value: string): string {
  return new Intl.DateTimeFormat('de', { dateStyle: 'medium', timeStyle: 'medium' }).format(
    new Date(value),
  );
}

describe('StartScreen', () => {
  it('shows the loading state', async () => {
    await renderStartScreen();

    const loading = screen.getByTestId('start-loading');
    expect(screen.getByRole('status')).toBe(loading);
    expect(loading.textContent).toBe('Demo-Status wird geladen …');
    const bars = loading.querySelectorAll('[data-testid="ui-skeleton-bar"]');
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(bar.getAttribute('aria-hidden')).toBe('true');
    }
    expect(screen.queryByTestId('start-status')).toBeNull();

    await screen.findByTestId('start-status');
    expect(screen.queryByTestId('start-loading')).toBeNull();
  });

  it('shows the demo status from the mock api', async () => {
    await renderStartScreen();

    const createdAt = await screen.findByTestId('start-created-at');

    const value = createdAt.getAttribute('datetime') ?? '';
    expect(Number.isNaN(Date.parse(value))).toBe(false);
    expect(createdAt.textContent).toBe(formatInGerman(value));
    expect(screen.getByTestId('start-schema-version').textContent).toBe('2');
  });

  it('shows the error state and loads again on retry', async () => {
    server.use(
      http.get('/api/status', () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Internal Server Error',
            status: 500,
            errorCode: 'INTERNAL_ERROR',
          },
          { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    await renderStartScreen();

    const retry = await screen.findByTestId('start-retry');
    expect(screen.getByRole('alert')).toBe(screen.getByTestId('start-error'));
    expect(screen.getByTestId('start-error').contains(retry)).toBe(true);
    expect(retry.textContent).toBe('Erneut versuchen');
    expect(screen.queryByTestId('start-status')).toBeNull();

    server.resetHandlers();
    await user.click(retry);

    await screen.findByTestId('start-created-at');
    expect(screen.queryByTestId('start-error')).toBeNull();
  });
});

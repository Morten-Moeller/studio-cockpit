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

    expect(screen.getByTestId('start-loading')).toBeDefined();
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
    expect(screen.getByTestId('start-schema-version').textContent).toBe('1');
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
    expect(screen.getByTestId('start-error')).toBeDefined();
    expect(retry.textContent).toBe('Erneut versuchen');
    expect(screen.queryByTestId('start-status')).toBeNull();

    server.resetHandlers();
    await user.click(retry);

    await screen.findByTestId('start-created-at');
    expect(screen.queryByTestId('start-error')).toBeNull();
  });
});

import '../test/uiSdk.ts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n, type Language } from '../i18n/i18n.ts';
import { EmptyState } from './EmptyState.tsx';
import { ErrorState } from './ErrorState.tsx';

async function renderWithI18n(element: React.ReactElement, language: Language = 'de') {
  const i18n = await createI18n(language);
  render(<I18nextProvider i18n={i18n}>{element}</I18nextProvider>);
}

describe('EmptyState', () => {
  it('renders the empty state with its action', async () => {
    const user = userEvent.setup();
    const onRestore = vi.fn();
    await renderWithI18n(
      <EmptyState
        title="Keine Beispiele"
        text="Alle Einträge sind entfernt."
        testId="empty"
        action={
          <button type="button" onClick={onRestore}>
            Wiederherstellen
          </button>
        }
      />,
    );

    const empty = screen.getByTestId('empty');
    expect(empty.textContent).toContain('Keine Beispiele');
    expect(empty.textContent).toContain('Alle Einträge sind entfernt.');
    expect(empty.getAttribute('role')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Wiederherstellen' }));

    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('renders the empty state without an action', async () => {
    await renderWithI18n(<EmptyState title="Leer" text="Nichts da." />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('ErrorState', () => {
  it.each([
    { language: 'de', retry: 'Erneut versuchen' },
    { language: 'en', retry: 'Try again' },
  ] as const)(
    'renders the error state with its retry action in $language',
    async ({ language, retry }) => {
      const user = userEvent.setup();
      const onRetry = vi.fn();
      await renderWithI18n(
        <ErrorState
          title="Nicht verfügbar"
          text="Laden fehlgeschlagen."
          onRetry={onRetry}
          testId="error"
          retryTestId="retry"
        />,
        language,
      );

      const alert = screen.getByRole('alert');
      expect(alert).toBe(screen.getByTestId('error'));
      expect(alert.textContent).toContain('Nicht verfügbar');
      expect(alert.textContent).toContain('Laden fehlgeschlagen.');
      const button = screen.getByTestId('retry');
      expect(button.textContent).toBe(retry);

      await user.click(button);

      expect(onRetry).toHaveBeenCalledTimes(1);
    },
  );

  it('renders the error state without a retry action', async () => {
    await renderWithI18n(<ErrorState title="Nicht verfügbar" text="Laden fehlgeschlagen." />);

    expect(screen.getByRole('alert')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

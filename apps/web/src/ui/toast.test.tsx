import '../test/uiSdk.ts';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createI18n, type Language } from '../i18n/i18n.ts';
import { showToast, toaster } from './toast.ts';
import { ToastRegion } from './ToastRegion.tsx';

async function renderRegion(language: Language = 'de') {
  const i18n = await createI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <ToastRegion />
    </I18nextProvider>,
  );
}

afterEach(() => {
  act(() => {
    toaster.dismiss();
  });
});

describe('showToast', () => {
  it('shows a toast with undo and calls it once', async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    await renderRegion();

    act(() => {
      showToast({ title: 'Hochzeit Berger entfernt', undo });
    });

    const toast = await screen.findByTestId('ui-toast');
    expect(toast.textContent).toContain('Hochzeit Berger entfernt');
    const button = within(toast).getByTestId('ui-toast-undo');
    expect(button.textContent).toBe('Rückgängig');

    await user.click(button);

    expect(undo).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(screen.queryByTestId('ui-toast')).toBeNull());
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('shows a toast without an action', async () => {
    await renderRegion();

    act(() => {
      showToast({ title: 'Gespeichert', description: 'Alles da.' });
    });

    const toast = await screen.findByTestId('ui-toast');
    expect(toast.textContent).toContain('Gespeichert');
    expect(toast.textContent).toContain('Alles da.');
    expect(within(toast).queryByRole('button')).toBeNull();
  });

  it.each([
    { language: 'de', region: 'Benachrichtigungen', undo: 'Rückgängig' },
    { language: 'en', region: 'Notifications', undo: 'Undo' },
  ] as const)('names the region in $language', async ({ language, region, undo }) => {
    await renderRegion(language);

    act(() => {
      showToast({ title: 'Removed', undo: () => undefined });
    });

    expect(await screen.findByRole('region', { name: region })).toBe(
      screen.getByTestId('ui-toast-region'),
    );
    expect(screen.getByTestId('ui-toast-undo').textContent).toBe(undo);
  });
});

import '../test/uiSdk.ts';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import { CommandPalette } from './CommandPalette.tsx';
import type { NavigationEntry } from './navigation.ts';

function Icon() {
  return <svg aria-hidden="true" />;
}

const entries: NavigationEntry[] = [
  {
    path: '/zweite',
    namespace: 'app',
    labelKey: 'notFound.title',
    icon: Icon,
    order: 7,
    searchParam: 'suche',
  },
  { path: '/erste', namespace: 'shell', labelKey: 'appName', icon: Icon, order: 3 },
];

async function renderPalette() {
  const onShowShortcuts = vi.fn<() => void>();
  const i18n = await createI18n('de');
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <CommandPalette entries={entries} onShowShortcuts={onShowShortcuts} />,
      },
    ],
    { initialEntries: ['/'] },
  );
  render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>,
  );
  return { router, onShowShortcuts };
}

function visibleItems(): HTMLElement[] {
  return screen.getAllByTestId('ui-command-item').filter((item) => !item.hidden);
}

describe('CommandPalette', () => {
  it('lists exactly the navigation entries it receives in their order', async () => {
    const user = userEvent.setup();
    await renderPalette();

    await user.click(screen.getByRole('button', { name: 'Suchen' }));

    await screen.findByTestId('ui-command');
    expect(visibleItems().map((item) => item.textContent)).toEqual([
      'Gehe zu Studio Cockpit',
      'Gehe zu Seite nicht gefunden',
      'Tastenkürzel anzeigen',
    ]);
    expect(visibleItems().map((item) => item.getAttribute('data-value'))).toEqual([
      'go:/erste',
      'go:/zweite',
      'shortcuts',
    ]);
  });

  it('offers a search only for entries with a search parameter and a text', async () => {
    const user = userEvent.setup();
    const { router } = await renderPalette();
    await user.click(screen.getByTestId('shell-command-open'));
    const input = await screen.findByRole('combobox', { name: 'Befehl oder Seite suchen' });

    expect(
      screen.queryAllByTestId('ui-command-item').map((item) => item.dataset.value),
    ).not.toContain('search:/zweite');

    await user.type(input, '  Hochzeit & Feier ');

    await waitFor(() => {
      expect(visibleItems().map((item) => item.textContent)).toEqual([
        'Seite nicht gefunden durchsuchen: „Hochzeit & Feier“',
      ]);
    });
    expect(
      screen.queryAllByTestId('ui-command-item').map((item) => item.dataset.value),
    ).not.toContain('search:/erste');

    await user.keyboard('{Enter}');

    expect(router.state.location.pathname).toBe('/zweite');
    expect(new URLSearchParams(router.state.location.search).get('suche')).toBe('Hochzeit & Feier');
    expect(screen.queryByTestId('ui-command')).toBeNull();
  });

  it('opens the shortcut help after the palette closes', async () => {
    const user = userEvent.setup();
    const { onShowShortcuts } = await renderPalette();
    await user.click(screen.getByTestId('shell-command-open'));
    await screen.findByTestId('ui-command');

    const item = visibleItems().find((element) => element.dataset.value === 'shortcuts');
    await user.click(item as HTMLElement);

    expect(screen.queryByTestId('ui-command')).toBeNull();
    await waitFor(() => {
      expect(onShowShortcuts).toHaveBeenCalledOnce();
    });
  });
});

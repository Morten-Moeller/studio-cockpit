import '../test/uiSdk.ts';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { createI18n, LANGUAGE_STORAGE_KEY } from '../i18n/i18n.ts';
import { AppShell } from './AppShell.tsx';
import { COLOR_SCHEME_STORAGE_KEY } from './colorScheme.ts';
import type { NavigationEntry } from './navigation.ts';

function FirstIcon() {
  return <svg data-testid="first-icon" aria-hidden="true" />;
}

function SecondIcon() {
  return <svg data-testid="second-icon" aria-hidden="true" />;
}

const entries: NavigationEntry[] = [
  { path: '/second', namespace: 'app', labelKey: 'notFound.title', icon: SecondIcon, order: 2 },
  { path: '/', namespace: 'start', labelKey: 'navigation.label', icon: FirstIcon, order: 1 },
];

async function renderShell(path = '/') {
  const i18n = await createI18n('de');
  const router = createMemoryRouter(
    [
      {
        element: <AppShell entries={entries} />,
        children: [
          { path: '/', element: <p data-testid="first-screen" /> },
          { path: '/second', element: <p data-testid="second-screen" /> },
          { path: '/second/:id', element: <p data-testid="second-detail-screen" /> },
          { path: '/form', element: <input aria-label="Text" data-testid="text-field" /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>,
  );
  return i18n;
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'de';
  delete document.documentElement.dataset.colorScheme;
});

describe('AppShell', () => {
  it('shows the navigation entries in their order and marks the current one', async () => {
    const user = userEvent.setup();
    await renderShell('/');

    const links = screen.getAllByTestId('shell-nav-link');
    expect(links.map((link) => link.textContent)).toEqual(['Start', 'Seite nicht gefunden']);
    expect(within(links[0] as HTMLElement).getByTestId('first-icon')).toBeDefined();
    expect(within(links[1] as HTMLElement).getByTestId('second-icon')).toBeDefined();
    expect(links[0]?.getAttribute('aria-current')).toBe('page');
    expect(links[1]?.getAttribute('aria-current')).toBeNull();

    await user.click(links[1] as HTMLElement);

    expect(await screen.findByTestId('second-screen')).toBeDefined();
    expect(links[0]?.getAttribute('aria-current')).toBeNull();
    expect(links[1]?.getAttribute('aria-current')).toBe('page');
  });

  it('marks the entry of a nested path as the current page', async () => {
    await renderShell('/second/42');

    expect(await screen.findByTestId('second-detail-screen')).toBeDefined();
    const links = screen.getAllByTestId('shell-nav-link');
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page']);
  });

  it('renders the content in one main element', async () => {
    await renderShell('/');

    const main = screen.getByTestId('shell-main');
    expect(document.querySelectorAll('main')).toHaveLength(1);
    expect(main.id).toBe('content');
    expect(main.contains(screen.getByTestId('first-screen'))).toBe(true);
  });

  it('renders the region of the notifications once', async () => {
    await renderShell('/');

    const region = screen.getByTestId('ui-toast-region');
    expect(screen.getAllByTestId('ui-toast-region')).toHaveLength(1);
    expect(screen.getByTestId('shell-main').contains(region)).toBe(false);
  });

  it('moves the focus to the content with the skip link', async () => {
    const user = userEvent.setup();
    await renderShell('/');

    await user.tab();
    expect(document.activeElement).toBe(screen.getByTestId('shell-skip-link'));

    await user.keyboard('{Enter}');

    expect(document.activeElement).toBe(screen.getByTestId('shell-main'));
  });

  it('stores the chosen colour scheme and sets it on the document', async () => {
    const user = userEvent.setup();
    await renderShell('/');

    const select = screen.getByTestId('shell-color-scheme');
    expect((select as HTMLSelectElement).value).toBe('system');
    expect(screen.getByRole('combobox', { name: 'Farbschema' })).toBe(select);

    await user.selectOptions(select, 'dark');

    expect(localStorage.getItem(COLOR_SCHEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.colorScheme).toBe('dark');

    await user.selectOptions(select, 'light');

    expect(localStorage.getItem(COLOR_SCHEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.colorScheme).toBe('light');
  });

  it('starts with the stored colour scheme', async () => {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, 'dark');
    await renderShell('/');

    expect((screen.getByTestId('shell-color-scheme') as HTMLSelectElement).value).toBe('dark');
  });

  it('shows the texts of the shell in German and English', async () => {
    const user = userEvent.setup();
    const i18n = await renderShell('/');

    expect(screen.getByTestId('shell-skip-link').textContent).toBe('Zum Inhalt springen');
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeDefined();
    expect(screen.getByTestId('shell-app-name').textContent).toBe('Studio Cockpit');
    expect(screen.getByRole('combobox', { name: 'Sprache' })).toBeDefined();
    expect(
      within(screen.getByTestId('shell-color-scheme'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['System', 'Hell', 'Dunkel']);

    await user.selectOptions(screen.getByTestId('shell-language'), 'en');

    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(screen.getByTestId('shell-skip-link').textContent).toBe('Skip to content');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Color scheme' })).toBeDefined();
    expect(screen.getAllByTestId('shell-nav-link')[0]?.textContent).toBe('Home');
    expect(
      within(screen.getByTestId('shell-color-scheme'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['System', 'Light', 'Dark']);
    expect(
      within(screen.getByTestId('shell-language'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Deutsch', 'English']);
  });

  it('opens the shortcut help with the question mark key', async () => {
    const user = userEvent.setup();
    await renderShell('/');

    await user.keyboard('?');

    const help = await screen.findByTestId('ui-shortcut-help');
    expect(
      within(help)
        .getAllByTestId('ui-shortcut-item')
        .map((item) => (item.textContent ?? '').replace(/[\u2066\u2069]/g, '')),
    ).toEqual(['Strg+KBefehlspalette öffnen', '?Tastenkürzel anzeigen']);

    await user.keyboard('{Escape}');

    expect(screen.queryByTestId('ui-shortcut-help')).toBeNull();
  });

  it('types the question mark into a text field without the shortcut help', async () => {
    const user = userEvent.setup();
    await renderShell('/form');

    await user.click(screen.getByTestId('text-field'));
    await user.keyboard('?');

    expect((screen.getByTestId('text-field') as HTMLInputElement).value).toBe('?');
    expect(screen.queryByTestId('ui-shortcut-help')).toBeNull();
  });
});

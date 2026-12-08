import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import { routes } from './router.tsx';
import routerSource from './router.tsx?raw';

async function renderPath(path: string) {
  const i18n = await createI18n('de');
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

describe('router', () => {
  it('registers the route of every feature directory', () => {
    const modules = import.meta.glob<{ route: RouteObject }>('/src/features/*/route.tsx', {
      eager: true,
    });
    const features = Object.keys(modules).map((path) => path.split('/')[3]);

    expect(features).toContain('start');
    for (const module of Object.values(modules)) {
      expect(routes).toContain(module.route);
    }
    for (const feature of features) {
      expect(routerSource).not.toContain(`/${feature}/`);
    }
  });

  it('shows the start screen for the root path', async () => {
    await renderPath('/');

    expect(await screen.findByTestId('start-screen')).toBeDefined();
  });

  it('shows the not found screen with a link to the start screen for an unknown path', async () => {
    await renderPath('/gibt-es-nicht');

    expect(await screen.findByTestId('not-found-screen')).toBeDefined();
    expect(screen.getByTestId('not-found-home-link').getAttribute('href')).toBe('/');
  });
});

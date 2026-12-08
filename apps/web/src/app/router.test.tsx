import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import type { NavigationEntry } from '../shell/navigation.ts';
import { navigationEntries, routes, shellRoutes } from './router.tsx';
import routerSource from './router.tsx?raw';

interface RouteModule {
  route: RouteObject;
  navigation?: NavigationEntry;
}

const modules = import.meta.glob<RouteModule>('/src/features/*/route.tsx', { eager: true });
const features = Object.keys(modules).map((path) => path.split('/')[3]);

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
    expect(features).toContain('start');
    expect(routes).toHaveLength(1);
    expect(routes[0]?.children).toBe(shellRoutes);
    for (const module of Object.values(modules)) {
      expect(shellRoutes).toContain(module.route);
    }
    for (const feature of features) {
      expect(routerSource).not.toContain(`/${feature}/`);
    }
  });

  it('collects the navigation entry of every feature directory', () => {
    const declared = Object.values(modules).flatMap((module) =>
      module.navigation === undefined ? [] : [module.navigation],
    );

    expect(modules['/src/features/start/route.tsx']?.navigation).toBeDefined();
    expect(navigationEntries).toHaveLength(declared.length);
    for (const entry of declared) {
      expect(navigationEntries).toContain(entry);
    }
  });

  it('shows the start screen for the root path inside the shell', async () => {
    await renderPath('/');

    const main = screen.getByTestId('shell-main');
    expect(main.contains(await screen.findByTestId('start-screen'))).toBe(true);
    expect(document.querySelectorAll('main')).toHaveLength(1);
  });

  it('shows the not found screen with a link to the start screen for an unknown path', async () => {
    await renderPath('/gibt-es-nicht');

    const notFound = await screen.findByTestId('not-found-screen');
    expect(screen.getByTestId('shell-main').contains(notFound)).toBe(true);
    expect(document.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByTestId('not-found-home-link').getAttribute('href')).toBe('/');
  });
});

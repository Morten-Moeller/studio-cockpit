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
const routeSources = import.meta.glob<string>('/src/features/*/route.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const features = Object.keys(modules).map((path) => path.split('/')[3]);

function leafRoutes(route: RouteObject): RouteObject[] {
  return route.children === undefined ? [route] : route.children.flatMap(leafRoutes);
}

function allRoutes(route: RouteObject): RouteObject[] {
  return [route, ...(route.children ?? []).flatMap(allRoutes)];
}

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
    expect(
      [...navigationEntries]
        .sort((first, second) => first.order - second.order)
        .map((entry) => [entry.namespace, entry.order]),
    ).toEqual([
      ['start', 0],
      ['dashboard', 1],
      ['orders', 2],
      ['briefing', 3],
    ]);
  });

  it('loads every feature screen lazily', () => {
    const featureRoutes = shellRoutes.filter((route) => route.path !== '*');

    expect(featureRoutes).toHaveLength(Object.keys(modules).length);
    for (const route of featureRoutes.flatMap(allRoutes)) {
      expect(route.element, route.path).toBeUndefined();
      expect(route.Component, route.path).toBeUndefined();
    }
    for (const route of featureRoutes.flatMap(leafRoutes)) {
      expect(route.lazy, route.path).toBeDefined();
    }
    expect(Object.keys(routeSources)).toHaveLength(Object.keys(modules).length);
    for (const [path, source] of Object.entries(routeSources)) {
      expect(source, path).not.toMatch(/^import[^;]*Screen\.tsx';$/m);
    }
  });

  it('shows the start screen for the root path inside the shell', async () => {
    await renderPath('/');

    const main = await screen.findByTestId('shell-main');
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

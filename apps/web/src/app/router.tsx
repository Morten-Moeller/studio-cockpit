import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '../shell/AppShell.tsx';
import type { NavigationEntry } from '../shell/navigation.ts';
import { NotFoundScreen } from './NotFoundScreen.tsx';

interface RouteModule {
  route: RouteObject;
  navigation?: NavigationEntry;
}

const modules = import.meta.glob<RouteModule>('../features/*/route.tsx', { eager: true });

export const navigationEntries: NavigationEntry[] = Object.values(modules).flatMap((module) =>
  module.navigation === undefined ? [] : [module.navigation],
);

export const shellRoutes: RouteObject[] = [
  ...Object.values(modules).map((module) => module.route),
  { path: '*', element: <NotFoundScreen /> },
];

export const routes: RouteObject[] = [
  { element: <AppShell entries={navigationEntries} />, children: shellRoutes },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}

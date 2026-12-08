import { createBrowserRouter, type RouteObject } from 'react-router';
import { NotFoundScreen } from './NotFoundScreen.tsx';

interface RouteModule {
  route: RouteObject;
}

const modules = import.meta.glob<RouteModule>('../features/*/route.tsx', { eager: true });

export const routes: RouteObject[] = [
  ...Object.values(modules).map((module) => module.route),
  { path: '*', element: <NotFoundScreen /> },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}

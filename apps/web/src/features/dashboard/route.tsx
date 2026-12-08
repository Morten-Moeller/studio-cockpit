import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { DashboardIcon } from './DashboardIcon.tsx';
import { DashboardScreen } from './DashboardScreen.tsx';

export const route: RouteObject = { path: '/dashboard', element: <DashboardScreen /> };

export const navigation: NavigationEntry = {
  path: '/dashboard',
  namespace: 'dashboard',
  labelKey: 'navigation.label',
  icon: DashboardIcon,
  order: 1,
};

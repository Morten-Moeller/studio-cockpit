import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { OrdersIcon } from './OrdersIcon.tsx';

export const route: RouteObject = {
  path: '/auftraege/:orderId?',
  lazy: {
    Component: async () => (await import('./OrdersScreen.tsx')).OrdersScreen,
  },
};

export const navigation: NavigationEntry = {
  path: '/auftraege',
  namespace: 'orders',
  labelKey: 'navigation.label',
  icon: OrdersIcon,
  order: 2,
  searchParam: 'q',
};

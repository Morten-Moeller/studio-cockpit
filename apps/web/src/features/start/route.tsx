import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { StartIcon } from './StartIcon.tsx';

export const route: RouteObject = {
  path: '/',
  lazy: {
    Component: async () => (await import('./StartScreen.tsx')).StartScreen,
  },
};

export const navigation: NavigationEntry = {
  path: '/',
  namespace: 'start',
  labelKey: 'navigation.label',
  icon: StartIcon,
  order: 0,
};

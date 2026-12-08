import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { StartIcon } from './StartIcon.tsx';
import { StartScreen } from './StartScreen.tsx';

export const route: RouteObject = { path: '/', element: <StartScreen /> };

export const navigation: NavigationEntry = {
  path: '/',
  namespace: 'start',
  labelKey: 'navigation.label',
  icon: StartIcon,
  order: 0,
};

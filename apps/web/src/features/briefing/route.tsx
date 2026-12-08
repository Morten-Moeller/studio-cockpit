import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { BriefingIcon } from './BriefingIcon.tsx';

export const route: RouteObject = {
  path: '/briefing',
  children: [
    {
      index: true,
      lazy: {
        Component: async () => (await import('./DraftListScreen.tsx')).DraftListScreen,
      },
    },
    {
      path: ':draftId',
      lazy: {
        Component: async () => (await import('./BriefingScreen.tsx')).BriefingScreen,
      },
    },
  ],
};

export const navigation: NavigationEntry = {
  path: '/briefing',
  namespace: 'briefing',
  labelKey: 'navigation.label',
  icon: BriefingIcon,
  order: 3,
};

import type { RouteObject } from 'react-router';
import type { NavigationEntry } from '../../shell/navigation.ts';
import { BriefingIcon } from './BriefingIcon.tsx';
import { BriefingScreen } from './BriefingScreen.tsx';
import { DraftListScreen } from './DraftListScreen.tsx';

export const route: RouteObject = {
  path: '/briefing',
  children: [
    { index: true, element: <DraftListScreen /> },
    { path: ':draftId', element: <BriefingScreen /> },
  ],
};

export const navigation: NavigationEntry = {
  path: '/briefing',
  namespace: 'briefing',
  labelKey: 'navigation.label',
  icon: BriefingIcon,
  order: 3,
};

import { lazy } from 'react';

export const widget = {
  type: 'THIS_WEEK',
  component: lazy(() => import('./ThisWeekWidget.tsx')),
};

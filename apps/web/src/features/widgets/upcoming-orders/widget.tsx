import { lazy } from 'react';

export const widget = {
  type: 'UPCOMING_ORDERS',
  component: lazy(() => import('./UpcomingOrdersWidget.tsx')),
};

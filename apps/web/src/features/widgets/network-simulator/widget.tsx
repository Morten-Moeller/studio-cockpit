import { lazy } from 'react';

export const widget = {
  type: 'NETWORK_SIMULATOR',
  component: lazy(() => import('./NetworkSimulatorWidget.tsx')),
};

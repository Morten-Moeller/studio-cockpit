import { lazy } from 'react';

export const widget = {
  type: 'NOTES',
  component: lazy(() => import('./NotesWidget.tsx')),
};

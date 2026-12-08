import type { RouteObject } from 'react-router';

export const route: RouteObject = {
  path: '/bausteine',
  lazy: {
    Component: async () => (await import('./GalleryScreen.tsx')).GalleryScreen,
  },
};

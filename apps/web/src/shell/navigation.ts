import type { ComponentType } from 'react';

export interface NavigationEntry {
  path: string;
  namespace: string;
  labelKey: string;
  icon: ComponentType;
  order: number;
  searchParam?: string;
}

import { createContext, useContext, type ReactNode } from 'react';
import type { Demo } from '@studio-cockpit/mock-api/browser';

export type NetworkSettings = ReturnType<Demo['readNetworkSettings']>;

const DemoContext = createContext<Demo | undefined>(undefined);

interface DemoProviderProps {
  demo: Demo;
  children: ReactNode;
}

export function DemoProvider({ demo, children }: DemoProviderProps) {
  return <DemoContext value={demo}>{children}</DemoContext>;
}

export function useDemo(): Demo {
  const demo = useContext(DemoContext);
  if (demo === undefined) {
    throw new Error('useDemo needs a DemoProvider.');
  }
  return demo;
}

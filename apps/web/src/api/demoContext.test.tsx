import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { createDemo, createNetworkSimulator, type Demo } from '@studio-cockpit/mock-api/node';
import { DemoProvider, useDemo } from './demoContext.tsx';

function createTestDemo(): Demo {
  const simulator = createNetworkSimulator({ random: () => 0.5, wait: () => Promise.resolve() });
  return createDemo({ simulator, now: () => new Date('2026-12-08T09:00:00.000Z') });
}

describe('useDemo', () => {
  it('throws outside the provider', () => {
    expect(() => renderHook(() => useDemo())).toThrow('DemoProvider');
  });

  it('returns the demo inside the provider', () => {
    const demo = createTestDemo();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DemoProvider demo={demo}>{children}</DemoProvider>
    );

    const { result } = renderHook(() => useDemo(), { wrapper });

    expect(result.current).toBe(demo);
  });
});

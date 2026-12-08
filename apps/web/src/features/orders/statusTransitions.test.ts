import { describe, expect, it } from 'vitest';
import type { OrderStatus } from '@studio-cockpit/schema';
import { nextStatuses, primaryNextStatus } from './statusTransitions.ts';

describe('statusTransitions', () => {
  it.each<{ status: OrderStatus; expected: OrderStatus[] }>([
    { status: 'REQUESTED', expected: ['CONFIRMED', 'CANCELLED'] },
    { status: 'CONFIRMED', expected: ['IN_PROGRESS', 'CANCELLED'] },
    { status: 'IN_PROGRESS', expected: ['DELIVERED', 'CANCELLED'] },
    { status: 'DELIVERED', expected: ['IN_PROGRESS'] },
    { status: 'CANCELLED', expected: ['REQUESTED'] },
  ])('offers the next statuses of each status: $status', ({ status, expected }) => {
    expect(nextStatuses(status)).toEqual(expected);
  });

  it.each<{ status: OrderStatus; expected: OrderStatus | undefined }>([
    { status: 'REQUESTED', expected: 'CONFIRMED' },
    { status: 'CONFIRMED', expected: 'IN_PROGRESS' },
    { status: 'IN_PROGRESS', expected: 'DELIVERED' },
    { status: 'DELIVERED', expected: undefined },
    { status: 'CANCELLED', expected: undefined },
  ])('names the main next status of each status: $status', ({ status, expected }) => {
    expect(primaryNextStatus(status)).toBe(expected);
  });
});

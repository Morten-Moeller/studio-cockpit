import type { OrderStatus } from '@studio-cockpit/schema';

const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  REQUESTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['IN_PROGRESS'],
  CANCELLED: ['REQUESTED'],
};

const PRIMARY_NEXT_STATUS: Record<OrderStatus, OrderStatus | undefined> = {
  REQUESTED: 'CONFIRMED',
  CONFIRMED: 'IN_PROGRESS',
  IN_PROGRESS: 'DELIVERED',
  DELIVERED: undefined,
  CANCELLED: undefined,
};

export function nextStatuses(status: OrderStatus): readonly OrderStatus[] {
  return NEXT_STATUSES[status];
}

export function primaryNextStatus(status: OrderStatus): OrderStatus | undefined {
  return PRIMARY_NEXT_STATUS[status];
}

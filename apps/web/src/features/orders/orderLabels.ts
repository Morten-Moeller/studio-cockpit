import type { OrderSort, OrderStatus, ShootType, SortDirection } from '@studio-cockpit/schema';

export const STATUS_KEYS: Record<OrderStatus, string> = {
  REQUESTED: 'status.requested',
  CONFIRMED: 'status.confirmed',
  IN_PROGRESS: 'status.inProgress',
  DELIVERED: 'status.delivered',
  CANCELLED: 'status.cancelled',
};

export const SHOOT_TYPE_KEYS: Record<ShootType, string> = {
  PORTRAIT: 'shootType.portrait',
  WEDDING: 'shootType.wedding',
  EVENT: 'shootType.event',
  PRODUCT: 'shootType.product',
  REAL_ESTATE: 'shootType.realEstate',
};

export const SORT_KEYS: Record<OrderSort, string> = {
  SHOOT_AT: 'sort.shootAt',
  CREATED_AT: 'sort.createdAt',
  TITLE: 'sort.title',
  CUSTOMER_NAME: 'sort.customerName',
  FEE: 'sort.fee',
  STATUS: 'sort.status',
};

export const DIRECTION_KEYS: Record<SortDirection, string> = {
  ASC: 'direction.ascending',
  DESC: 'direction.descending',
};

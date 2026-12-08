import { z } from 'zod';
import { CustomerName } from './customer.ts';
import { ListQuery, SearchText } from './list.ts';
import { Id, Money, Timestamp } from './scalars.ts';

export const TITLE_MAX = 120;
export const LOCATION_MAX = 200;
export const ORDER_NOTES_MAX = 2000;
export const EVENT_NAME_MAX = 120;
export const DURATION_MINUTES_MIN = 15;
export const DURATION_MINUTES_MAX = 1440;
export const PERSON_COUNT_MAX = 20;
export const GUEST_COUNT_MAX = 1000;
export const ATTENDEE_COUNT_MAX = 10_000;
export const PRODUCT_COUNT_MAX = 500;
export const ROOM_COUNT_MAX = 100;

export const OrderStatus = z.enum([
  'REQUESTED',
  'CONFIRMED',
  'IN_PROGRESS',
  'DELIVERED',
  'CANCELLED',
]);

export type OrderStatus = z.infer<typeof OrderStatus>;

export const ShootType = z.enum(['PORTRAIT', 'WEDDING', 'EVENT', 'PRODUCT', 'REAL_ESTATE']);

export type ShootType = z.infer<typeof ShootType>;

export const Title = z.string().trim().min(1).max(TITLE_MAX);
export const Location = z.string().trim().min(1).max(LOCATION_MAX);
export const OrderNotes = z.string().trim().max(ORDER_NOTES_MAX);
export const DurationMinutes = z.number().int().min(DURATION_MINUTES_MIN).max(DURATION_MINUTES_MAX);

export const PORTRAIT_FIELDS = {
  shootType: z.literal('PORTRAIT'),
  personCount: z.number().int().min(1).max(PERSON_COUNT_MAX),
};

export const WEDDING_FIELDS = {
  shootType: z.literal('WEDDING'),
  guestCount: z.number().int().min(1).max(GUEST_COUNT_MAX),
};

export const EVENT_FIELDS = {
  shootType: z.literal('EVENT'),
  eventName: z.string().trim().min(1).max(EVENT_NAME_MAX),
  attendeeCount: z.number().int().min(1).max(ATTENDEE_COUNT_MAX),
};

export const PRODUCT_FIELDS = {
  shootType: z.literal('PRODUCT'),
  productCount: z.number().int().min(1).max(PRODUCT_COUNT_MAX),
};

export const REAL_ESTATE_FIELDS = {
  shootType: z.literal('REAL_ESTATE'),
  roomCount: z.number().int().min(1).max(ROOM_COUNT_MAX),
};

const OrderBase = z.object({
  id: Id,
  customerId: Id,
  status: OrderStatus,
  title: Title,
  shootAt: Timestamp,
  durationMinutes: DurationMinutes,
  location: Location,
  fee: Money,
  notes: OrderNotes.optional(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export const Order = z.discriminatedUnion('shootType', [
  OrderBase.extend(PORTRAIT_FIELDS),
  OrderBase.extend(WEDDING_FIELDS),
  OrderBase.extend(EVENT_FIELDS),
  OrderBase.extend(PRODUCT_FIELDS),
  OrderBase.extend(REAL_ESTATE_FIELDS),
]);

export type Order = z.infer<typeof Order>;

export const OrderListItem = z.object({
  id: Id,
  customerId: Id,
  customerName: CustomerName,
  status: OrderStatus,
  shootType: ShootType,
  title: Title,
  shootAt: Timestamp,
  durationMinutes: DurationMinutes,
  location: Location,
  fee: Money,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type OrderListItem = z.infer<typeof OrderListItem>;

export const OrderPatch = z
  .strictObject({
    status: OrderStatus,
    title: Title,
    shootAt: Timestamp,
    durationMinutes: DurationMinutes,
    location: Location,
    fee: Money,
  })
  .partial();

export type OrderPatch = z.infer<typeof OrderPatch>;

export const OrderSort = z.enum([
  'SHOOT_AT',
  'CREATED_AT',
  'TITLE',
  'CUSTOMER_NAME',
  'FEE',
  'STATUS',
]);

export type OrderSort = z.infer<typeof OrderSort>;

export const OrderListQuery = ListQuery.extend({
  q: SearchText.optional(),
  status: OrderStatus.optional(),
  customerId: Id.optional(),
  shootFrom: Timestamp.optional(),
  shootTo: Timestamp.optional(),
  sort: OrderSort.default('SHOOT_AT'),
});

export type OrderListQuery = z.infer<typeof OrderListQuery>;

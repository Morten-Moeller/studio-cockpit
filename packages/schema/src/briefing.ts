import { z } from 'zod';
import { CUSTOMER_NAME_MAX, CustomerInput, EMAIL_MAX, PHONE_MAX } from './customer.ts';
import { ListQuery } from './list.ts';
import {
  ATTENDEE_COUNT_MAX,
  DURATION_MINUTES_MAX,
  DurationMinutes,
  EVENT_FIELDS,
  EVENT_NAME_MAX,
  GUEST_COUNT_MAX,
  LOCATION_MAX,
  Location,
  ORDER_NOTES_MAX,
  OrderNotes,
  PERSON_COUNT_MAX,
  PORTRAIT_FIELDS,
  PRODUCT_COUNT_MAX,
  PRODUCT_FIELDS,
  REAL_ESTATE_FIELDS,
  ROOM_COUNT_MAX,
  ShootType,
  TITLE_MAX,
  Title,
  WEDDING_FIELDS,
} from './order.ts';
import { AMOUNT_MINOR_MAX, Currency, Id, Money, Timestamp } from './scalars.ts';

export const BRIEFING_STEP_MAX = 10;

export const BriefingCustomerKind = z.enum(['EXISTING', 'NEW']);

export type BriefingCustomerKind = z.infer<typeof BriefingCustomerKind>;

export const BriefingCustomer = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('EXISTING'), customerId: Id }),
  CustomerInput.extend({ kind: z.literal('NEW') }),
]);

export type BriefingCustomer = z.infer<typeof BriefingCustomer>;

const BriefingBase = z.strictObject({
  customer: BriefingCustomer,
  title: Title,
  shootAt: Timestamp,
  durationMinutes: DurationMinutes,
  location: Location,
  fee: Money,
  notes: OrderNotes.optional(),
});

export const Briefing = z.discriminatedUnion('shootType', [
  BriefingBase.extend(PORTRAIT_FIELDS),
  BriefingBase.extend(WEDDING_FIELDS),
  BriefingBase.extend(EVENT_FIELDS),
  BriefingBase.extend(PRODUCT_FIELDS),
  BriefingBase.extend(REAL_ESTATE_FIELDS),
]);

export type Briefing = z.infer<typeof Briefing>;

export const BriefingDraftValues = z.strictObject({
  shootType: ShootType.optional(),
  customer: z
    .strictObject({
      kind: BriefingCustomerKind.optional(),
      customerId: Id.optional(),
      name: z.string().max(CUSTOMER_NAME_MAX).optional(),
      email: z.string().max(EMAIL_MAX).optional(),
      phone: z.string().max(PHONE_MAX).optional(),
    })
    .optional(),
  title: z.string().max(TITLE_MAX).optional(),
  shootAt: Timestamp.optional(),
  durationMinutes: z.number().int().min(0).max(DURATION_MINUTES_MAX).optional(),
  location: z.string().max(LOCATION_MAX).optional(),
  fee: z
    .strictObject({
      amountMinor: z.number().int().min(0).max(AMOUNT_MINOR_MAX).optional(),
      currency: Currency.optional(),
    })
    .optional(),
  notes: z.string().max(ORDER_NOTES_MAX).optional(),
  personCount: z.number().int().min(0).max(PERSON_COUNT_MAX).optional(),
  guestCount: z.number().int().min(0).max(GUEST_COUNT_MAX).optional(),
  eventName: z.string().max(EVENT_NAME_MAX).optional(),
  attendeeCount: z.number().int().min(0).max(ATTENDEE_COUNT_MAX).optional(),
  productCount: z.number().int().min(0).max(PRODUCT_COUNT_MAX).optional(),
  roomCount: z.number().int().min(0).max(ROOM_COUNT_MAX).optional(),
});

export type BriefingDraftValues = z.infer<typeof BriefingDraftValues>;

export const BriefingStep = z.number().int().min(0).max(BRIEFING_STEP_MAX);

export const BriefingDraftInput = z.strictObject({
  revision: z.number().int().min(0),
  currentStep: BriefingStep,
  values: BriefingDraftValues,
});

export type BriefingDraftInput = z.infer<typeof BriefingDraftInput>;

export const BriefingDraft = z.object({
  id: Id,
  revision: z.number().int().min(1),
  currentStep: BriefingStep,
  values: BriefingDraftValues,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type BriefingDraft = z.infer<typeof BriefingDraft>;

export const BriefingDraftSort = z.enum(['UPDATED_AT']);

export type BriefingDraftSort = z.infer<typeof BriefingDraftSort>;

export const BriefingDraftListQuery = ListQuery.extend({
  sort: BriefingDraftSort.default('UPDATED_AT'),
});

export type BriefingDraftListQuery = z.infer<typeof BriefingDraftListQuery>;

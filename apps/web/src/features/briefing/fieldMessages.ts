import type { InvalidParamCode } from '@studio-cockpit/schema';
import type { Format } from '../../i18n/format.ts';
import { FIELD_LIMITS, type FieldName, type StepKey } from './briefingSteps.ts';

export type Translate = (key: string, options: Record<string, string | number>) => string;

export const FIELD_LABEL_KEYS: Record<FieldName, string> = {
  shootType: 'field.shootType',
  'customer.kind': 'field.customerKind',
  'customer.customerId': 'field.customerId',
  'customer.name': 'field.customerName',
  'customer.email': 'field.customerEmail',
  'customer.phone': 'field.customerPhone',
  title: 'field.title',
  shootAt: 'field.shootAt',
  durationMinutes: 'field.durationMinutes',
  location: 'field.location',
  personCount: 'field.personCount',
  guestCount: 'field.guestCount',
  eventName: 'field.eventName',
  attendeeCount: 'field.attendeeCount',
  productCount: 'field.productCount',
  roomCount: 'field.roomCount',
  'fee.amountMinor': 'field.fee',
  notes: 'field.notes',
};

export const STEP_LABEL_KEYS: Record<StepKey, string> = {
  shootType: 'step.shootType',
  customer: 'step.customer',
  schedule: 'step.schedule',
  details: 'step.details',
  review: 'step.review',
};

export const SHOOT_TYPE_LABEL_KEYS = {
  PORTRAIT: 'shootType.PORTRAIT',
  WEDDING: 'shootType.WEDDING',
  EVENT: 'shootType.EVENT',
  PRODUCT: 'shootType.PRODUCT',
  REAL_ESTATE: 'shootType.REAL_ESTATE',
} as const;

const CHOICE_FIELDS: readonly FieldName[] = ['shootType', 'customer.kind', 'customer.customerId'];

const INTEGER_FIELDS: readonly FieldName[] = [
  'durationMinutes',
  'personCount',
  'guestCount',
  'attendeeCount',
  'productCount',
  'roomCount',
];

function formatLimit(field: FieldName | undefined, value: number, format: Format): string {
  return field === 'fee.amountMinor'
    ? format.formatCurrency({ amountMinor: value, currency: 'EUR' })
    : format.formatNumber(value);
}

function formatError(field: FieldName | undefined, code: InvalidParamCode): string {
  switch (code) {
    case 'REQUIRED':
      if (field === 'shootAt') {
        return 'error.dateTime';
      }
      return field !== undefined && CHOICE_FIELDS.includes(field)
        ? 'error.choose'
        : 'error.required';
    case 'TOO_SHORT':
      return 'error.required';
    case 'TOO_LONG':
      return 'error.tooLong';
    case 'TOO_SMALL':
      return field === 'durationMinutes' ? 'error.minutesTooSmall' : 'error.tooSmall';
    case 'TOO_LARGE':
      if (field === 'durationMinutes') {
        return 'error.minutesTooLarge';
      }
      return field === 'fee.amountMinor' ? 'error.amountTooLarge' : 'error.tooLarge';
    case 'INVALID_FORMAT':
      if (field === 'customer.email') {
        return 'error.email';
      }
      if (field === 'shootAt') {
        return 'error.dateTime';
      }
      if (field === 'fee.amountMinor') {
        return 'error.amount';
      }
      return field !== undefined && INTEGER_FIELDS.includes(field)
        ? 'error.number'
        : 'error.invalidFormat';
    default:
      return field === 'customer.customerId' ? 'error.customerMissing' : 'error.invalidValue';
  }
}

export function errorMessage(
  t: Translate,
  format: Format,
  field: FieldName | undefined,
  code: InvalidParamCode,
): string {
  const limits = field === undefined ? {} : (FIELD_LIMITS[field] ?? {});
  return t(formatError(field, code), {
    min: limits.min === undefined ? '' : formatLimit(field, limits.min, format),
    max: limits.max === undefined ? '' : formatLimit(field, limits.max, format),
  });
}

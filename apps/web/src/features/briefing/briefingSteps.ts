import { z } from 'zod';
import {
  ATTENDEE_COUNT_MAX,
  AMOUNT_MINOR_MAX,
  Briefing,
  CUSTOMER_NAME_MAX,
  DURATION_MINUTES_MAX,
  DURATION_MINUTES_MIN,
  EMAIL_MAX,
  EVENT_NAME_MAX,
  GUEST_COUNT_MAX,
  LOCATION_MAX,
  ORDER_NOTES_MAX,
  PERSON_COUNT_MAX,
  PHONE_MAX,
  PRODUCT_COUNT_MAX,
  ROOM_COUNT_MAX,
  ShootType,
  TITLE_MAX,
  type BriefingDraftValues,
  type InvalidParam,
  type InvalidParamCode,
} from '@studio-cockpit/schema';

export const STEPS = ['shootType', 'customer', 'schedule', 'details', 'review'] as const;

export type StepKey = (typeof STEPS)[number];

export const REVIEW_STEP = STEPS.length - 1;

export const SHOOT_TYPES = ShootType.options;

export type ShootTypeField =
  'personCount' | 'guestCount' | 'eventName' | 'attendeeCount' | 'productCount' | 'roomCount';

export const SHOOT_TYPE_FIELDS: Record<ShootType, readonly ShootTypeField[]> = {
  PORTRAIT: ['personCount'],
  WEDDING: ['guestCount'],
  EVENT: ['eventName', 'attendeeCount'],
  PRODUCT: ['productCount'],
  REAL_ESTATE: ['roomCount'],
};

export const FIELD_NAMES = [
  'shootType',
  'customer.kind',
  'customer.customerId',
  'customer.name',
  'customer.email',
  'customer.phone',
  'title',
  'shootAt',
  'durationMinutes',
  'location',
  'personCount',
  'guestCount',
  'eventName',
  'attendeeCount',
  'productCount',
  'roomCount',
  'fee.amountMinor',
  'notes',
] as const;

export type FieldName = (typeof FIELD_NAMES)[number];

export const ROOT_PARAM_NAME = '$';

export interface FieldLimits {
  min?: number;
  max?: number;
}

export const FIELD_LIMITS: Partial<Record<FieldName, FieldLimits>> = {
  'customer.name': { min: 1, max: CUSTOMER_NAME_MAX },
  'customer.email': { max: EMAIL_MAX },
  'customer.phone': { min: 1, max: PHONE_MAX },
  title: { min: 1, max: TITLE_MAX },
  durationMinutes: { min: DURATION_MINUTES_MIN, max: DURATION_MINUTES_MAX },
  location: { min: 1, max: LOCATION_MAX },
  personCount: { min: 1, max: PERSON_COUNT_MAX },
  guestCount: { min: 1, max: GUEST_COUNT_MAX },
  eventName: { min: 1, max: EVENT_NAME_MAX },
  attendeeCount: { min: 1, max: ATTENDEE_COUNT_MAX },
  productCount: { min: 1, max: PRODUCT_COUNT_MAX },
  roomCount: { min: 1, max: ROOM_COUNT_MAX },
  'fee.amountMinor': { min: 0, max: AMOUNT_MINOR_MAX },
  notes: { max: ORDER_NOTES_MAX },
};

const SIZED_ORIGINS = new Set(['string', 'array', 'set', 'file']);

const ShootTypeRequired = z.object({ shootType: ShootType });

function withoutUndefined(entries: [string, unknown][]): Record<string, unknown> {
  return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
}

function optionalText(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value;
}

function customerCandidate(customer: BriefingDraftValues['customer']): unknown {
  switch (customer?.kind) {
    case 'EXISTING':
      return withoutUndefined([
        ['kind', 'EXISTING'],
        ['customerId', customer.customerId],
      ]);
    case 'NEW':
      return withoutUndefined([
        ['kind', 'NEW'],
        ['name', customer.name],
        ['email', optionalText(customer.email)],
        ['phone', optionalText(customer.phone)],
      ]);
    default:
      return undefined;
  }
}

export function briefingCandidate(values: BriefingDraftValues): Record<string, unknown> {
  const shootTypeFields = values.shootType === undefined ? [] : SHOOT_TYPE_FIELDS[values.shootType];
  return withoutUndefined([
    ['shootType', values.shootType],
    ['customer', customerCandidate(values.customer)],
    ['title', values.title],
    ['shootAt', values.shootAt],
    ['durationMinutes', values.durationMinutes],
    ['location', values.location],
    ['fee', values.fee],
    ['notes', optionalText(values.notes)],
    ...shootTypeFields.map((field): [string, unknown] => [field, values[field]]),
  ]);
}

function paramName(path: readonly PropertyKey[]): string {
  return path.length === 0 ? ROOT_PARAM_NAME : path.map(String).join('.');
}

function paramCode(issue: z.core.$ZodIssue): InvalidParamCode {
  if ('input' in issue && issue.input === undefined) {
    return 'REQUIRED';
  }
  switch (issue.code) {
    case 'too_small':
      return SIZED_ORIGINS.has(issue.origin) ? 'TOO_SHORT' : 'TOO_SMALL';
    case 'too_big':
      return SIZED_ORIGINS.has(issue.origin) ? 'TOO_LONG' : 'TOO_LARGE';
    case 'invalid_format':
      return 'INVALID_FORMAT';
    default:
      return 'INVALID_VALUE';
  }
}

export function toInvalidParams(error: z.ZodError): InvalidParam[] {
  return error.issues.flatMap((issue): InvalidParam[] => {
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        name: paramName([...issue.path, key]),
        code: 'INVALID_VALUE',
      }));
    }
    return [{ name: paramName(issue.path), code: paramCode(issue) }];
  });
}

export function checkBriefing(values: BriefingDraftValues): InvalidParam[] {
  const candidate = briefingCandidate(values);
  const shootType = ShootTypeRequired.safeParse(candidate, { reportInput: true });
  if (!shootType.success) {
    return toInvalidParams(shootType.error);
  }
  const briefing = Briefing.safeParse(candidate, { reportInput: true });
  return briefing.success ? [] : toInvalidParams(briefing.error);
}

export function fieldsOfStep(step: number, values: BriefingDraftValues): FieldName[] {
  switch (STEPS[step]) {
    case 'shootType':
      return ['shootType'];
    case 'customer':
      return [
        'customer.kind',
        ...(values.customer?.kind === 'EXISTING'
          ? (['customer.customerId'] as const)
          : values.customer?.kind === 'NEW'
            ? (['customer.name', 'customer.email', 'customer.phone'] as const)
            : []),
      ];
    case 'schedule':
      return ['title', 'shootAt', 'durationMinutes', 'location'];
    case 'details':
      return [
        ...(values.shootType === undefined ? [] : SHOOT_TYPE_FIELDS[values.shootType]),
        'fee.amountMinor',
        'notes',
      ];
    default:
      return [];
  }
}

export function stepOfField(field: FieldName): number {
  if (field === 'shootType') {
    return STEPS.indexOf('shootType');
  }
  if (field.startsWith('customer.')) {
    return STEPS.indexOf('customer');
  }
  if (['title', 'shootAt', 'durationMinutes', 'location'].includes(field)) {
    return STEPS.indexOf('schedule');
  }
  return STEPS.indexOf('details');
}

function isFieldName(name: string): name is FieldName {
  return FIELD_NAMES.some((field) => field === name);
}

export function fieldOfParam(name: string, values: BriefingDraftValues): FieldName | undefined {
  if (isFieldName(name)) {
    return name;
  }
  const prefix = `${name}.`;
  const visible = [0, 1, 2, 3].flatMap((step) => fieldsOfStep(step, values));
  return (
    visible.find((field) => field.startsWith(prefix)) ??
    FIELD_NAMES.find((field) => field.startsWith(prefix))
  );
}

export function stepOfParam(name: string, values: BriefingDraftValues): number | undefined {
  const field = fieldOfParam(name, values);
  return field === undefined ? undefined : stepOfField(field);
}

export function checkStep(step: number, values: BriefingDraftValues): InvalidParam[] {
  const fields = fieldsOfStep(step, values);
  const checked =
    STEPS[step] === 'shootType' || values.shootType !== undefined
      ? values
      : { ...values, shootType: SHOOT_TYPES[0] };
  return checkBriefing(checked).filter((param) => {
    const field = fieldOfParam(param.name, values);
    return field !== undefined && fields.includes(field);
  });
}

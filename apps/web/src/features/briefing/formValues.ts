import {
  BriefingCustomerKind,
  BriefingDraftValues,
  ShootType,
  type InvalidParam,
} from '@studio-cockpit/schema';
import { FIELD_NAMES, fieldOfParam, toInvalidParams, type FieldName } from './briefingSteps.ts';

export type RawValues = Record<FieldName, string>;

export interface ConvertedValues {
  values: BriefingDraftValues;
  errors: InvalidParam[];
}

const INTEGER = /^\d+$/;
const AMOUNT = /^(\d+)(?:[.,](\d{1,2}))?$/;
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const MINOR_UNITS = 100;

const INTEGER_FIELDS = [
  'durationMinutes',
  'personCount',
  'guestCount',
  'attendeeCount',
  'productCount',
  'roomCount',
] as const;

type IntegerField = (typeof INTEGER_FIELDS)[number];

const TEXT_FIELDS = ['title', 'location', 'notes', 'eventName'] as const;

export function emptyRawValues(): RawValues {
  return Object.fromEntries(FIELD_NAMES.map((name) => [name, ''])) as RawValues;
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function toLocalDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function toTimestamp(localDateTime: string): string | undefined {
  const match = LOCAL_DATE_TIME.exec(localDateTime);
  if (match === null) {
    return undefined;
  }
  const [, year, month, day, hour, minute] = match.map(Number);
  const date = new Date(year ?? 0, (month ?? 1) - 1, day, hour, minute);
  if (date.getMonth() !== (month ?? 1) - 1 || date.getDate() !== day) {
    return undefined;
  }
  const offset = -date.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const absolute = Math.abs(offset);
  return `${localDateTime}:00${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
}

export function toAmountText(amountMinor: number, decimalSeparator: string): string {
  const whole = Math.floor(amountMinor / MINOR_UNITS);
  const cents = amountMinor % MINOR_UNITS;
  return cents === 0 ? String(whole) : `${String(whole)}${decimalSeparator}${pad(cents)}`;
}

export function toAmountMinor(text: string): number | undefined {
  const match = AMOUNT.exec(text.trim());
  if (match === null) {
    return undefined;
  }
  const cents = (match[2] ?? '').padEnd(2, '0');
  return Number(match[1]) * MINOR_UNITS + Number(cents);
}

export function toRawValues(values: BriefingDraftValues, decimalSeparator: string): RawValues {
  const raw = emptyRawValues();
  raw.shootType = values.shootType ?? '';
  raw['customer.kind'] = values.customer?.kind ?? '';
  raw['customer.customerId'] = values.customer?.customerId ?? '';
  raw['customer.name'] = values.customer?.name ?? '';
  raw['customer.email'] = values.customer?.email ?? '';
  raw['customer.phone'] = values.customer?.phone ?? '';
  for (const field of TEXT_FIELDS) {
    raw[field] = values[field] ?? '';
  }
  for (const field of INTEGER_FIELDS) {
    const value = values[field];
    raw[field] = value === undefined ? '' : String(value);
  }
  raw.shootAt = values.shootAt === undefined ? '' : toLocalDateTime(values.shootAt);
  const amountMinor = values.fee?.amountMinor;
  raw['fee.amountMinor'] =
    amountMinor === undefined ? '' : toAmountText(amountMinor, decimalSeparator);
  return raw;
}

function text(value: string): string | undefined {
  return value === '' ? undefined : value;
}

function removePath(target: Record<string, unknown>, path: readonly PropertyKey[]): void {
  const [head, ...rest] = path;
  if (head === undefined) {
    return;
  }
  const key = String(head);
  if (rest.length === 0) {
    Reflect.deleteProperty(target, key);
    return;
  }
  const child = target[key];
  if (typeof child === 'object' && child !== null) {
    removePath(child as Record<string, unknown>, rest);
    if (Object.keys(child).length === 0) {
      Reflect.deleteProperty(target, key);
    }
  }
}

function withoutUndefined<Value extends object>(value: Value): Value | undefined {
  const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
  return entries.length === 0 ? undefined : (Object.fromEntries(entries) as Value);
}

export function fromRawValues(raw: RawValues): ConvertedValues {
  const errors: InvalidParam[] = [];
  const integer = (field: IntegerField): number | undefined => {
    const value = raw[field].trim();
    if (value === '') {
      return undefined;
    }
    if (!INTEGER.test(value)) {
      errors.push({ name: field, code: 'INVALID_FORMAT' });
      return undefined;
    }
    return Number(value);
  };
  const shootType = ShootType.safeParse(raw.shootType);
  const kind = BriefingCustomerKind.safeParse(raw['customer.kind']);
  const shootAtText = raw.shootAt.trim();
  const shootAt = shootAtText === '' ? undefined : toTimestamp(shootAtText);
  if (shootAtText !== '' && shootAt === undefined) {
    errors.push({ name: 'shootAt', code: 'INVALID_FORMAT' });
  }
  const amountText = raw['fee.amountMinor'].trim();
  const amountMinor = amountText === '' ? undefined : toAmountMinor(amountText);
  if (amountText !== '' && amountMinor === undefined) {
    errors.push({ name: 'fee.amountMinor', code: 'INVALID_FORMAT' });
  }
  const candidate: Record<string, unknown> = {
    shootType: shootType.success ? shootType.data : undefined,
    customer: withoutUndefined({
      kind: kind.success ? kind.data : undefined,
      customerId: text(raw['customer.customerId']),
      name: text(raw['customer.name']),
      email: text(raw['customer.email']),
      phone: text(raw['customer.phone']),
    }),
    title: text(raw.title),
    shootAt,
    durationMinutes: integer('durationMinutes'),
    location: text(raw.location),
    fee: amountMinor === undefined ? undefined : { amountMinor, currency: 'EUR' },
    notes: text(raw.notes),
    personCount: integer('personCount'),
    guestCount: integer('guestCount'),
    eventName: text(raw.eventName),
    attendeeCount: integer('attendeeCount'),
    productCount: integer('productCount'),
    roomCount: integer('roomCount'),
  };
  const values = withoutUndefined(candidate) ?? {};
  const checked = BriefingDraftValues.safeParse(values, { reportInput: true });
  if (!checked.success) {
    for (const issue of checked.error.issues) {
      removePath(values, issue.path);
    }
    for (const param of toInvalidParams(checked.error)) {
      const field = fieldOfParam(param.name, {});
      if (field !== undefined) {
        errors.push({ name: field, code: param.code });
      }
    }
  }
  return { values: BriefingDraftValues.parse(values), errors };
}

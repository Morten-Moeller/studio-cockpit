import { z } from 'zod';
import { Briefing, ShootType, type BriefingDraftValues } from '@studio-cockpit/schema';

type ShootTypeField =
  'personCount' | 'guestCount' | 'eventName' | 'attendeeCount' | 'productCount' | 'roomCount';

const SHOOT_TYPE_FIELDS: Record<ShootType, readonly ShootTypeField[]> = {
  PORTRAIT: ['personCount'],
  WEDDING: ['guestCount'],
  EVENT: ['eventName', 'attendeeCount'],
  PRODUCT: ['productCount'],
  REAL_ESTATE: ['roomCount'],
};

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

export type BriefingCheck =
  { success: true; data: Briefing } | { success: false; error: z.ZodError };

export function checkBriefing(values: BriefingDraftValues): BriefingCheck {
  const candidate = briefingCandidate(values);
  const shootType = ShootTypeRequired.safeParse(candidate, { reportInput: true });
  if (!shootType.success) {
    return { success: false, error: shootType.error };
  }
  const briefing = Briefing.safeParse(candidate, { reportInput: true });
  return briefing.success
    ? { success: true, data: briefing.data }
    : { success: false, error: briefing.error };
}

import { describe, expect, it } from 'vitest';
import type { BriefingDraftValues, InvalidParam } from '@studio-cockpit/schema';
import {
  briefingCandidate,
  checkBriefing,
  checkStep,
  fieldOfParam,
  fieldsOfStep,
  stepOfParam,
  type FieldName,
} from './briefingSteps.ts';

const CUSTOMER_ID = '019a0000-0000-7000-8000-000000000001';

const BASE: BriefingDraftValues = {
  customer: { kind: 'EXISTING', customerId: CUSTOMER_ID },
  title: 'Hochzeit Beispiel',
  shootAt: '2026-07-04T14:00:00+02:00',
  durationMinutes: 240,
  location: 'Hamburg',
  fee: { amountMinor: 250_000, currency: 'EUR' },
};

const ALL_TYPE_FIELDS: BriefingDraftValues = {
  personCount: 2,
  guestCount: 80,
  eventName: 'Sommerfest',
  attendeeCount: 150,
  productCount: 20,
  roomCount: 4,
};

describe('fieldsOfStep', () => {
  it.each<{ shootType: BriefingDraftValues['shootType']; fields: FieldName[] }>([
    { shootType: 'PORTRAIT', fields: ['personCount', 'fee.amountMinor', 'notes'] },
    { shootType: 'WEDDING', fields: ['guestCount', 'fee.amountMinor', 'notes'] },
    { shootType: 'EVENT', fields: ['eventName', 'attendeeCount', 'fee.amountMinor', 'notes'] },
    { shootType: 'PRODUCT', fields: ['productCount', 'fee.amountMinor', 'notes'] },
    { shootType: 'REAL_ESTATE', fields: ['roomCount', 'fee.amountMinor', 'notes'] },
    { shootType: undefined, fields: ['fee.amountMinor', 'notes'] },
  ])('lists the fields of each step for every shoot type: $shootType', ({ shootType, fields }) => {
    const values = { ...ALL_TYPE_FIELDS, ...(shootType === undefined ? {} : { shootType }) };

    expect(fieldsOfStep(0, values)).toEqual(['shootType']);
    expect(fieldsOfStep(2, values)).toEqual(['title', 'shootAt', 'durationMinutes', 'location']);
    expect(fieldsOfStep(3, values)).toEqual(fields);
    expect(fieldsOfStep(4, values)).toEqual([]);
  });

  it.each<{ kind: 'EXISTING' | 'NEW' | undefined; fields: FieldName[] }>([
    { kind: 'EXISTING', fields: ['customer.kind', 'customer.customerId'] },
    { kind: 'NEW', fields: ['customer.kind', 'customer.name', 'customer.email', 'customer.phone'] },
    { kind: undefined, fields: ['customer.kind'] },
  ])('lists the customer fields for every customer kind: $kind', ({ kind, fields }) => {
    expect(fieldsOfStep(1, kind === undefined ? {} : { customer: { kind } })).toEqual(fields);
  });
});

describe('briefingCandidate', () => {
  it.each([
    { shootType: 'PORTRAIT' as const, fields: { personCount: 2 } },
    { shootType: 'WEDDING' as const, fields: { guestCount: 80 } },
    { shootType: 'EVENT' as const, fields: { eventName: 'Sommerfest', attendeeCount: 150 } },
    { shootType: 'PRODUCT' as const, fields: { productCount: 20 } },
    { shootType: 'REAL_ESTATE' as const, fields: { roomCount: 4 } },
  ])('builds the candidate like the mock api: $shootType', ({ shootType, fields }) => {
    expect(briefingCandidate({ ...BASE, ...ALL_TYPE_FIELDS, shootType })).toEqual({
      ...BASE,
      shootType,
      ...fields,
    });
    expect(checkBriefing({ ...BASE, ...ALL_TYPE_FIELDS, shootType })).toEqual([]);
  });

  it('leaves out empty optional texts of a new customer and empty notes', () => {
    expect(
      briefingCandidate({
        customer: { kind: 'NEW', customerId: CUSTOMER_ID, name: 'Ada', email: '', phone: ' ' },
        notes: '',
      }),
    ).toEqual({ customer: { kind: 'NEW', name: 'Ada' } });
  });
});

describe('checkBriefing', () => {
  it.each<{ case: string; values: BriefingDraftValues; params: InvalidParam[] }>([
    { case: 'empty draft', values: {}, params: [{ name: 'shootType', code: 'REQUIRED' }] },
    {
      case: 'wedding without guests',
      values: { ...BASE, shootType: 'WEDDING' },
      params: [{ name: 'guestCount', code: 'REQUIRED' }],
    },
    {
      case: 'event without attendees',
      values: { ...BASE, shootType: 'EVENT', eventName: 'Sommerfest', attendeeCount: 0 },
      params: [{ name: 'attendeeCount', code: 'TOO_SMALL' }],
    },
    {
      case: 'new customer without name',
      values: { ...BASE, shootType: 'PORTRAIT', personCount: 1, customer: { kind: 'NEW' } },
      params: [{ name: 'customer.name', code: 'REQUIRED' }],
    },
    {
      case: 'short duration',
      values: { ...BASE, shootType: 'PORTRAIT', personCount: 1, durationMinutes: 10 },
      params: [{ name: 'durationMinutes', code: 'TOO_SMALL' }],
    },
    {
      case: 'title of spaces',
      values: { ...BASE, shootType: 'PORTRAIT', personCount: 1, title: '  ' },
      params: [{ name: 'title', code: 'TOO_SHORT' }],
    },
    {
      case: 'invalid email',
      values: {
        ...BASE,
        shootType: 'PORTRAIT',
        personCount: 1,
        customer: { kind: 'NEW', name: 'Ada', email: 'x' },
      },
      params: [{ name: 'customer.email', code: 'INVALID_FORMAT' }],
    },
  ])('maps issue paths and codes like the mock api: $case', ({ values, params }) => {
    expect(checkBriefing(values)).toEqual(params);
  });
});

describe('checkStep', () => {
  it('checks only the fields of the step, also without a shoot type', () => {
    expect(checkStep(2, { durationMinutes: 10 })).toEqual([
      { name: 'title', code: 'REQUIRED' },
      { name: 'shootAt', code: 'REQUIRED' },
      { name: 'durationMinutes', code: 'TOO_SMALL' },
      { name: 'location', code: 'REQUIRED' },
    ]);
    expect(checkStep(0, {})).toEqual([{ name: 'shootType', code: 'REQUIRED' }]);
    expect(checkStep(1, { shootType: 'PORTRAIT' })).toEqual([
      { name: 'customer', code: 'REQUIRED' },
    ]);
    expect(checkStep(3, { ...BASE, shootType: 'PORTRAIT', personCount: 1 })).toEqual([]);
  });
});

describe('fieldOfParam', () => {
  it.each<{
    name: string;
    values: BriefingDraftValues;
    field: FieldName | undefined;
    step?: number;
  }>([
    { name: 'title', values: {}, field: 'title', step: 2 },
    { name: 'customer.name', values: {}, field: 'customer.name', step: 1 },
    { name: 'customer', values: {}, field: 'customer.kind', step: 1 },
    { name: 'fee', values: {}, field: 'fee.amountMinor', step: 3 },
    { name: 'fee.currency', values: {}, field: undefined },
    { name: 'guestCount', values: { shootType: 'WEDDING' }, field: 'guestCount', step: 3 },
    { name: '$', values: {}, field: undefined },
  ])(
    'maps the name of a parameter to its field and step: $name',
    ({ name, values, field, step }) => {
      expect(fieldOfParam(name, values)).toBe(field);
      expect(stepOfParam(name, values)).toBe(step);
    },
  );
});

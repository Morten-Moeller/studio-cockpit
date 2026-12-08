import { describe, expect, it } from 'vitest';
import type { BriefingDraftValues } from '@studio-cockpit/schema';
import { briefingCandidate, checkBriefing } from './briefing-candidate.ts';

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

const SHARED = {
  customer: { kind: 'EXISTING', customerId: CUSTOMER_ID },
  title: 'Hochzeit Beispiel',
  shootAt: '2026-07-04T14:00:00+02:00',
  durationMinutes: 240,
  location: 'Hamburg',
  fee: { amountMinor: 250_000, currency: 'EUR' },
};

describe('briefingCandidate', () => {
  it.each([
    { shootType: 'PORTRAIT' as const, fields: { personCount: 2 } },
    { shootType: 'WEDDING' as const, fields: { guestCount: 80 } },
    { shootType: 'EVENT' as const, fields: { eventName: 'Sommerfest', attendeeCount: 150 } },
    { shootType: 'PRODUCT' as const, fields: { productCount: 20 } },
    { shootType: 'REAL_ESTATE' as const, fields: { roomCount: 4 } },
  ])('builds the candidate for every shoot type: $shootType', ({ shootType, fields }) => {
    const candidate = briefingCandidate({ ...BASE, ...ALL_TYPE_FIELDS, shootType });

    expect(candidate).toEqual({ ...SHARED, shootType, ...fields });
    expect(checkBriefing({ ...BASE, ...ALL_TYPE_FIELDS, shootType }).success).toBe(true);
  });

  it.each<{ case: string; customer: BriefingDraftValues['customer']; expected: unknown }>([
    {
      case: 'existing customer',
      customer: { kind: 'EXISTING', customerId: CUSTOMER_ID, name: 'Ada', email: 'a@example.com' },
      expected: { kind: 'EXISTING', customerId: CUSTOMER_ID },
    },
    {
      case: 'new customer',
      customer: {
        kind: 'NEW',
        customerId: CUSTOMER_ID,
        name: 'Ada Beispiel',
        email: 'ada@example.com',
        phone: '040 123',
      },
      expected: { kind: 'NEW', name: 'Ada Beispiel', email: 'ada@example.com', phone: '040 123' },
    },
    {
      case: 'new customer with empty optional texts',
      customer: { kind: 'NEW', name: 'Ada Beispiel', email: '', phone: '  ' },
      expected: { kind: 'NEW', name: 'Ada Beispiel' },
    },
    { case: 'no customer kind', customer: { name: 'Ada Beispiel' }, expected: undefined },
    { case: 'no customer', customer: undefined, expected: undefined },
  ])('builds the customer of the candidate for every customer kind: $case', (row) => {
    const candidate = briefingCandidate({ shootType: 'PORTRAIT', customer: row.customer });

    expect(candidate.customer).toEqual(row.expected);
    expect('customer' in candidate).toBe(row.expected !== undefined);
  });

  it('leaves out empty notes and missing values', () => {
    expect(briefingCandidate({ notes: ' ' })).toEqual({});
    expect(briefingCandidate({ notes: 'Blumen' })).toEqual({ notes: 'Blumen' });
  });
});

describe('checkBriefing', () => {
  it.each<{ case: string; values: BriefingDraftValues; path: PropertyKey[] }>([
    { case: 'empty draft', values: {}, path: ['shootType'] },
    {
      case: 'wedding without guests',
      values: { ...BASE, shootType: 'WEDDING' },
      path: ['guestCount'],
    },
    {
      case: 'event without attendees',
      values: { ...BASE, shootType: 'EVENT', eventName: 'Sommerfest', attendeeCount: 0 },
      path: ['attendeeCount'],
    },
    {
      case: 'new customer without name',
      values: { ...BASE, shootType: 'PORTRAIT', personCount: 1, customer: { kind: 'NEW' } },
      path: ['customer', 'name'],
    },
  ])('reports the path of the first problem: $case', ({ values, path }) => {
    const result = checkBriefing(values);

    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.path)).toEqual([path]);
  });
});

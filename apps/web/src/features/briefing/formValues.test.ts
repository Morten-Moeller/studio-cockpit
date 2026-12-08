import { describe, expect, it } from 'vitest';
import type { BriefingDraftValues, InvalidParam } from '@studio-cockpit/schema';
import {
  emptyRawValues,
  fromRawValues,
  toAmountMinor,
  toLocalDateTime,
  toRawValues,
  toTimestamp,
  type RawValues,
} from './formValues.ts';

function raw(values: Partial<RawValues>): RawValues {
  return { ...emptyRawValues(), ...values };
}

function offsetOf(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const absolute = Math.abs(offset);
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0');
  const minutes = String(absolute % 60).padStart(2, '0');
  return `${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
}

describe('toAmountMinor', () => {
  it.each([
    { text: '250', amountMinor: 25_000 },
    { text: '250,5', amountMinor: 25_050 },
    { text: '250.50', amountMinor: 25_050 },
    { text: ' 0,07 ', amountMinor: 7 },
    { text: '250,505', amountMinor: undefined },
    { text: '-5', amountMinor: undefined },
    { text: 'zehn', amountMinor: undefined },
    { text: '1.000,00', amountMinor: undefined },
  ])('converts the fee text $text', ({ text, amountMinor }) => {
    expect(toAmountMinor(text)).toBe(amountMinor);
  });
});

describe('toTimestamp', () => {
  it('converts a local date and time to RFC 3339 with the offset of the browser', () => {
    const expected = `2026-07-04T14:30:00${offsetOf(new Date(2026, 6, 4, 14, 30))}`;

    expect(toTimestamp('2026-07-04T14:30')).toBe(expected);
    expect(toLocalDateTime(expected)).toBe('2026-07-04T14:30');
  });

  it.each(['', '2026-02-30T10:00', '04.07.2026 14:30'])('rejects the text %s', (text) => {
    expect(toTimestamp(text)).toBeUndefined();
  });
});

describe('fromRawValues', () => {
  it.each<{
    case: string;
    raw: Partial<RawValues>;
    values: BriefingDraftValues;
    errors: InvalidParam[];
  }>([
    { case: 'empty form', raw: {}, values: {}, errors: [] },
    {
      case: 'texts and numbers',
      raw: { shootType: 'PORTRAIT', title: 'Bewerbung', personCount: '2', durationMinutes: '60' },
      values: { shootType: 'PORTRAIT', title: 'Bewerbung', personCount: 2, durationMinutes: 60 },
      errors: [],
    },
    {
      case: 'fee with comma',
      raw: { 'fee.amountMinor': '250,50' },
      values: { fee: { amountMinor: 25_050, currency: 'EUR' } },
      errors: [],
    },
    {
      case: 'new customer',
      raw: { 'customer.kind': 'NEW', 'customer.name': 'Ada', 'customer.email': '' },
      values: { customer: { kind: 'NEW', name: 'Ada' } },
      errors: [],
    },
    {
      case: 'value above the maximum of the draft',
      raw: { personCount: '25', title: 'Bewerbung' },
      values: { title: 'Bewerbung' },
      errors: [{ name: 'personCount', code: 'TOO_LARGE' }],
    },
    {
      case: 'number with letters',
      raw: { guestCount: '8o' },
      values: {},
      errors: [{ name: 'guestCount', code: 'INVALID_FORMAT' }],
    },
    {
      case: 'fee with three decimals',
      raw: { 'fee.amountMinor': '1,234' },
      values: {},
      errors: [{ name: 'fee.amountMinor', code: 'INVALID_FORMAT' }],
    },
    {
      case: 'title too long',
      raw: { title: 'x'.repeat(121) },
      values: {},
      errors: [{ name: 'title', code: 'TOO_LONG' }],
    },
    {
      case: 'unknown shoot type',
      raw: { shootType: 'SPORT' },
      values: {},
      errors: [],
    },
  ])('converts raw values: $case', (row) => {
    expect(fromRawValues(raw(row.raw))).toEqual({ values: row.values, errors: row.errors });
  });

  it('converts the values of a draft to raw values and back', () => {
    const values: BriefingDraftValues = {
      shootType: 'EVENT',
      customer: { kind: 'EXISTING', customerId: '019a0000-0000-7000-8000-000000000001' },
      title: 'Sommerfest',
      shootAt: toTimestamp('2026-07-04T14:30') ?? '',
      durationMinutes: 180,
      location: 'Hamburg',
      fee: { amountMinor: 120_050, currency: 'EUR' },
      notes: 'Bühne',
      eventName: 'Sommerfest',
      attendeeCount: 150,
      roomCount: 4,
    };

    const converted = toRawValues(values, ',');

    expect(converted['fee.amountMinor']).toBe('1200,50');
    expect(converted.shootAt).toBe('2026-07-04T14:30');
    expect(fromRawValues(converted)).toEqual({ values, errors: [] });
  });
});

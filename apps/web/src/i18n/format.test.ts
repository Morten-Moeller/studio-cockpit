import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatTime,
  useFormat,
} from './format.ts';
import { createI18n } from './i18n.ts';

const SPACE = /\s/g;

function normalize(value: string): string {
  return value.replace(SPACE, ' ');
}

const localDateTime = new Date(2026, 11, 8, 14, 5, 9);

describe('format', () => {
  it.each([
    {
      name: 'formatDate',
      language: 'de',
      actual: formatDate(localDateTime, 'de'),
      expected: '08.12.2026',
    },
    {
      name: 'formatDate',
      language: 'en',
      actual: formatDate(localDateTime, 'en'),
      expected: 'Dec 8, 2026',
    },
    {
      name: 'formatDateTime',
      language: 'de',
      actual: formatDateTime(localDateTime, 'de'),
      expected: '08.12.2026, 14:05:09',
    },
    {
      name: 'formatDateTime',
      language: 'en',
      actual: formatDateTime(localDateTime, 'en'),
      expected: 'Dec 8, 2026, 2:05:09 PM',
    },
    {
      name: 'formatNumber',
      language: 'de',
      actual: formatNumber(1234567.891, 'de'),
      expected: '1.234.567,891',
    },
    {
      name: 'formatNumber',
      language: 'en',
      actual: formatNumber(1234567.891, 'en'),
      expected: '1,234,567.891',
    },
    {
      name: 'formatCurrency',
      language: 'de',
      actual: formatCurrency({ amountMinor: 123450, currency: 'EUR' }, 'de'),
      expected: '1.234,50 €',
    },
    {
      name: 'formatCurrency',
      language: 'en',
      actual: formatCurrency({ amountMinor: 123450, currency: 'EUR' }, 'en'),
      expected: '€1,234.50',
    },
    {
      name: 'formatCurrency',
      language: 'de',
      actual: formatCurrency({ amountMinor: -5, currency: 'EUR' }, 'de'),
      expected: '-0,05 €',
    },
    {
      name: 'formatCurrency',
      language: 'en',
      actual: formatCurrency({ amountMinor: 1234, currency: 'JPY' }, 'en'),
      expected: '¥1,234',
    },
  ])(
    'formats dates, numbers and currency in German and English: $name ($language)',
    ({ actual, expected }) => {
      expect(normalize(actual)).toBe(expected);
    },
  );

  describe('in the time zone Europe/Berlin', () => {
    const originalTimeZone = process.env.TZ;

    beforeAll(() => {
      process.env.TZ = 'Europe/Berlin';
    });

    afterAll(() => {
      if (originalTimeZone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTimeZone;
      }
    });

    it.each([
      { language: 'de', expected: '10:05' },
      { language: 'en', expected: '10:05 AM' },
    ])('formats a time without seconds ($language)', ({ language, expected }) => {
      expect(normalize(formatTime('2026-06-17T08:05:00Z', language))).toBe(expected);
    });

    it('offers formatTime in useFormat', async () => {
      const i18n = await createI18n('en');
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(I18nextProvider, { i18n }, children);

      const { result } = renderHook(() => useFormat(), { wrapper });

      expect(normalize(result.current.formatTime('2026-06-17T08:05:00Z'))).toBe('10:05 AM');
    });
  });

  it('accepts a date as an RFC 3339 string', () => {
    const value = '2026-12-08T12:00:00Z';

    expect(formatDateTime(value, 'de')).toBe(
      new Intl.DateTimeFormat('de', { dateStyle: 'medium', timeStyle: 'medium' }).format(
        new Date(value),
      ),
    );
  });

  it('keeps Intl out of the features', () => {
    const sources = import.meta.glob<string>(
      ['/src/features/**/*.{ts,tsx}', '!/src/features/**/*.test.{ts,tsx}'],
      { query: '?raw', import: 'default', eager: true },
    );

    expect(Object.keys(sources).length).toBeGreaterThan(0);
    for (const [file, source] of Object.entries(sources)) {
      expect({ file, usesIntl: source.includes('Intl.') }).toEqual({ file, usesIntl: false });
    }
  });
});

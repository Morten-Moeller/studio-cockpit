import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export interface Money {
  amountMinor: number;
  currency: string;
}

type DateInput = Date | string | number;

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

export function formatDate(value: DateInput, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(toDate(value));
}

export function formatDateTime(value: DateInput, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'medium' }).format(
    toDate(value),
  );
}

export function formatTime(value: DateInput, language: string): string {
  return new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(toDate(value));
}

export function formatNumber(value: number, language: string): string {
  return new Intl.NumberFormat(language).format(value);
}

export function formatCurrency(money: Money, language: string): string {
  const format = new Intl.NumberFormat(language, { style: 'currency', currency: money.currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 0;
  return format.format(money.amountMinor / 10 ** digits);
}

export interface Format {
  formatDate(value: DateInput): string;
  formatDateTime(value: DateInput): string;
  formatTime(value: DateInput): string;
  formatNumber(value: number): string;
  formatCurrency(money: Money): string;
}

export function useFormat(): Format {
  const { i18n } = useTranslation();
  const language = i18n.language;
  return useMemo(
    () => ({
      formatDate: (value) => formatDate(value, language),
      formatDateTime: (value) => formatDateTime(value, language),
      formatTime: (value) => formatTime(value, language),
      formatNumber: (value) => formatNumber(value, language),
      formatCurrency: (money) => formatCurrency(money, language),
    }),
    [language],
  );
}

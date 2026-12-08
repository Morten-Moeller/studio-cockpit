import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LANGUAGE_STORAGE_KEY,
  changeLanguage,
  createI18n,
  initialLanguage,
  readStoredLanguage,
} from './i18n.ts';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'de';
});

afterEach(() => {
  vi.restoreAllMocks();
});

function blockStorage(): void {
  const denied = () => {
    throw new DOMException('The storage is blocked.', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);
}

describe('blocked storage', () => {
  it('reads no stored language and still switches the language', async () => {
    const i18n = await createI18n('de');
    blockStorage();

    expect(readStoredLanguage()).toBeNull();
    await changeLanguage(i18n, 'en');

    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('initialLanguage', () => {
  it.each([
    { case: 'stored choice', stored: 'en', preferred: ['de-DE'], expected: 'en' },
    { case: 'stored choice over the browser', stored: 'de', preferred: ['en-US'], expected: 'de' },
    { case: 'browser', stored: null, preferred: ['en-GB', 'de-DE'], expected: 'en' },
    {
      case: 'first supported browser language',
      stored: null,
      preferred: ['fr', 'de'],
      expected: 'de',
    },
    { case: 'fallback', stored: null, preferred: ['fr-FR', 'it'], expected: 'de' },
    { case: 'fallback without browser languages', stored: null, preferred: [], expected: 'de' },
    { case: 'unknown stored value', stored: 'fr', preferred: ['en-US'], expected: 'en' },
    { case: 'empty stored value', stored: '', preferred: ['en'], expected: 'en' },
  ])('picks the initial language: $case', ({ stored, preferred, expected }) => {
    expect(initialLanguage(stored, preferred)).toBe(expected);
  });
});

describe('changeLanguage', () => {
  it('switches the language, the document and the stored choice', async () => {
    const i18n = await createI18n('de');

    await changeLanguage(i18n, 'en');

    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(readStoredLanguage()).toBe('en');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLOR_SCHEME_STORAGE_KEY, readColorScheme, storeColorScheme } from './colorScheme.ts';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.colorScheme;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('colorScheme', () => {
  it.each([
    { case: 'no stored value', stored: null, expected: 'system' },
    { case: 'stored dark', stored: 'dark', expected: 'dark' },
    { case: 'stored light', stored: 'light', expected: 'light' },
    { case: 'unknown stored value', stored: 'blue', expected: 'system' },
  ])('reads the colour scheme: $case', ({ stored, expected }) => {
    if (stored !== null) {
      localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, stored);
    }

    expect(readColorScheme()).toBe(expected);
  });

  it('falls back to system and still applies a choice when the storage is blocked', () => {
    const denied = () => {
      throw new DOMException('The storage is blocked.', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);

    expect(readColorScheme()).toBe('system');
    storeColorScheme('dark');

    expect(document.documentElement.dataset.colorScheme).toBe('dark');
  });
});

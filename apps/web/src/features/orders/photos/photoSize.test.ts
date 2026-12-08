import { describe, expect, it } from 'vitest';
import { PHOTO_FILE_NAME_MAX } from '@studio-cockpit/schema';
import { fitWithin, jpegFileName, sizeParts, type Size, type SizeParts } from './photoSize.ts';

describe('fitWithin', () => {
  it.each<{ name: string; width: number; height: number; expected: Size }>([
    { name: 'landscape', width: 3000, height: 2000, expected: { width: 2048, height: 1365 } },
    { name: 'portrait', width: 3024, height: 4032, expected: { width: 1536, height: 2048 } },
    { name: 'square', width: 4096, height: 4096, expected: { width: 2048, height: 2048 } },
    {
      name: 'smaller than the edge',
      width: 800,
      height: 600,
      expected: { width: 800, height: 600 },
    },
    {
      name: 'exactly the edge',
      width: 2048,
      height: 1000,
      expected: { width: 2048, height: 1000 },
    },
    { name: 'rounding up', width: 4000, height: 2999, expected: { width: 2048, height: 1535 } },
    { name: 'very thin', width: 20000, height: 3, expected: { width: 2048, height: 1 } },
  ])('fits the size within the longest edge ($name)', ({ width, height, expected }) => {
    expect(fitWithin(width, height, 2048)).toEqual(expected);
  });
});

describe('jpegFileName', () => {
  it.each<{ name: string; input: string; expected: string }>([
    { name: 'png extension', input: 'studio.png', expected: 'studio.jpg' },
    { name: 'jpeg extension', input: 'IMG_0001.JPEG', expected: 'IMG_0001.jpg' },
    { name: 'several dots', input: 'shooting.2026.webp', expected: 'shooting.2026.jpg' },
    { name: 'without extension', input: 'referenz', expected: 'referenz.jpg' },
    { name: 'leading dot', input: '.hidden', expected: '.hidden.jpg' },
  ])('replaces the extension with jpg ($name)', ({ input, expected }) => {
    expect(jpegFileName(input)).toBe(expected);
  });

  it('shortens a long name to the maximum length', () => {
    const name = jpegFileName(`${'a'.repeat(400)}.png`);

    expect(name).toHaveLength(PHOTO_FILE_NAME_MAX);
    expect(name.endsWith('a.jpg')).toBe(true);
  });
});

describe('sizeParts', () => {
  it.each<{ bytes: number; expected: SizeParts }>([
    { bytes: 1, expected: { value: 1, unit: 'KB' } },
    { bytes: 421_888, expected: { value: 412, unit: 'KB' } },
    { bytes: 1023 * 1024, expected: { value: 1023, unit: 'KB' } },
    { bytes: 1024 * 1024 - 1, expected: { value: 1, unit: 'MB' } },
    { bytes: 1_572_864, expected: { value: 1.5, unit: 'MB' } },
    { bytes: 5 * 1024 * 1024, expected: { value: 5, unit: 'MB' } },
  ])('splits $bytes bytes into value and unit', ({ bytes, expected }) => {
    expect(sizeParts(bytes)).toEqual(expected);
  });
});

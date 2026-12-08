import { describe, expect, it } from 'vitest';
import type { PhotoMediaType } from '@studio-cockpit/schema';
import { detectMediaType } from './media-type.ts';

const text = (value: string) => [...new TextEncoder().encode(value)];

describe('detectMediaType', () => {
  it.each<{ name: string; bytes: number[]; expected: PhotoMediaType | undefined }>([
    { name: 'jpeg', bytes: [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], expected: 'image/jpeg' },
    {
      name: 'png',
      bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00],
      expected: 'image/png',
    },
    {
      name: 'webp',
      bytes: [...text('RIFF'), 0x24, 0x00, 0x00, 0x00, ...text('WEBPVP8 ')],
      expected: 'image/webp',
    },
    {
      name: 'riff without webp',
      bytes: [...text('RIFF'), 0, 0, 0, 0, ...text('WAVE')],
      expected: undefined,
    },
    {
      name: 'svg text',
      bytes: text('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      expected: undefined,
    },
    { name: 'gif', bytes: text('GIF89a'), expected: undefined },
    { name: 'empty', bytes: [], expected: undefined },
    { name: 'too short for jpeg', bytes: [0xff, 0xd8], expected: undefined },
    { name: 'too short for png', bytes: [0x89, 0x50, 0x4e, 0x47], expected: undefined },
    { name: 'too short for webp', bytes: text('RIFF1234WE'), expected: undefined },
  ])('detects the media type from the first bytes ($name)', ({ bytes, expected }) => {
    expect(detectMediaType(new Uint8Array(bytes))).toBe(expected);
  });
});

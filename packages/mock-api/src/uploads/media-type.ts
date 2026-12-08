import type { PhotoMediaType } from '@studio-cockpit/schema';

interface Signature {
  mediaType: PhotoMediaType;
  parts: { offset: number; bytes: readonly number[] }[];
}

const ASCII_RIFF = [0x52, 0x49, 0x46, 0x46];
const ASCII_WEBP = [0x57, 0x45, 0x42, 0x50];

const SIGNATURES: readonly Signature[] = [
  { mediaType: 'image/jpeg', parts: [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }] },
  {
    mediaType: 'image/png',
    parts: [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  },
  {
    mediaType: 'image/webp',
    parts: [
      { offset: 0, bytes: ASCII_RIFF },
      { offset: 8, bytes: ASCII_WEBP },
    ],
  },
];

export const SIGNATURE_LENGTH = 12;

function matches(bytes: Uint8Array, signature: Signature): boolean {
  return signature.parts.every((part) =>
    part.bytes.every((value, index) => bytes[part.offset + index] === value),
  );
}

export function detectMediaType(bytes: Uint8Array): PhotoMediaType | undefined {
  return SIGNATURES.find((signature) => matches(bytes, signature))?.mediaType;
}

import { z } from 'zod';
import { Id, Timestamp } from './scalars.ts';

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTOS_PER_ORDER_MAX = 20;
export const PHOTO_FILE_NAME_MAX = 255;
export const PHOTO_EDGE_MAX = 20_000;

export const PhotoMediaType = z.templateLiteral(['image/', z.enum(['jpeg', 'png', 'webp'])]);

export type PhotoMediaType = z.infer<typeof PhotoMediaType>;

export const PHOTO_MEDIA_TYPES: readonly PhotoMediaType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const PhotoEdge = z.number().int().min(1).max(PHOTO_EDGE_MAX);

export const PhotoUpload = z.object({
  file: z
    .file()
    .min(1)
    .max(PHOTO_MAX_BYTES)
    .mime([...PHOTO_MEDIA_TYPES]),
  width: z.coerce.number().int().min(1).max(PHOTO_EDGE_MAX),
  height: z.coerce.number().int().min(1).max(PHOTO_EDGE_MAX),
});

export type PhotoUpload = z.infer<typeof PhotoUpload>;

export const Photo = z.object({
  id: Id,
  orderId: Id,
  fileName: z.string().min(1).max(PHOTO_FILE_NAME_MAX),
  mediaType: PhotoMediaType,
  sizeBytes: z.number().int().min(1).max(PHOTO_MAX_BYTES),
  width: PhotoEdge,
  height: PhotoEdge,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export type Photo = z.infer<typeof Photo>;

import { v7 } from 'uuid';
import { PHOTOS_PER_ORDER_MAX, Photo, type PhotoMediaType } from '@studio-cockpit/schema';
import type { CockpitDatabase } from '../db/database.ts';

export class OrderNotFound {
  readonly orderId: string;

  constructor(orderId: string) {
    this.orderId = orderId;
  }
}

export class PhotoNotFound {
  readonly photoId: string;

  constructor(photoId: string) {
    this.photoId = photoId;
  }
}

export class PhotoLimitReached {
  readonly orderId: string;

  constructor(orderId: string) {
    this.orderId = orderId;
  }
}

export interface NewPhoto {
  orderId: string;
  fileName: string;
  mediaType: PhotoMediaType;
  width: number;
  height: number;
  bytes: ArrayBuffer;
}

export interface StoredPhotoContent {
  photo: Photo;
  bytes: ArrayBuffer;
}

function byCreation(left: Photo, right: Photo): number {
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

export async function readPhotos(
  database: CockpitDatabase,
  orderId: string,
): Promise<Photo[] | OrderNotFound> {
  const transaction = database.transaction(['orders', 'photos'], 'readonly');
  const [orderCount, photos] = await Promise.all([
    transaction.objectStore('orders').count(orderId),
    transaction.objectStore('photos').index('orderId').getAll(orderId),
    transaction.done,
  ]);
  if (orderCount === 0) {
    return new OrderNotFound(orderId);
  }
  return [...photos].sort(byCreation);
}

export async function addPhoto(
  database: CockpitDatabase,
  input: NewPhoto,
  now: () => Date,
): Promise<Photo | OrderNotFound | PhotoLimitReached> {
  const transaction = database.transaction(['orders', 'photos', 'photoContents'], 'readwrite');
  const photos = transaction.objectStore('photos');
  const [orderCount, photoCount] = await Promise.all([
    transaction.objectStore('orders').count(input.orderId),
    photos.index('orderId').count(input.orderId),
  ]);
  if (orderCount === 0) {
    await transaction.done;
    return new OrderNotFound(input.orderId);
  }
  if (photoCount >= PHOTOS_PER_ORDER_MAX) {
    await transaction.done;
    return new PhotoLimitReached(input.orderId);
  }
  const timestamp = now().toISOString();
  const photo = Photo.parse({
    id: v7(),
    orderId: input.orderId,
    fileName: input.fileName,
    mediaType: input.mediaType,
    sizeBytes: input.bytes.byteLength,
    width: input.width,
    height: input.height,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await Promise.all([
    photos.add(photo),
    transaction.objectStore('photoContents').add({ photoId: photo.id, bytes: input.bytes }),
    transaction.done,
  ]);
  return photo;
}

export async function readPhotoContent(
  database: CockpitDatabase,
  photoId: string,
): Promise<StoredPhotoContent | PhotoNotFound> {
  const transaction = database.transaction(['photos', 'photoContents'], 'readonly');
  const [photo, content] = await Promise.all([
    transaction.objectStore('photos').get(photoId),
    transaction.objectStore('photoContents').get(photoId),
    transaction.done,
  ]);
  if (photo === undefined || content === undefined) {
    return new PhotoNotFound(photoId);
  }
  return { photo, bytes: content.bytes };
}

export async function removePhoto(
  database: CockpitDatabase,
  photoId: string,
): Promise<undefined | PhotoNotFound> {
  const transaction = database.transaction(['photos', 'photoContents'], 'readwrite');
  const photos = transaction.objectStore('photos');
  const photoCount = await photos.count(photoId);
  if (photoCount === 0) {
    await transaction.done;
    return new PhotoNotFound(photoId);
  }
  await Promise.all([
    photos.delete(photoId),
    transaction.objectStore('photoContents').delete(photoId),
    transaction.done,
  ]);
  return undefined;
}

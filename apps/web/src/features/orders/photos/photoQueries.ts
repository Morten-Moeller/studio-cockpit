import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { Photo } from '@studio-cockpit/schema';
import { getJson, sendForm, sendJson } from '../../../api/http.ts';
import type { DownscaledPhoto } from './downscale.ts';

const PhotoList = z.array(Photo);

export function photosKey(orderId: string) {
  return ['photos', 'list', orderId] as const;
}

function orderPhotosPath(orderId: string): string {
  return `/api/orders/${encodeURIComponent(orderId)}/photos`;
}

export function photosQuery(orderId: string) {
  return queryOptions({
    queryKey: photosKey(orderId),
    queryFn: ({ signal }) => getJson(orderPhotosPath(orderId), PhotoList, signal),
  });
}

export function uploadPhoto(orderId: string, photo: DownscaledPhoto): Promise<void> {
  const body = new FormData();
  body.set('file', photo.blob, photo.fileName);
  body.set('width', String(photo.width));
  body.set('height', String(photo.height));
  return sendForm(orderPhotosPath(orderId), { body });
}

export function deletePhoto(photoId: string): Promise<void> {
  return sendJson(`/api/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' });
}

export function photoContentPath(photoId: string): string {
  return `/api/photos/${encodeURIComponent(photoId)}/content`;
}

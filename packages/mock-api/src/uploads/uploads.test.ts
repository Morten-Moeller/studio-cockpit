import 'fake-indexeddb/auto';
import { File as NodeFile } from 'node:buffer';
import { IDBFactory } from 'fake-indexeddb';
import { v7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  Created,
  PHOTO_FILE_NAME_MAX,
  PHOTO_MAX_BYTES,
  PHOTOS_PER_ORDER_MAX,
  Photo,
  Problem,
  type InvalidParam,
} from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { createServer } from '../node.ts';
import { applyTestState } from '../seed/demo-state.ts';
import { createExampleData } from '../seed/example-data.ts';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const example = createExampleData({ now: NOW });

const PhotoList = z.array(Photo);

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50];
const SVG = [...new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')];
const GIF = [...new TextEncoder().encode('GIF89a')];

const server = createServer();

const browserGlobals = { File: globalThis.File, FormData: globalThis.FormData };

beforeAll(async () => {
  const nodeForm = await new Response(new URLSearchParams()).formData();
  Object.assign(globalThis, { File: NodeFile, FormData: nodeForm.constructor });
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  await applyTestState('example-data', { now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
  Object.assign(globalThis, browserGlobals);
});

function largeJpeg(): Uint8Array {
  const bytes = new Uint8Array(PHOTO_MAX_BYTES + 1);
  bytes.set(JPEG);
  return bytes;
}

function orderAt(index: number): string {
  const order = example.orders[index];
  if (order === undefined) {
    throw new Error(`The example data has no order at ${index}.`);
  }
  return order.id;
}

interface UploadFields {
  bytes?: number[] | Uint8Array;
  type?: string;
  name?: string;
  width?: string;
  height?: string;
  withoutFile?: boolean;
}

function photoFile({ bytes = JPEG, type = 'image/jpeg', name = 'studio.jpg' }: UploadFields) {
  return new File([new Uint8Array(bytes)], name, { type });
}

function uploadForm(fields: UploadFields = {}): FormData {
  const form = new FormData();
  if (fields.withoutFile !== true) {
    form.set('file', photoFile(fields));
  }
  form.set('width', fields.width ?? '800');
  form.set('height', fields.height ?? '600');
  return form;
}

function upload(orderId: string, fields: UploadFields = {}) {
  return fetch(`/api/orders/${orderId}/photos`, { method: 'POST', body: uploadForm(fields) });
}

async function uploadPhoto(orderId: string, fields: UploadFields = {}): Promise<string> {
  const response = await upload(orderId, fields);
  expect(response.status).toBe(201);
  return Created.parse(await response.json()).id;
}

async function listPhotos(orderId: string): Promise<Photo[]> {
  const response = await fetch(`/api/orders/${orderId}/photos`);
  expect(response.status).toBe(200);
  return PhotoList.parse(await response.json());
}

async function readProblem(response: Response): Promise<Problem> {
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  return Problem.parse(await response.json());
}

async function countStoredPhotos(): Promise<number[]> {
  return withDatabase((database) =>
    Promise.all([database.count('photos'), database.count('photoContents')]),
  );
}

function deletePhoto(photoId: string) {
  return fetch(`/api/photos/${photoId}`, { method: 'DELETE' });
}

describe('POST and GET /api/orders/{orderId}/photos', () => {
  it('uploads a photo and lists it', async () => {
    const orderId = orderAt(0);

    const id = await uploadPhoto(orderId, {
      bytes: PNG,
      type: 'image/png',
      name: 'referenz.png',
      width: '1200',
      height: '900',
    });

    const photos = await listPhotos(orderId);
    expect(photos).toHaveLength(1);
    const photo = photos[0];
    expect(photo).toMatchObject({
      id,
      orderId,
      fileName: 'referenz.png',
      mediaType: 'image/png',
      sizeBytes: PNG.length,
      width: 1200,
      height: 900,
    });
    expect(photo?.createdAt).toBe(photo?.updatedAt);
  });

  it.each([
    { type: 'image/jpeg', bytes: JPEG },
    { type: 'image/png', bytes: PNG },
    { type: 'image/webp', bytes: WEBP },
  ])('uploads a photo of the type $type', async ({ type, bytes }) => {
    const orderId = orderAt(0);

    await uploadPhoto(orderId, { type, bytes });

    const photos = await listPhotos(orderId);
    expect(photos.map((photo) => photo.mediaType)).toEqual([type]);
  });

  it('lists the photos of an order by creation time', async () => {
    const orderId = orderAt(0);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-15T11:00:00.000Z'));
    const sameTime = [await uploadPhoto(orderId), await uploadPhoto(orderId)];
    vi.setSystemTime(new Date('2026-06-15T09:00:00.000Z'));
    const earlier = await uploadPhoto(orderId);

    const photos = await listPhotos(orderId);

    expect(photos.map((photo) => photo.id)).toEqual([earlier, ...[...sameTime].sort()]);
  });

  it('lists no photos for an order without photos', async () => {
    await uploadPhoto(orderAt(0));

    expect(await listPhotos(orderAt(1))).toEqual([]);
  });

  it('rejects a file larger than the limit', async () => {
    const response = await upload(orderAt(0), { bytes: largeJpeg() });

    expect(response.status).toBe(413);
    expect(await readProblem(response)).toMatchObject({ errorCode: 'PHOTO_TOO_LARGE' });
  });

  it.each([
    { type: 'image/svg+xml', bytes: SVG },
    { type: 'image/gif', bytes: GIF },
    { type: '', bytes: JPEG },
  ])('rejects a media type that is not allowed ($type)', async ({ type, bytes }) => {
    const response = await upload(orderAt(0), { type, bytes });

    expect(response.status).toBe(415);
    expect(await readProblem(response)).toMatchObject({ errorCode: 'PHOTO_TYPE_NOT_ALLOWED' });
  });

  it.each([
    { name: 'svg text as png', type: 'image/png', bytes: SVG },
    { name: 'png bytes as jpeg', type: 'image/jpeg', bytes: PNG },
    { name: 'jpeg bytes as webp', type: 'image/webp', bytes: JPEG },
  ])('rejects a file whose bytes do not match its media type ($name)', async ({ type, bytes }) => {
    const response = await upload(orderAt(0), { type, bytes });

    expect(response.status).toBe(415);
    expect(await readProblem(response)).toMatchObject({ errorCode: 'PHOTO_TYPE_NOT_ALLOWED' });
  });

  it.each<{ name: string; fields: UploadFields; invalidParam: InvalidParam }>([
    {
      name: 'missing file',
      fields: { withoutFile: true },
      invalidParam: { name: 'file', code: 'REQUIRED' },
    },
    { name: 'width 0', fields: { width: '0' }, invalidParam: { name: 'width', code: 'TOO_SMALL' } },
    {
      name: 'height 20001',
      fields: { height: '20001' },
      invalidParam: { name: 'height', code: 'TOO_LARGE' },
    },
    {
      name: 'empty file',
      fields: { bytes: [] },
      invalidParam: { name: 'file', code: 'TOO_SHORT' },
    },
    {
      name: 'file name too long',
      fields: { name: `${'a'.repeat(PHOTO_FILE_NAME_MAX - 3)}.jpg` },
      invalidParam: { name: 'file', code: 'TOO_LONG' },
    },
  ])(
    'rejects invalid form fields with invalid params ($name)',
    async ({ fields, invalidParam }) => {
      const response = await upload(orderAt(0), fields);

      expect(response.status).toBe(400);
      const problem = await readProblem(response);
      expect(problem.errorCode).toBe('VALIDATION_FAILED');
      expect(problem.invalidParams).toEqual([invalidParam]);
    },
  );

  it('accepts a file name of the maximum length', async () => {
    const name = `${'a'.repeat(PHOTO_FILE_NAME_MAX - 4)}.jpg`;

    await uploadPhoto(orderAt(0), { name });

    const photos = await listPhotos(orderAt(0));
    expect(photos.map((photo) => photo.fileName)).toEqual([name]);
  });

  it('rejects a body that is not multipart', async () => {
    const response = await fetch(`/api/orders/${orderAt(0)}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ width: 800, height: 600 }),
    });

    expect(response.status).toBe(400);
    const problem = await readProblem(response);
    expect(problem.errorCode).toBe('VALIDATION_FAILED');
    expect(problem.invalidParams).toEqual([{ name: '$', code: 'REQUIRED' }]);
  });

  it.each<{ name: string; fields: UploadFields; status: number }>([
    {
      name: 'type before size',
      fields: { type: 'image/gif', bytes: new Uint8Array(PHOTO_MAX_BYTES + 1) },
      status: 415,
    },
    {
      name: 'signature before invalid fields',
      fields: { type: 'image/png', bytes: SVG, width: '0' },
      status: 415,
    },
    {
      name: 'size before invalid fields',
      fields: { bytes: largeJpeg(), width: '0' },
      status: 413,
    },
  ])('answers the first error of several ($name)', async ({ fields, status }) => {
    const response = await upload(orderAt(0), fields);

    expect(response.status).toBe(status);
  });

  it('writes no record for a rejected upload', async () => {
    const orderId = orderAt(0);
    const rejected: UploadFields[] = [
      { bytes: largeJpeg() },
      { type: 'image/svg+xml', bytes: SVG },
      { type: 'image/png', bytes: SVG },
      { width: '0' },
      { bytes: [] },
    ];

    for (const fields of rejected) {
      const response = await upload(orderId, fields);
      expect(response.status).toBeGreaterThanOrEqual(400);
    }

    expect(await countStoredPhotos()).toEqual([0, 0]);
    expect(await listPhotos(orderId)).toEqual([]);
  });

  it('rejects the photo after the limit of the order', async () => {
    const orderId = orderAt(0);
    for (let index = 0; index < PHOTOS_PER_ORDER_MAX; index += 1) {
      await uploadPhoto(orderId);
    }

    const response = await upload(orderId);

    expect(response.status).toBe(409);
    expect(await readProblem(response)).toMatchObject({ errorCode: 'PHOTO_LIMIT_REACHED' });
    expect(await listPhotos(orderId)).toHaveLength(PHOTOS_PER_ORDER_MAX);
    expect(await countStoredPhotos()).toEqual([PHOTOS_PER_ORDER_MAX, PHOTOS_PER_ORDER_MAX]);
  });

  it.each([
    { name: 'unknown', orderId: v7() },
    { name: 'invalid', orderId: 'abc' },
  ])('answers not found for photos of an $name order', async ({ orderId }) => {
    const list = await fetch(`/api/orders/${orderId}/photos`);
    const created = await upload(orderId);

    expect(list.status).toBe(404);
    expect(await readProblem(list)).toMatchObject({ errorCode: 'NOT_FOUND' });
    expect(created.status).toBe(404);
    expect(await readProblem(created)).toMatchObject({ errorCode: 'NOT_FOUND' });
    expect(await countStoredPhotos()).toEqual([0, 0]);
  });
});

describe('GET /api/photos/{photoId}/content and DELETE /api/photos/{photoId}', () => {
  it('returns the stored bytes with the media type', async () => {
    const id = await uploadPhoto(orderAt(0), { type: 'image/webp', bytes: WEBP });

    const response = await fetch(`/api/photos/${id}/content`);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/webp');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Content-Length')).toBe(String(WEBP.length));
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(WEBP);
  });

  it('removes a photo and its content', async () => {
    const orderId = orderAt(0);
    const removed = await uploadPhoto(orderId);
    const kept = await uploadPhoto(orderId);

    const response = await deletePhoto(removed);

    expect(response.status).toBe(204);
    expect((await listPhotos(orderId)).map((photo) => photo.id)).toEqual([kept]);
    expect(await countStoredPhotos()).toEqual([1, 1]);
    const content = await fetch(`/api/photos/${removed}/content`);
    expect(content.status).toBe(404);
    expect(await readProblem(content)).toMatchObject({ errorCode: 'NOT_FOUND' });
    const again = await deletePhoto(removed);
    expect(again.status).toBe(404);
    expect(await readProblem(again)).toMatchObject({ errorCode: 'NOT_FOUND' });
  });

  it.each([
    { name: 'unknown', photoId: v7() },
    { name: 'invalid', photoId: 'abc' },
  ])('answers not found for an $name photo', async ({ photoId }) => {
    await uploadPhoto(orderAt(0));

    const content = await fetch(`/api/photos/${photoId}/content`);
    const removed = await deletePhoto(photoId);

    expect(content.status).toBe(404);
    expect(await readProblem(content)).toMatchObject({ errorCode: 'NOT_FOUND' });
    expect(removed.status).toBe(404);
    expect(await readProblem(removed)).toMatchObject({ errorCode: 'NOT_FOUND' });
    expect(await countStoredPhotos()).toEqual([1, 1]);
  });
});

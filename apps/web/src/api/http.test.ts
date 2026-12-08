import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DashboardLayout, OrderListItem, Page, Photo } from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { server } from '../test/setup.ts';
import { ApiError, getJson, sendForm, sendJson } from './http.ts';

const PATH = '/api/dashboard-layouts/DESKTOP';

const WIDGET = {
  id: '01938a40-0000-7000-8000-0000000009a1',
  type: 'NOTES',
  column: 0,
  row: 0,
  width: 4,
  height: 3,
} as const;

afterEach(() => {
  server.events.removeAllListeners();
});

describe('sendJson', () => {
  it('sends the body as json', async () => {
    const contentTypes: (string | null)[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PUT') {
        contentTypes.push(request.headers.get('Content-Type'));
      }
    });

    await sendJson(PATH, { method: 'PUT', body: { widgets: [WIDGET] } });

    expect(contentTypes).toEqual(['application/json']);
    const layout = await getJson(PATH, DashboardLayout);
    expect(layout.widgets).toEqual([WIDGET]);
  });

  it('resolves without a value on success', async () => {
    await expect(sendJson(PATH, { method: 'PUT', body: { widgets: [] } })).resolves.toBe(undefined);
  });

  it('throws an api error with the error code of the problem', async () => {
    const error = await sendJson(PATH, { method: 'PUT', body: {} }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, errorCode: 'VALIDATION_FAILED' });
  });

  it('throws an api error with an unknown error code without a problem', async () => {
    server.use(http.put(PATH, () => new HttpResponse('broken', { status: 502 })));

    const error = await sendJson(PATH, { method: 'PUT', body: { widgets: [] } }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, errorCode: 'UNKNOWN' });
  });
});

describe('sendForm', () => {
  const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];

  async function firstOrderId(): Promise<string> {
    await applyTestState('example-data', { now: new Date('2026-06-15T10:00:00.000Z') });
    const page = await getJson('/api/orders?pageSize=1', Page(OrderListItem));
    const id = page.items[0]?.id;
    if (id === undefined) {
      throw new Error('The example data has no order.');
    }
    return id;
  }

  function photoForm(bytes: number[], type: string): FormData {
    const body = new FormData();
    body.set('file', new File([new Uint8Array(bytes)], 'studio.jpg', { type }));
    body.set('width', '800');
    body.set('height', '600');
    return body;
  }

  it('sends the form data as multipart', async () => {
    const orderId = await firstOrderId();
    const contentTypes: (string | null)[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST') {
        contentTypes.push(request.headers.get('Content-Type'));
      }
    });
    const path = `/api/orders/${orderId}/photos`;

    await expect(sendForm(path, { body: photoForm(JPEG, 'image/jpeg') })).resolves.toBe(undefined);

    expect(contentTypes).toHaveLength(1);
    expect(contentTypes[0]).toMatch(/^multipart\/form-data; boundary=/);
    const photos = await getJson(path, z.array(Photo));
    expect(
      photos.map(({ fileName, sizeBytes, width }) => ({ fileName, sizeBytes, width })),
    ).toEqual([{ fileName: 'studio.jpg', sizeBytes: JPEG.length, width: 800 }]);
  });

  it('throws an api error with the error code of the problem', async () => {
    const orderId = await firstOrderId();

    const error = await sendForm(`/api/orders/${orderId}/photos`, {
      body: photoForm(JPEG, 'image/gif'),
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 415, errorCode: 'PHOTO_TYPE_NOT_ALLOWED' });
  });
});

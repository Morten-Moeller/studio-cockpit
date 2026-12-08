import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { DashboardLayout } from '@studio-cockpit/schema';
import { server } from '../test/setup.ts';
import { ApiError, getJson, sendJson } from './http.ts';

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

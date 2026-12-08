import '../../../test/uiSdk.ts';
import { Blob as NodeBlob } from 'node:buffer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderListItem, Page, PHOTO_MAX_BYTES, type ErrorCode } from '@studio-cockpit/schema';
import { applyTestState } from '@studio-cockpit/mock-api/node';
import { getJson } from '../../../api/http.ts';
import { createI18n } from '../../../i18n/i18n.ts';
import { server } from '../../../test/setup.ts';
import { ToastRegion } from '../../../ui/ToastRegion.tsx';
import { OrderPhotos } from './OrderPhotos.tsx';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const JPEG_HEAD = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];

interface ImageDoubles {
  createdUrls: string[];
  revokedUrls: string[];
  failDecodeOf: Set<string>;
  setOutputBytes: (size: number) => void;
}

let doubles: ImageDoubles;

function installImageDoubles(): ImageDoubles {
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  const failDecodeOf = new Set<string>();
  let outputBytes = 2048;
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn((file: File) =>
      failDecodeOf.has(file.name)
        ? Promise.reject(new DOMException('The image cannot be decoded.', 'InvalidStateError'))
        : Promise.resolve({ width: 3000, height: 2000, close: () => undefined }),
    ),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillStyle: '',
    fillRect: () => undefined,
    drawImage: () => undefined,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
    const bytes = new Uint8Array(outputBytes);
    bytes.set(JPEG_HEAD);
    callback(new NodeBlob([bytes], { type: 'image/jpeg' }) as unknown as Blob);
  });
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const url = `blob:test/${createdUrls.length + 1}`;
    createdUrls.push(url);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
    revokedUrls.push(url);
  });
  return {
    createdUrls,
    revokedUrls,
    failDecodeOf,
    setOutputBytes: (size) => {
      outputBytes = size;
    },
  };
}

beforeEach(() => {
  doubles = installImageDoubles();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  server.events.removeAllListeners();
});

async function firstOrderId(): Promise<string> {
  await applyTestState('example-data', { now: NOW });
  const page = await getJson('/api/orders?pageSize=1', Page(OrderListItem));
  const id = page.items[0]?.id;
  if (id === undefined) {
    throw new Error('The example data has no order.');
  }
  return id;
}

async function renderPhotos(orderId: string) {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <OrderPhotos orderId={orderId} />
        <ToastRegion />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  await screen.findByTestId('orders-photos-empty');
  return view;
}

function imageFile(name: string, type = 'image/png'): File {
  return new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, { type });
}

function problem(status: number, errorCode: ErrorCode) {
  return HttpResponse.json(
    { type: 'about:blank', title: 'Error', status, errorCode },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

async function choose(files: File[]): Promise<void> {
  const user = userEvent.setup({ applyAccept: false });
  await user.upload(screen.getByTestId('orders-photos-input'), files);
}

function queueStates(): string {
  return screen
    .queryAllByTestId('orders-photos-queue-item')
    .map((item) => item.getAttribute('data-state'))
    .join(',');
}

function countUploads(): { count: number } {
  const uploads = { count: 0 };
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'POST') {
      uploads.count += 1;
    }
  });
  return uploads;
}

describe('OrderPhotos', () => {
  it('uploads the files one after another', async () => {
    await renderPhotos(await firstOrderId());
    const snapshots: string[] = [];
    const observer = new MutationObserver(() => {
      const states = queueStates();
      if (snapshots.at(-1) !== states) {
        snapshots.push(states);
      }
    });
    observer.observe(screen.getByTestId('orders-photos'), {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });

    const releases: (() => void)[] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(
        () =>
          new Promise((resolve) => {
            releases.push(() => resolve({ width: 3000, height: 2000, close: () => undefined }));
          }),
      ),
    );

    await choose([imageFile('erstes.png'), imageFile('zweites.png')]);
    await waitFor(() => expect(queueStates()).toBe('preparing,waiting'));
    releases[0]?.();
    await waitFor(() => expect(queueStates()).toBe('preparing'));
    releases[1]?.();

    await waitFor(() => expect(screen.getAllByTestId('orders-photos-item')).toHaveLength(2));
    observer.disconnect();
    expect(snapshots).toEqual([
      'waiting,waiting',
      'preparing,waiting',
      'uploading,waiting',
      'preparing',
      'uploading',
      '',
    ]);
    expect(screen.queryAllByTestId('orders-photos-queue-item')).toHaveLength(0);
    const items = screen.getAllByTestId('orders-photos-item');
    expect(
      items.map((item) => within(item).getByTestId('orders-photos-item-name').textContent),
    ).toEqual(['erstes.jpg', 'zweites.jpg']);
    expect(items[0]?.getAttribute('data-width')).toBe('2048');
    expect(items[0]?.getAttribute('data-height')).toBe('1365');
    expect(screen.getByTestId('orders-photos-count').textContent).toBe('2 von 20 Fotos');
    expect(doubles.revokedUrls).toEqual(doubles.createdUrls);
    expect(doubles.createdUrls.length).toBeGreaterThan(0);
  });

  it('revokes the preview urls on unmount', async () => {
    server.use(http.post('/api/orders/:orderId/photos', () => problem(503, 'SERVICE_UNAVAILABLE')));
    const view = await renderPhotos(await firstOrderId());

    await choose([imageFile('wartet.png')]);
    await screen.findByTestId('orders-photos-queue-retry');
    expect(screen.getByTestId('orders-photos-queue-preview').getAttribute('src')).toBe(
      doubles.createdUrls.at(-1),
    );
    expect(doubles.revokedUrls).not.toContain(doubles.createdUrls.at(-1));

    view.unmount();

    expect(doubles.createdUrls.length).toBeGreaterThan(0);
    expect([...doubles.revokedUrls].sort()).toEqual([...doubles.createdUrls].sort());
  });

  it('rejects a file that cannot be decoded', async () => {
    await renderPhotos(await firstOrderId());
    doubles.failDecodeOf.add('kaputt.png');

    await choose([imageFile('kaputt.png'), imageFile('heil.png')]);

    await waitFor(() => expect(screen.getAllByTestId('orders-photos-item')).toHaveLength(1));
    const error = screen.getByTestId('orders-photos-queue-error');
    expect(error.textContent).toBe('Bild kann nicht gelesen werden');
    expect(screen.getByTestId('orders-photos-queue-dismiss')).toBeTruthy();
    expect(screen.queryByTestId('orders-photos-queue-retry')).toBeNull();
  });

  it('rejects a result larger than the limit', async () => {
    await renderPhotos(await firstOrderId());
    const uploads = countUploads();
    doubles.setOutputBytes(PHOTO_MAX_BYTES + 1);

    await choose([imageFile('riesig.png')]);

    expect((await screen.findByTestId('orders-photos-queue-error')).textContent).toBe(
      'Datei zu groß',
    );
    expect(uploads.count).toBe(0);
    expect(screen.getByTestId('orders-photos-empty')).toBeTruthy();
  });

  it('rejects a file that is not an image of an allowed type', async () => {
    await renderPhotos(await firstOrderId());
    const uploads = countUploads();

    await choose([imageFile('notiz.txt', 'text/plain'), imageFile('logo.svg', 'image/svg+xml')]);

    const errors = await screen.findAllByTestId('orders-photos-queue-error');
    expect(errors.map((error) => error.textContent)).toEqual([
      'Dateityp nicht erlaubt (JPEG, PNG, WebP)',
      'Dateityp nicht erlaubt (JPEG, PNG, WebP)',
    ]);
    expect(uploads.count).toBe(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it.each<{ status: number; errorCode: ErrorCode; text: string }>([
    { status: 409, errorCode: 'PHOTO_LIMIT_REACHED', text: 'Höchstens 20 Fotos je Auftrag' },
    { status: 413, errorCode: 'PHOTO_TOO_LARGE', text: 'Datei zu groß' },
    {
      status: 415,
      errorCode: 'PHOTO_TYPE_NOT_ALLOWED',
      text: 'Dateityp nicht erlaubt (JPEG, PNG, WebP)',
    },
  ])(
    'shows the text of the error code of the upload ($status)',
    async ({ status, errorCode, text }) => {
      server.use(http.post('/api/orders/:orderId/photos', () => problem(status, errorCode)));
      await renderPhotos(await firstOrderId());

      await choose([imageFile('abgelehnt.png')]);

      expect((await screen.findByTestId('orders-photos-queue-error')).textContent).toBe(text);
      expect(screen.queryByTestId('orders-photos-queue-retry')).toBeNull();
    },
  );

  it('retries the same downscaled file after an upload error', async () => {
    server.use(
      http.post('/api/orders/:orderId/photos', () => problem(503, 'SERVICE_UNAVAILABLE'), {
        once: true,
      }),
    );
    await renderPhotos(await firstOrderId());
    const user = userEvent.setup();

    await choose([imageFile('nochmal.png')]);
    const error = await screen.findByTestId('orders-photos-queue-error');
    expect(error.textContent).toBe('Hochladen fehlgeschlagen');
    await user.click(screen.getByTestId('orders-photos-queue-retry'));

    await waitFor(() => expect(screen.getAllByTestId('orders-photos-item')).toHaveLength(1));
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByTestId('orders-photos-queue-item')).toHaveLength(0);
  });

  it('shows the error state of the photo list and retries', async () => {
    const orderId = await firstOrderId();
    server.use(http.get('/api/orders/:orderId/photos', () => problem(503, 'SERVICE_UNAVAILABLE')));
    const i18n = await createI18n('de');
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <OrderPhotos orderId={orderId} />
        </QueryClientProvider>
      </I18nextProvider>,
    );

    const retry = await screen.findByTestId('orders-photos-retry');
    expect(screen.getByTestId('orders-photos-error').contains(retry)).toBe(true);
    server.resetHandlers();
    await user.click(retry);

    expect(await screen.findByTestId('orders-photos-empty')).toBeTruthy();
    expect(screen.queryByTestId('orders-photos-error')).toBeNull();
  });

  it('shows a placeholder for a thumbnail that does not load', async () => {
    server.use(http.get('/api/photos/:photoId/content', () => problem(404, 'NOT_FOUND')));
    await renderPhotos(await firstOrderId());
    await choose([imageFile('fehlt.png')]);
    const image = await screen.findByTestId('orders-photos-item-image');

    fireEvent.error(image);

    const broken = await screen.findByTestId('orders-photos-item-broken');
    expect(broken.getAttribute('aria-label')).toBe('fehlt.jpg');
    expect(screen.queryByTestId('orders-photos-item-image')).toBeNull();
  });

  it('keeps the photo when the deletion fails', async () => {
    server.use(http.delete('/api/photos/:photoId', () => problem(503, 'SERVICE_UNAVAILABLE')));
    await renderPhotos(await firstOrderId());
    const user = userEvent.setup();
    await choose([imageFile('bleibt.png')]);
    await screen.findByTestId('orders-photos-item');

    await user.click(screen.getByTestId('orders-photos-delete'));
    const dialog = await screen.findByTestId('ui-dialog');
    expect(dialog.textContent).toContain('bleibt.jpg');
    await user.click(within(dialog).getByTestId('orders-photos-delete-confirm'));

    expect((await screen.findByTestId('orders-photos-delete-error')).textContent).toBe(
      'Das Foto konnte nicht gelöscht werden. Versuchen Sie es erneut.',
    );
    expect(screen.getAllByTestId('orders-photos-item')).toHaveLength(1);
    expect(screen.getByTestId('orders-photos-count').textContent).toBe('1 von 20 Fotos');
  });
});

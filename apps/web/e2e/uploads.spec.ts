import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const UPLOAD_TIMEOUT = 15_000;

interface ImageSpec {
  name: string;
  width: number;
  height: number;
  type?: string;
}

interface FilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

interface UrlCounts {
  created: number;
  revoked: number;
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function photos(page: Page): Locator {
  return page.getByTestId('orders-photos');
}

function items(page: Page): Locator {
  return page.getByTestId('orders-photos-item');
}

function queueItems(page: Page): Locator {
  return page.getByTestId('orders-photos-queue-item');
}

async function openFirstOrder(page: Page): Promise<void> {
  await page.goto('/auftraege');
  const link = page.getByTestId('orders-row-link').first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByTestId('orders-detail')).toBeVisible();
  await expect(photos(page)).toBeVisible();
}

async function waitForEmptyList(page: Page): Promise<void> {
  await expect(page.getByTestId('orders-photos-empty')).toBeVisible({ timeout: UPLOAD_TIMEOUT });
}

async function makeImage(page: Page, spec: ImageSpec): Promise<FilePayload> {
  const type = spec.type ?? 'image/png';
  const base64 = await page.evaluate(
    async ({ width, height, mimeType }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (context === null) {
        throw new Error('The browser has no 2d canvas.');
      }
      context.fillStyle = 'steelblue';
      context.fillRect(0, 0, width, height);
      context.fillStyle = 'gold';
      context.fillRect(0, 0, width / 2, height / 2);
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, mimeType);
      });
      if (blob === null) {
        throw new Error('The canvas returned no image.');
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (const byte of bytes) {
        binary += String.fromCharCode(byte);
      }
      return btoa(binary);
    },
    { width: spec.width, height: spec.height, mimeType: type },
  );
  return { name: spec.name, mimeType: type, buffer: Buffer.from(base64, 'base64') };
}

function textFile(name: string, mimeType: string, content: string): FilePayload {
  return { name, mimeType, buffer: Buffer.from(content, 'utf8') };
}

async function choose(page: Page, files: FilePayload[]): Promise<void> {
  await page.getByTestId('orders-photos-input').setInputFiles(files);
}

async function uploadAndWait(page: Page, files: FilePayload[]): Promise<void> {
  const before = await items(page).count();
  await choose(page, files);
  await expect(items(page)).toHaveCount(before + files.length, { timeout: UPLOAD_TIMEOUT });
  await expect(queueItems(page)).toHaveCount(0);
}

async function minimumSize(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return Math.min(box?.width ?? 0, box?.height ?? 0);
}

async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

async function isFocusVisible(locator: Locator): Promise<boolean> {
  return locator.evaluate((element) => element.matches(':focus-visible'));
}

test.describe('order without photos', () => {
  test('shows the photo section with the empty state', async ({ page }, testInfo) => {
    await openFirstOrder(page);

    await expect(photos(page).getByRole('heading', { name: 'Fotos' })).toBeVisible();
    await expect(page.getByTestId('orders-photos-count')).toHaveText('0 von 20 Fotos');
    await waitForEmptyList(page);
    await expect(page.getByTestId('orders-photos-empty')).toContainText('Noch keine Fotos');
    await expect(page.getByTestId('orders-photos-dropzone')).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    if (testInfo.project.name === 'wide') {
      const listBox = await page.getByTestId('orders-scroll').boundingBox();
      const photosBox = await photos(page).boundingBox();
      expect(photosBox?.x ?? 0).toBeGreaterThanOrEqual((listBox?.x ?? 0) + (listBox?.width ?? 0));
    }
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  test('downscales a large image before the upload', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const image = await makeImage(page, { name: 'gross.png', width: 3000, height: 2000 });

    await uploadAndWait(page, [image]);

    const item = items(page).first();
    await expect(item).toHaveAttribute('data-width', '2048');
    await expect(item).toHaveAttribute('data-height', '1365');
    await expect(item.getByTestId('orders-photos-item-name')).toHaveText('gross.jpg');
    await expect(item.getByTestId('orders-photos-item-size')).toHaveText(
      /^\d{1,3}(\.\d{3})* KB$|^\d+(,\d)? MB$/,
    );
    await expect(item.getByTestId('orders-photos-item-dimensions')).toHaveText('2.048 × 1.365 px');
    const thumbnail = item.getByTestId('orders-photos-item-image');
    await thumbnail.scrollIntoViewIfNeeded();
    await expect(thumbnail).toHaveAttribute('alt', 'gross.jpg');
    await expect
      .poll(() => thumbnail.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByTestId('orders-photos-count')).toHaveText('1 von 20 Fotos');
  });

  test('keeps the size of a small image', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const image = await makeImage(page, { name: 'klein.webp', width: 800, height: 600 });

    await uploadAndWait(page, [image]);

    const item = items(page).first();
    await expect(item).toHaveAttribute('data-width', '800');
    await expect(item).toHaveAttribute('data-height', '600');
    await expect(item.getByTestId('orders-photos-item-name')).toHaveText('klein.jpg');
  });

  test('keeps the photo after a reload', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await uploadAndWait(page, [
      await makeImage(page, { name: 'bleibt.png', width: 640, height: 480 }),
    ]);

    await page.reload();

    await expect(items(page)).toHaveCount(1, { timeout: UPLOAD_TIMEOUT });
    await expect(items(page).first().getByTestId('orders-photos-item-name')).toHaveText(
      'bleibt.jpg',
    );
    await expect(page.getByTestId('orders-photos-count')).toHaveText('1 von 20 Fotos');
  });

  test('uploads the files dropped on the drop zone', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const dropzone = page.getByTestId('orders-photos-dropzone');
    const empty = await page.evaluateHandle(() => new DataTransfer());

    await dropzone.dispatchEvent('drop', { dataTransfer: empty });

    await expect(queueItems(page)).toHaveCount(0);
    await expect(page.getByTestId('orders-photos-count')).toHaveText('0 von 20 Fotos');

    const dataTransfer = await page.evaluateHandle(async () => {
      const transfer = new DataTransfer();
      for (const name of ['erstes.png', 'zweites.png']) {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 240;
        canvas.getContext('2d')?.fillRect(0, 0, 160, 120);
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/png');
        });
        if (blob !== null) {
          transfer.items.add(new File([blob], name, { type: 'image/png' }));
        }
      }
      return transfer;
    });

    await dropzone.dispatchEvent('dragover', { dataTransfer });
    await expect(dropzone).toHaveAttribute('data-dragging', 'true');
    await dropzone.dispatchEvent('drop', { dataTransfer });

    await expect(dropzone).toHaveAttribute('data-dragging', 'false');
    await expect(items(page)).toHaveCount(2, { timeout: UPLOAD_TIMEOUT });
    await expect(items(page).getByTestId('orders-photos-item-name')).toHaveText([
      'erstes.jpg',
      'zweites.jpg',
    ]);
  });

  test('uploads a photo from the camera input on touch devices', async ({ page }, testInfo) => {
    test.skip(!isTouch(testInfo), 'The camera button needs a touch pointer.');
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const camera = page.getByTestId('orders-photos-camera');
    const input = page.getByTestId('orders-photos-camera-input');

    await expect(camera).toBeVisible();
    await expect(input).toHaveAttribute('accept', 'image/*');
    await expect(input).toHaveAttribute('capture', 'environment');
    expect(await input.getAttribute('multiple')).toBeNull();
    await input.setInputFiles(
      await makeImage(page, { name: 'kamera.png', width: 3000, height: 2000 }),
    );

    await expect(items(page)).toHaveCount(1, { timeout: UPLOAD_TIMEOUT });
    await expect(items(page).first()).toHaveAttribute('data-width', '2048');
    await expect(items(page).first().getByTestId('orders-photos-item-name')).toHaveText(
      'kamera.jpg',
    );
  });

  test('shows no camera button with a mouse', async ({ page }, testInfo) => {
    test.skip(isTouch(testInfo), 'The camera button is shown with a touch pointer.');
    await openFirstOrder(page);
    await waitForEmptyList(page);

    await expect(page.getByTestId('orders-photos-choose')).toBeVisible();
    await expect(page.getByTestId('orders-photos-camera')).toHaveCount(0);
    await expect(page.getByTestId('orders-photos-camera-input')).toHaveCount(0);
  });

  test('revokes every preview url', async ({ page }) => {
    await page.addInitScript(() => {
      const counts = { created: 0, revoked: 0 };
      const create = URL.createObjectURL.bind(URL);
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = (object) => {
        counts.created += 1;
        return create(object);
      };
      URL.revokeObjectURL = (url) => {
        counts.revoked += 1;
        revoke(url);
      };
      Object.assign(window, { previewUrlCounts: counts });
    });
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const files = [
      await makeImage(page, { name: 'eins.png', width: 400, height: 300 }),
      await makeImage(page, { name: 'zwei.png', width: 400, height: 300 }),
    ];

    await uploadAndWait(page, files);

    const counts = await page.evaluate(
      () => (window as unknown as { previewUrlCounts: UrlCounts }).previewUrlCounts,
    );
    expect(counts.created).toBeGreaterThanOrEqual(2);
    expect(counts.revoked).toBe(counts.created);
  });

  test('rejects a file that is not an image of an allowed type', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const files = [
      textFile('notiz.txt', 'text/plain', 'Kein Bild'),
      textFile('logo.svg', 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>'),
      await makeImage(page, { name: 'gut.png', width: 400, height: 300 }),
    ];

    await choose(page, files);

    await expect(items(page)).toHaveCount(1, { timeout: UPLOAD_TIMEOUT });
    const errors = page.getByTestId('orders-photos-queue-error');
    await expect(errors).toHaveText([
      'Dateityp nicht erlaubt (JPEG, PNG, WebP)',
      'Dateityp nicht erlaubt (JPEG, PNG, WebP)',
    ]);
    await expect(page.getByTestId('orders-photos-queue-preview')).toHaveCount(0);

    await page.getByTestId('orders-photos-queue-dismiss').first().click();

    await expect(errors).toHaveCount(1);
  });

  test('uploads twenty photos and rejects the next one', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await openFirstOrder(page);
    await waitForEmptyList(page);
    const image = await makeImage(page, { name: 'serie.png', width: 40, height: 30 });
    const files = Array.from({ length: 21 }, (_, index) => ({
      ...image,
      name: `serie-${String(index + 1).padStart(2, '0')}.png`,
    }));

    await choose(page, files);

    await expect(items(page)).toHaveCount(20, { timeout: 60_000 });
    await expect(page.getByTestId('orders-photos-queue-error')).toHaveText(
      'Höchstens 20 Fotos je Auftrag',
    );
    await expect(page.getByTestId('orders-photos-count')).toHaveText('20 von 20 Fotos');
    await expect(page.getByTestId('orders-photos-limit')).toBeVisible();
    await expect(page.getByTestId('orders-photos-choose')).toBeDisabled();
    await expect(page.getByTestId('orders-photos-dropzone')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    if (isTouch(testInfo)) {
      await expect(page.getByTestId('orders-photos-camera')).toBeDisabled();
    }
  });

  test('deletes a photo after the confirmation', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await uploadAndWait(page, [
      await makeImage(page, { name: 'erstes.png', width: 400, height: 300 }),
      await makeImage(page, { name: 'zweites.png', width: 400, height: 300 }),
    ]);

    await items(page).first().getByTestId('orders-photos-delete').click();
    const dialog = page.getByTestId('ui-dialog');
    await expect(dialog).toContainText('erstes.jpg');
    await dialog.getByTestId('orders-photos-delete-confirm').click();

    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('ui-toast')).toContainText('Foto gelöscht');
    await expect(items(page)).toHaveCount(1);
    await expect(page.getByTestId('orders-photos-count')).toHaveText('1 von 20 Fotos');
    await expect(items(page).first().getByTestId('orders-photos-delete')).toBeFocused();

    await items(page).first().getByTestId('orders-photos-delete').click();
    await dialog.getByTestId('orders-photos-delete-confirm').click();

    await expect(items(page)).toHaveCount(0);
    await expect(page.getByTestId('orders-photos-choose')).toBeFocused();

    await page.reload();

    await waitForEmptyList(page);
    await expect(page.getByTestId('orders-photos-count')).toHaveText('0 von 20 Fotos');
  });

  test('keeps the photo when the dialog is closed', async ({ page }) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await uploadAndWait(page, [
      await makeImage(page, { name: 'bleibt.png', width: 400, height: 300 }),
    ]);
    const trigger = items(page).first().getByTestId('orders-photos-delete');
    const dialog = page.getByTestId('ui-dialog');

    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('orders-photos-delete-cancel').click();

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(items(page)).toHaveCount(1);
    await expect(page.getByTestId('orders-photos-count')).toHaveText('1 von 20 Fotos');
  });

  test('makes every photo control large enough for the pointer', async ({ page }, testInfo) => {
    const minimum = isTouch(testInfo) ? 44 : 24;
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await uploadAndWait(page, [
      await makeImage(page, { name: 'gross.png', width: 400, height: 300 }),
    ]);
    await choose(page, [textFile('notiz.txt', 'text/plain', 'Kein Bild')]);
    await expect(page.getByTestId('orders-photos-queue-dismiss')).toBeVisible();

    const controls = [
      page.getByTestId('orders-photos-choose'),
      page.getByTestId('orders-photos-delete'),
      page.getByTestId('orders-photos-queue-dismiss'),
    ];
    if (isTouch(testInfo)) {
      controls.push(page.getByTestId('orders-photos-camera'));
    }
    for (const control of controls) {
      expect(await minimumSize(control)).toBeGreaterThanOrEqual(minimum);
    }
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  test('reaches every photo control with the keyboard', async ({ page }, testInfo) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await uploadAndWait(page, [
      await makeImage(page, { name: 'eins.png', width: 400, height: 300 }),
      await makeImage(page, { name: 'zwei.png', width: 400, height: 300 }),
    ]);
    const choose = page.getByTestId('orders-photos-choose');
    const sequence = [
      ...(isTouch(testInfo) ? [page.getByTestId('orders-photos-camera')] : []),
      items(page).nth(0).getByTestId('orders-photos-delete'),
      items(page).nth(1).getByTestId('orders-photos-delete'),
    ];

    await choose.focus();
    for (const control of sequence) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      expect(await isFocusVisible(control)).toBe(true);
    }

    await choose.focus();
    const fileChooser = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    expect((await fileChooser).isMultiple()).toBe(true);
  });

  test('shows the photo section in english', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('studio-cockpit.language', 'en');
    });
    await openFirstOrder(page);

    await expect(photos(page).getByRole('heading', { name: 'Photos' })).toBeVisible();
    await expect(page.getByTestId('orders-photos-count')).toHaveText('0 of 20 photos');
  });
});

test.describe('slow network', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.goto('/auftraege');
    const link = page.getByTestId('orders-row-link').first();
    await expect(link).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    await link.click();

    const loading = page.getByTestId('orders-photos-loading');
    await expect(loading).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    await expect(loading).toHaveAttribute('role', 'status');
    await expect(page.getByTestId('orders-photos-empty')).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    await expect(loading).toHaveCount(0);
  });

  test('shows the preview and the progress of each file', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/auftraege');
    const link = page.getByTestId('orders-row-link').first();
    await expect(link).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    await link.click();
    await waitForEmptyList(page);
    const files = [
      await makeImage(page, { name: 'erstes.png', width: 1200, height: 900 }),
      await makeImage(page, { name: 'zweites.png', width: 1200, height: 900 }),
    ];
    const progress = page.getByTestId('orders-photos-progress');
    const announcement = page.getByTestId('orders-photos-announcement');

    await choose(page, files);

    await expect(queueItems(page)).toHaveCount(2);
    await expect(queueItems(page).nth(0)).toHaveAttribute('data-state', 'uploading');
    await expect(queueItems(page).nth(1)).toHaveAttribute('data-state', 'waiting');
    await expect(queueItems(page).nth(0).getByTestId('orders-photos-queue-preview')).toBeVisible();
    await expect(progress).toHaveText('0 von 2 hochgeladen');
    await expect(announcement).toHaveAttribute('aria-live', 'polite');
    await expect(announcement).toHaveText('2 Fotos werden hochgeladen');

    await expect(queueItems(page)).toHaveCount(1, { timeout: UPLOAD_TIMEOUT });
    await expect(queueItems(page).first()).toHaveAttribute('data-state', 'uploading');
    await expect(queueItems(page).first().getByTestId('orders-photos-queue-preview')).toBeVisible();
    await expect(progress).toHaveText('1 von 2 hochgeladen');
    await expect(progress).toHaveAttribute('value', '1');
    await expect(progress).toHaveAttribute('max', '2');

    await expect(queueItems(page)).toHaveCount(0, { timeout: UPLOAD_TIMEOUT });
    await expect(progress).toHaveCount(0);
    await expect(announcement).toHaveText('2 Fotos hochgeladen');
    await expect(items(page)).toHaveCount(2, { timeout: UPLOAD_TIMEOUT });
  });
});

test.describe('failing network', () => {
  test('shows the upload error and offers a retry', async ({ page }, testInfo) => {
    await openFirstOrder(page);
    await waitForEmptyList(page);
    await page
      .getByTestId('shell-nav-link')
      .and(page.getByRole('link', { name: 'Dashboard' }))
      .click();
    await page.getByTestId('widget-network-simulator-error-rate').selectOption('100');
    await expect(page.getByTestId('widget-network-simulator-error-rate')).toHaveValue('100');

    await page.goBack();

    await expect(photos(page)).toBeVisible({ timeout: UPLOAD_TIMEOUT });
    await choose(page, [await makeImage(page, { name: 'fehler.png', width: 400, height: 300 })]);
    await expect(page.getByTestId('orders-photos-queue-error')).toHaveText(
      'Hochladen fehlgeschlagen',
      { timeout: UPLOAD_TIMEOUT },
    );
    const retry = page.getByTestId('orders-photos-queue-retry');
    await expect(retry).toBeVisible();
    expect(await minimumSize(retry)).toBeGreaterThanOrEqual(isTouch(testInfo) ? 44 : 24);
    await expect(page.getByTestId('orders-photos-queue-preview')).toBeVisible();
    await expect(items(page)).toHaveCount(0);
  });
});

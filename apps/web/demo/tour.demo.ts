import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import type { E2eSetup, E2eSetupKey } from '@studio-cockpit/mock-api/node';

const E2E_SETUP_KEY: E2eSetupKey = 'studio-cockpit.e2e-setup';

type DeviceClass = 'phone' | 'tablet' | 'desktop' | 'wide';

interface Device {
  viewport: { width: number; height: number };
  touch: boolean;
}

const DEVICES: Record<DeviceClass, Device> = {
  phone: { viewport: { width: 390, height: 844 }, touch: true },
  tablet: { viewport: { width: 820, height: 1180 }, touch: true },
  desktop: { viewport: { width: 1440, height: 900 }, touch: false },
  wide: { viewport: { width: 2560, height: 1440 }, touch: false },
};

interface ContextDefaults {
  baseURL: string | undefined;
  locale: string | undefined;
  timezoneId: string | undefined;
  colorScheme: 'light' | 'dark' | 'no-preference' | null | undefined;
}

interface Point {
  x: number;
  y: number;
}

function videoDir(): string {
  const dir = process.env.DEMO_VIDEO_DIR;
  if (dir === undefined || dir === '') {
    throw new Error('DEMO_VIDEO_DIR is not set. Run "node scripts/record-demo.ts".');
  }
  return dir;
}

async function record(
  browser: Browser,
  defaults: ContextDefaults,
  deviceClass: DeviceClass,
  tour: (page: Page) => Promise<void>,
): Promise<void> {
  const { viewport, touch } = DEVICES[deviceClass];
  const dir = videoDir();
  const context = await browser.newContext({
    ...(defaults.baseURL === undefined ? {} : { baseURL: defaults.baseURL }),
    locale: defaults.locale ?? 'de-DE',
    timezoneId: defaults.timezoneId ?? 'Europe/Berlin',
    colorScheme: defaults.colorScheme ?? 'light',
    viewport,
    hasTouch: touch,
    isMobile: touch,
    recordVideo: { dir, size: viewport },
  });
  const setup: E2eSetup = {
    id: randomUUID(),
    state: 'example-data',
    network: { latencyMs: 0, errorRatePercent: 0, offline: false },
  };
  await context.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [E2E_SETUP_KEY, JSON.stringify(setup)] as const,
  );
  const page = await context.newPage();
  const video = page.video();
  await tour(page);
  await context.close();
  if (video === null) {
    throw new Error(`the ${deviceClass} tour has no video`);
  }
  await video.saveAs(join(dir, `${deviceClass}.webm`));
  await video.delete();
}

async function center(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
}

async function touchDrag(page: Page, from: Point, to: Point, steps: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y }],
  });
  for (let step = 1; step <= steps; step += 1) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * step) / steps,
          y: from.y + ((to.y - from.y) * step) / steps,
        },
      ],
    });
    await page.waitForTimeout(25);
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

async function scrollMain(page: Page, top: number): Promise<void> {
  await page.getByTestId('shell-main').evaluate((element, distance) => {
    element.scrollBy({ top: distance, behavior: 'smooth' });
  }, top);
  await page.waitForTimeout(900);
}

function navLink(page: Page, name: string): Locator {
  return page.getByTestId('shell-nav-link').and(page.getByRole('link', { name }));
}

test('phone: navigation at the bottom, order cards, swipe action and detail', async ({
  browser,
  baseURL,
  locale,
  timezoneId,
  colorScheme,
}) => {
  await record(browser, { baseURL, locale, timezoneId, colorScheme }, 'phone', async (page) => {
    await page.goto('/');
    await expect(page.getByTestId('shell-navigation')).toBeVisible();
    await page.waitForTimeout(600);
    await navLink(page, 'Aufträge').tap();
    await expect(page.getByTestId('orders-cards')).toBeVisible();
    await expect(page.getByTestId('orders-card').first()).toBeVisible();
    await page.waitForTimeout(800);
    await scrollMain(page, 500);
    await scrollMain(page, -500);
    const card = page.getByTestId('orders-card').and(page.locator('[data-status="REQUESTED"]'));
    const target = card.first();
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
    const from = { x: x + width * 0.85, y: y + height / 2 };
    await touchDrag(page, from, { x: from.x - width * 0.6, y: from.y }, 16);
    const undo = page.getByTestId('ui-toast-undo');
    await expect(undo).toBeVisible();
    await page.waitForTimeout(900);
    await undo.tap();
    await expect(page.getByTestId('ui-toast-undo')).toHaveCount(0);
    await page.waitForTimeout(400);
    await target.getByTestId('orders-row-link').tap();
    await expect(page.getByTestId('orders-detail')).toBeVisible();
    await page.waitForTimeout(1500);
  });
});

test('tablet: rail, dashboard and a widget moved by touch', async ({
  browser,
  baseURL,
  locale,
  timezoneId,
  colorScheme,
}) => {
  await record(browser, { baseURL, locale, timezoneId, colorScheme }, 'tablet', async (page) => {
    await page.goto('/');
    await expect(page.getByTestId('shell-navigation')).toBeVisible();
    await page.waitForTimeout(600);
    await navLink(page, 'Dashboard').tap();
    await expect(page.getByTestId('dashboard-grid')).toBeVisible();
    await page.waitForTimeout(1200);
    const handle = page.getByTestId('dashboard-move-upcoming-orders');
    const start = await center(handle);
    const first = await center(page.getByTestId('dashboard-widget-upcoming-orders'));
    const second = await center(page.getByTestId('dashboard-widget-this-week'));
    await touchDrag(
      page,
      start,
      { x: start.x + second.x - first.x, y: start.y + second.y - first.y },
      30,
    );
    await page.waitForTimeout(2000);
  });
});

test('desktop: command palette and briefing form with error summary', async ({
  browser,
  baseURL,
  locale,
  timezoneId,
  colorScheme,
}) => {
  await record(browser, { baseURL, locale, timezoneId, colorScheme }, 'desktop', async (page) => {
    await page.goto('/');
    await expect(page.getByTestId('shell-navigation')).toBeVisible();
    await page.waitForTimeout(600);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByTestId('ui-command-input')).toBeFocused();
    await page.waitForTimeout(400);
    await page.getByTestId('ui-command-input').pressSequentially('Brief', { delay: 120 });
    await page.waitForTimeout(600);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/briefing$/);
    await page.waitForTimeout(800);
    await page.getByTestId('briefing-new').click();
    await expect(page.getByTestId('briefing-form')).toBeVisible();
    await page.waitForTimeout(800);
    await page.getByTestId('briefing-next').click();
    await expect(page.getByTestId('briefing-error-summary')).toBeVisible();
    await page.waitForTimeout(2000);
  });
});

test('wide: master-detail of the order list and the network simulator', async ({
  browser,
  baseURL,
  locale,
  timezoneId,
  colorScheme,
}) => {
  await record(browser, { baseURL, locale, timezoneId, colorScheme }, 'wide', async (page) => {
    await page.goto('/auftraege');
    await expect(page.getByTestId('orders-table')).toBeVisible();
    await page.waitForTimeout(600);
    const links = page.getByTestId('orders-row-link');
    await links.nth(0).click();
    await expect(page.getByTestId('orders-detail')).toBeVisible();
    await page.waitForTimeout(1000);
    await links.nth(1).click();
    await expect(page.getByTestId('orders-detail')).toBeVisible();
    await page.waitForTimeout(1000);
    await navLink(page, 'Dashboard').click();
    await expect(page.getByTestId('widget-network-simulator-panel')).toBeVisible();
    await page.waitForTimeout(600);
    await page.getByTestId('widget-network-simulator-latency').selectOption('1000');
    await page.waitForTimeout(800);
    await navLink(page, 'Aufträge').click();
    await expect(page.getByTestId('orders-table')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(400);
    await links.nth(2).click();
    await expect(page.getByTestId('orders-detail-loading')).toBeVisible();
    await expect(page.getByTestId('orders-detail')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1200);
  });
});

import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const FIXED_TIME = new Date('2026-06-17T10:00:00+02:00');
const NEXT_WEEK = new Date('2026-06-24T10:00:00+02:00');
const ERROR_TIMEOUT = 20_000;
const STATUS_LABELS: Record<string, string> = { REQUESTED: 'Angefragt', CONFIRMED: 'Bestätigt' };

interface ExpectedOrder {
  id: string;
  title: string;
  customerName: string;
  status: string;
  shootAt: string;
}

interface Box {
  top: number;
  bottom: number;
  left: number;
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function card(page: Page): Locator {
  return page.getByTestId('dashboard-widget-upcoming-orders');
}

function list(page: Page): Locator {
  return card(page).getByTestId('widget-upcoming-orders-list');
}

function items(page: Page): Locator {
  return card(page).getByTestId('widget-upcoming-orders-item');
}

async function openDashboard(page: Page, time = FIXED_TIME): Promise<void> {
  await page.clock.setFixedTime(time);
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await expect(list(page)).toBeVisible();
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

function readExpected(page: Page, shootFrom: string): Promise<ExpectedOrder[]> {
  return page.evaluate(async (from) => {
    const orders: ExpectedOrder[] = [];
    for (const status of ['CONFIRMED', 'REQUESTED']) {
      const search = new URLSearchParams({
        status,
        shootFrom: from,
        sort: 'SHOOT_AT',
        direction: 'ASC',
        pageSize: '5',
      });
      const response = await fetch(`/api/orders?${search.toString()}`);
      const body = (await response.json()) as { items: ExpectedOrder[] };
      orders.push(...body.items);
    }
    return orders
      .sort(
        (left, right) =>
          Date.parse(left.shootAt) - Date.parse(right.shootAt) || left.id.localeCompare(right.id),
      )
      .slice(0, 5);
  }, shootFrom);
}

async function readAttribute(locator: Locator, name: string): Promise<string[]> {
  return locator.evaluateAll(
    (elements, attribute) => elements.map((element) => element.getAttribute(attribute) ?? ''),
    name,
  );
}

async function contentWidth(page: Page): Promise<{ width: number; rem: number }> {
  return card(page).evaluate((element) => ({
    width: element.clientWidth,
    rem: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
}

async function partBoxes(item: Locator): Promise<Box[]> {
  return item.evaluate((element) =>
    Array.from(element.children).map((child) => {
      const rect = child.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left };
    }),
  );
}

test('shows the next upcoming orders from now', async ({ page }) => {
  await openDashboard(page);

  const expected = await readExpected(page, FIXED_TIME.toISOString());
  expect(expected.length).toBeGreaterThan(0);
  expect(expected.length).toBeLessThanOrEqual(5);
  await expect(items(page)).toHaveCount(expected.length);
  expect(await readAttribute(items(page), 'data-order-id')).toEqual(
    expected.map((order) => order.id),
  );
  const times = (await readAttribute(items(page), 'data-shoot-at')).map((value) =>
    Date.parse(value),
  );
  expect(times).toEqual([...times].sort((left, right) => left - right));
  for (const [index, order] of expected.entries()) {
    const item = items(page).nth(index);
    expect(Date.parse(order.shootAt)).toBeGreaterThanOrEqual(FIXED_TIME.getTime());
    await expect(item).toHaveAttribute('data-status', /^(?:REQUESTED|CONFIRMED)$/);
    await expect(item).toContainText(order.title);
    await expect(item).toContainText(order.customerName);
    await expect(item).toContainText(STATUS_LABELS[order.status] ?? '');
    await expect(item).toContainText(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}(?!:\d)/);
  }
  await expect(card(page).getByTestId('dashboard-widget-placeholder')).toHaveCount(0);
});

test('opens the order detail with the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const first = items(page).first();
  const orderId = (await first.getAttribute('data-order-id')) ?? '';

  await press(first, testInfo);

  await expect.poll(() => new URL(page.url()).pathname).toBe(`/auftraege/${orderId}`);
  await expect(page.getByTestId('orders-detail')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('opens the order detail with the keyboard', async ({ page }) => {
  await openDashboard(page);
  const first = items(page).first();
  const orderId = (await first.getAttribute('data-order-id')) ?? '';

  await page.getByTestId('dashboard-remove-upcoming-orders').focus();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');

  await expect.poll(() => new URL(page.url()).pathname).toBe(`/auftraege/${orderId}`);
  await expect(page.getByTestId('orders-detail')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test.describe('with latency', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard-grid')).toBeVisible({ timeout: 15_000 });

    await expect(card(page).getByTestId('widget-upcoming-orders-loading')).toBeVisible();
    await expect(list(page)).toBeVisible({ timeout: 15_000 });
    await expect(card(page).getByTestId('widget-upcoming-orders-loading')).toHaveCount(0);
  });
});

test.describe('without orders', () => {
  test.use({ demoState: 'empty' });

  test('shows the empty state without orders', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto('/dashboard');

    const empty = card(page).getByTestId('widget-upcoming-orders-empty');
    await expect(empty).toBeVisible();
    await expect(empty.getByTestId('widget-upcoming-orders-all')).toBeVisible();
    await expect(list(page)).toHaveCount(0);
  });
});

test('shows the error state when every request fails and recovers when the error rate is zero', async ({
  page,
}) => {
  await openDashboard(page);
  const errorRate = page.getByTestId('widget-network-simulator-error-rate');
  const navigation = page.getByTestId('shell-nav-link');

  await errorRate.selectOption('100');
  await page.clock.setFixedTime(NEXT_WEEK);
  await navigation.and(page.getByRole('link', { name: 'Aufträge' })).click();
  await expect(page).toHaveURL(/\/auftraege$/);
  await navigation.and(page.getByRole('link', { name: 'Dashboard' })).click();

  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await expect(card(page).getByTestId('widget-upcoming-orders-error')).toBeVisible({
    timeout: ERROR_TIMEOUT,
  });
  await expect(card(page).getByTestId('widget-upcoming-orders-retry')).toBeVisible();
  await expect(list(page)).toHaveCount(0);

  await errorRate.selectOption('0');

  await expect(list(page)).toBeVisible({ timeout: ERROR_TIMEOUT });
  await expect(card(page).getByTestId('widget-upcoming-orders-error')).toHaveCount(0);
  const times = (await readAttribute(items(page), 'data-shoot-at')).map((value) =>
    Date.parse(value),
  );
  expect(times.length).toBeGreaterThan(0);
  for (const time of times) {
    expect(time).toBeGreaterThanOrEqual(NEXT_WEEK.getTime());
  }
});

test('arranges the content for the width of the card', async ({ page }) => {
  await openDashboard(page);
  const { width, rem } = await contentWidth(page);
  const boxes = await partBoxes(items(page).first());
  expect(boxes).toHaveLength(3);
  const [when, what, status] = boxes as [Box, Box, Box];

  if (width < 30 * rem) {
    expect(what.top).toBeGreaterThanOrEqual(when.bottom - 1);
    expect(status.top).toBeGreaterThanOrEqual(what.bottom - 1);
  } else {
    expect(what.left).toBeGreaterThan(when.left);
    expect(status.left).toBeGreaterThan(what.left);
    for (const box of [what, status]) {
      expect(box.top).toBeLessThan(when.bottom);
      expect(box.bottom).toBeGreaterThan(when.top);
    }
  }
});

test('sizes the links for the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const minimum = isTouch(testInfo) ? 44 : 24;

  const links = [
    ...(await items(page).all()),
    card(page).getByTestId('widget-upcoming-orders-all'),
  ];
  for (const link of links) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(minimum);
  }
});

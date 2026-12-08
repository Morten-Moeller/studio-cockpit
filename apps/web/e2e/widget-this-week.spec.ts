import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const FIXED_TIME = new Date('2026-06-17T10:00:00+02:00');
const NEXT_WEEK = new Date('2026-06-24T10:00:00+02:00');
const ERROR_TIMEOUT = 20_000;
const WEEK_DAYS = [
  '2026-06-15',
  '2026-06-16',
  '2026-06-17',
  '2026-06-18',
  '2026-06-19',
  '2026-06-20',
  '2026-06-21',
];
const NEXT_WEEK_DAYS = [
  '2026-06-22',
  '2026-06-23',
  '2026-06-24',
  '2026-06-25',
  '2026-06-26',
  '2026-06-27',
  '2026-06-28',
];
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function card(page: Page): Locator {
  return page.getByTestId('dashboard-widget-this-week');
}

function daysList(page: Page): Locator {
  return card(page).getByTestId('widget-this-week-days');
}

function days(page: Page): Locator {
  return card(page).getByTestId('widget-this-week-day');
}

function items(page: Page): Locator {
  return card(page).getByTestId('widget-this-week-item');
}

function berlinDay(value: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

async function openDashboard(page: Page, time = FIXED_TIME): Promise<void> {
  await page.clock.setFixedTime(time);
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await expect(daysList(page)).toBeVisible();
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

async function readAttribute(locator: Locator, name: string): Promise<string[]> {
  return locator.evaluateAll(
    (elements, attribute) => elements.map((element) => element.getAttribute(attribute) ?? ''),
    name,
  );
}

function countWeekOrders(page: Page, shootFrom: string, shootTo: string): Promise<number> {
  return page.evaluate(
    async ([from, to]) => {
      const search = new URLSearchParams({ shootFrom: from, shootTo: to, pageSize: '100' });
      const response = await fetch(`/api/orders?${search.toString()}`);
      const body = (await response.json()) as { items: { status: string }[] };
      return body.items.filter((item) => item.status !== 'CANCELLED').length;
    },
    [shootFrom, shootTo] as const,
  );
}

async function expectWeek(page: Page, range: string, weekDays: string[], today: string) {
  await expect(card(page).getByTestId('widget-this-week-range')).toHaveText(range);
  expect(await readAttribute(days(page), 'data-day')).toEqual(weekDays);
  await expect(days(page).and(page.locator('[aria-current="date"]'))).toHaveAttribute(
    'data-day',
    today,
  );
}

test('shows the orders of the current week per day', async ({ page }) => {
  await openDashboard(page);

  await expectWeek(page, '15.06.2026 – 21.06.2026', WEEK_DAYS, '2026-06-17');
  for (const [index, weekday] of WEEKDAYS.entries()) {
    await expect(days(page).nth(index).getByRole('heading')).toContainText(weekday);
  }
  const expectedCount = await countWeekOrders(
    page,
    '2026-06-15T00:00:00.000+02:00',
    '2026-06-21T23:59:59.999+02:00',
  );
  expect(expectedCount).toBeGreaterThan(0);
  await expect(items(page)).toHaveCount(expectedCount);
  for (const day of await days(page).all()) {
    const dayKey = (await day.getAttribute('data-day')) ?? '';
    const dayItems = day.getByTestId('widget-this-week-item');
    const count = await dayItems.count();
    if (count === 0) {
      await expect(day.getByTestId('widget-this-week-day-empty')).toBeVisible();
    }
    for (const shootAt of await readAttribute(dayItems, 'data-shoot-at')) {
      expect(berlinDay(shootAt)).toBe(dayKey);
    }
    for (const item of await dayItems.all()) {
      await expect(item).toContainText(/^\d{2}:\d{2}(?!:\d)/);
    }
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

  await page.getByTestId('dashboard-remove-this-week').focus();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');

  await expect.poll(() => new URL(page.url()).pathname).toBe(`/auftraege/${orderId}`);
  await expect(page.getByTestId('orders-detail')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('opens the orders list filtered to the week', async ({ page }, testInfo) => {
  await openDashboard(page);

  await press(card(page).getByTestId('widget-this-week-all'), testInfo);

  await expect(page).toHaveURL(/\/auftraege\?/);
  const searchParams = new URL(page.url()).searchParams;
  expect(searchParams.get('from')).toBe('2026-06-15');
  expect(searchParams.get('to')).toBe('2026-06-21');
});

test.describe('with latency', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard-grid')).toBeVisible({ timeout: 15_000 });

    await expect(card(page).getByTestId('widget-this-week-loading')).toBeVisible();
    await expect(daysList(page)).toBeVisible({ timeout: 15_000 });
    await expect(card(page).getByTestId('widget-this-week-loading')).toHaveCount(0);
  });
});

test.describe('without orders', () => {
  test.use({ demoState: 'empty' });

  test('shows the empty state without orders', async ({ page }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto('/dashboard');

    await expect(card(page).getByTestId('widget-this-week-empty')).toBeVisible();
    await expect(days(page)).toHaveCount(7);
    await expect(card(page).getByTestId('widget-this-week-day-empty')).toHaveCount(7);
    await expect(items(page)).toHaveCount(0);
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
  await expect(card(page).getByTestId('widget-this-week-error')).toBeVisible({
    timeout: ERROR_TIMEOUT,
  });
  await expect(card(page).getByTestId('widget-this-week-retry')).toBeVisible();
  await expect(daysList(page)).toHaveCount(0);

  await errorRate.selectOption('0');

  await expect(daysList(page)).toBeVisible({ timeout: ERROR_TIMEOUT });
  await expect(card(page).getByTestId('widget-this-week-error')).toHaveCount(0);
  await expectWeek(page, '22.06.2026 – 28.06.2026', NEXT_WEEK_DAYS, '2026-06-24');
});

test('arranges the content for the width of the card', async ({ page }) => {
  await openDashboard(page);
  const { width, rem } = await card(page).evaluate((element) => ({
    width: element.clientWidth,
    rem: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  }));
  const tops = await days(page).evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().top),
  );
  expect(tops).toHaveLength(7);

  const rows = new Set(tops.map((top) => Math.round(top)));
  if (width < 30 * rem) {
    for (let index = 1; index < tops.length; index += 1) {
      expect(tops[index]).toBeGreaterThan(tops[index - 1] ?? 0);
    }
  } else if (width < 40 * rem) {
    expect(rows.size).toBe(2);
    for (const top of tops.slice(1, 4)) {
      expect(Math.abs(top - (tops[0] ?? 0))).toBeLessThan(1);
    }
    for (const top of tops.slice(5)) {
      expect(Math.abs(top - (tops[4] ?? 0))).toBeLessThan(1);
    }
  } else {
    for (const top of tops) {
      expect(Math.abs(top - (tops[0] ?? 0))).toBeLessThan(1);
    }
  }
});

test('sizes the links for the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const minimum = isTouch(testInfo) ? 44 : 24;

  const links = [...(await items(page).all()), card(page).getByTestId('widget-this-week-all')];
  for (const link of links) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(minimum);
  }
});

test('keeps sunday evening in the current week', async ({ page }) => {
  await openDashboard(page, new Date('2026-06-21T23:30:00+02:00'));

  await expectWeek(page, '15.06.2026 – 21.06.2026', WEEK_DAYS, '2026-06-21');
});

test('starts a new week on monday morning', async ({ page }) => {
  await openDashboard(page, new Date('2026-06-22T00:30:00+02:00'));

  await expectWeek(page, '22.06.2026 – 28.06.2026', NEXT_WEEK_DAYS, '2026-06-22');
});

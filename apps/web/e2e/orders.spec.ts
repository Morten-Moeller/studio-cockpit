import { randomUUID } from 'node:crypto';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const WIDE_COLUMN_PROJECTS = ['desktop', 'wide'];
const ERROR_TIMEOUT = 15_000;
const FIXED_TIME = new Date('2026-06-15T10:00:00+02:00');
const ENGLISH_STATUS = ['Requested', 'Confirmed', 'In progress', 'Delivered', 'Cancelled'];

interface Box {
  width: number;
  height: number;
}

function isPhone(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'phone';
}

function isWide(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'wide';
}

function unknownOrderId(): string {
  const id = randomUUID();
  return `${id.slice(0, 14)}7${id.slice(15)}`;
}

function berlinDay(value: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

function rows(page: Page): Locator {
  return page.locator('[data-testid="orders-row"], [data-testid="orders-card"]');
}

function searchParam(page: Page, name: string): string | null {
  return new URL(page.url()).searchParams.get(name);
}

async function waitForRows(page: Page): Promise<void> {
  await expect(rows(page).first()).toBeVisible();
  await expect(page.getByTestId('orders-scroll')).toHaveAttribute('aria-busy', 'false');
}

async function openOrders(page: Page, search = ''): Promise<void> {
  await page.goto(`/auftraege${search}`);
  await expect(page.getByTestId('orders-screen')).toBeVisible();
  await waitForRows(page);
}

async function rowValues(page: Page, attribute: string): Promise<string[]> {
  return rows(page).evaluateAll(
    (elements, name) => elements.map((element) => element.getAttribute(name) ?? ''),
    attribute,
  );
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box ?? { width: 0, height: 0 };
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function rowOf(page: Page, orderId: string): Locator {
  return rows(page).filter({ has: page.locator(`[data-order-link="${orderId}"]`) });
}

interface OrderRef {
  row: Locator;
  orderId: string;
  title: string;
}

async function firstOrder(page: Page): Promise<OrderRef> {
  const link = rows(page).first().getByTestId('orders-row-link');
  const orderId = (await link.getAttribute('data-order-link')) ?? '';
  const title = (await link.textContent()) ?? '';
  return { row: rowOf(page, orderId), orderId, title };
}

async function orderWithStatus(page: Page, status: string): Promise<OrderRef> {
  await openOrders(page, `?status=${status}`);
  const { orderId, title } = await firstOrder(page);
  const customerId = (await rowOf(page, orderId).getAttribute('data-customer-id')) ?? '';
  await openOrders(page, `?${new URLSearchParams({ customerId, q: title }).toString()}`);
  const row = rowOf(page, orderId);
  await expect(row).toHaveCount(1);
  return { row, orderId, title };
}

function countPatches(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.method() === 'PATCH') {
      count += 1;
    }
  });
  return () => count;
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

async function chooseStatus(
  page: Page,
  row: Locator,
  status: string,
  testInfo: TestInfo,
): Promise<void> {
  await press(row.getByTestId('orders-status-menu'), testInfo);
  await expect(page.getByTestId('ui-menu')).toBeVisible();
  await press(page.locator(`[data-testid="ui-menu-item"][data-value="${status}"]`), testInfo);
}

async function expectStatusAfterReload(page: Page, orderId: string, text: string): Promise<void> {
  await page.goto(`/auftraege/${orderId}`);
  await expect(page.getByTestId('orders-detail-status')).toContainText(text);
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
}

interface Point {
  x: number;
  y: number;
}

interface TouchGesture {
  move: (to: Point, steps?: number) => Promise<void>;
  end: () => Promise<void>;
}

async function startTouch(page: Page, from: Point): Promise<TouchGesture> {
  const session = await page.context().newCDPSession(page);
  let current = from;
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y }],
  });
  return {
    move: async (to, steps = 8) => {
      const start = current;
      for (let step = 1; step <= steps; step += 1) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            {
              x: start.x + ((to.x - start.x) * step) / steps,
              y: start.y + ((to.y - start.y) * step) / steps,
            },
          ],
        });
      }
      current = to;
    },
    end: async () => {
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    },
  };
}

async function swipeLeft(page: Page, row: Locator, ratio: number): Promise<void> {
  const box = await row.boundingBox();
  expect(box).not.toBeNull();
  const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
  const from = { x: x + width * 0.85, y: y + height / 2 };
  const gesture = await startTouch(page, from);
  await gesture.move({ x: from.x - width * ratio, y: from.y });
  await gesture.end();
}

async function ignoresMouseDrag(page: Page): Promise<void> {
  const patches = countPatches(page);
  if (!page.url().includes('status=')) {
    await openOrders(page, '?status=REQUESTED');
  }
  const { row } = await firstOrder(page);
  const status = await row.getAttribute('data-status');
  const box = await boxOf(row);
  const start = await row.boundingBox();
  const from = { x: (start?.x ?? 0) + box.width * 0.85, y: (start?.y ?? 0) + box.height / 2 };

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - box.width * 0.6, from.y, { steps: 12 });
  await expect(page.getByTestId('orders-swipe-label')).toHaveCount(0);
  await page.mouse.up();

  expect(await row.getAttribute('data-status')).toBe(status);
  expect(patches()).toBe(0);
}

async function openFilters(page: Page): Promise<void> {
  await page.getByTestId('orders-filter-open').click();
  await expect(page.getByTestId('ui-drawer')).toBeVisible();
}

async function closeFilters(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-drawer')).toBeHidden();
}

test.describe('example data', () => {
  test('opens the order list from the navigation', async ({ page }) => {
    await page.goto('/');
    const links = page.getByTestId('shell-nav-link');
    await expect(links.first()).toBeVisible();
    const labels = await links.allTextContents();
    expect(labels.indexOf('Aufträge')).toBeGreaterThan(labels.indexOf('Start'));
    expect(labels.indexOf('Start')).toBe(0);

    await links.filter({ hasText: 'Aufträge' }).click();

    await expect(page).toHaveURL(/\/auftraege$/);
    await expect(links.filter({ hasText: 'Aufträge' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('orders-screen')).toBeVisible();
    await expect(page.getByTestId('orders-title')).toHaveText('Aufträge');
    await expect(page.getByTestId('orders-total')).toHaveText('500 Aufträge');
  });

  test('shows cards on the phone and a table from the tablet', async ({ page }, testInfo) => {
    await openOrders(page);

    if (isPhone(testInfo)) {
      await expect(page.getByTestId('orders-cards')).toBeVisible();
      await expect(page.getByTestId('orders-table')).toHaveCount(0);
    } else {
      await expect(page.getByTestId('orders-table')).toBeVisible();
      await expect(page.getByTestId('orders-cards')).toHaveCount(0);
      const visibleColumns = page.getByTestId('orders-column').filter({ visible: true });
      const expected = ['Termin', 'Titel', 'Kunde', 'Status', 'Honorar'];
      if (WIDE_COLUMN_PROJECTS.includes(testInfo.project.name)) {
        expected.push('Shooting-Art', 'Ort');
      }
      await expect(visibleColumns).toHaveText(expected);
    }
    const fee = rows(page).first().getByTestId('orders-row-fee');
    await expect(fee).toHaveText(/^\d{1,3}(\.\d{3})*,\d{2}\s€$/);
    const time = rows(page).first().locator('time');
    await expect(time).toHaveText(/^\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}:\d{2}$/);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  });

  test('searches orders and keeps the search after a reload', async ({ page }) => {
    await openOrders(page);
    const text = (await rows(page).first().getByTestId('orders-row-customer').textContent()) ?? '';
    const historyLength = await page.evaluate(() => history.length);

    await page.getByTestId('orders-search').fill(text);

    await expect.poll(() => searchParam(page, 'q')).toBe(text);
    expect(searchParam(page, 'page')).toBe('1');
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
    await expect
      .poll(async () => {
        const contents = await rows(page).allTextContents();
        return (
          contents.length > 0 &&
          contents.every((content) => content.toLowerCase().includes(text.toLowerCase()))
        );
      })
      .toBe(true);
    await waitForRows(page);
    const firstId = await rows(page)
      .first()
      .getByTestId('orders-row-link')
      .getAttribute('data-order-link');

    await page.reload();

    await waitForRows(page);
    await expect(page.getByTestId('orders-search')).toHaveValue(text);
    await expect(rows(page).first().getByTestId('orders-row-link')).toHaveAttribute(
      'data-order-link',
      firstId ?? '',
    );
  });

  test('filters orders by status, customer and shoot date', async ({ page }) => {
    await openOrders(page);
    const historyLength = await page.evaluate(() => history.length);

    await openFilters(page);
    await page.getByTestId('orders-filter-status').selectOption('CONFIRMED');
    await closeFilters(page);

    await expect.poll(() => searchParam(page, 'status')).toBe('CONFIRMED');
    expect(searchParam(page, 'page')).toBe('1');
    expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
    await expect
      .poll(async () => [...new Set(await rowValues(page, 'data-status'))])
      .toEqual(['CONFIRMED']);
    await waitForRows(page);
    await expect(page.getByTestId('orders-chip-status')).toBeVisible();

    const customerId = (await rowValues(page, 'data-customer-id'))[0] ?? '';
    await openFilters(page);
    await expect(page.getByTestId('orders-filter-status')).toHaveValue('CONFIRMED');
    await page.getByTestId('orders-filter-customer').selectOption(customerId);
    await closeFilters(page);

    await expect.poll(() => searchParam(page, 'customerId')).toBe(customerId);
    await expect
      .poll(async () => [...new Set(await rowValues(page, 'data-customer-id'))])
      .toEqual([customerId]);
    await waitForRows(page);
    await expect(page.getByTestId('orders-chip-customer')).toBeVisible();

    const day = berlinDay((await rowValues(page, 'data-shoot-at'))[0] ?? '');
    await openFilters(page);
    await page.getByTestId('orders-filter-from').fill(day);
    await page.getByTestId('orders-filter-to').fill(day);
    await closeFilters(page);

    await expect.poll(() => searchParam(page, 'to')).toBe(day);
    expect(searchParam(page, 'from')).toBe(day);
    await expect
      .poll(async () => [
        ...new Set((await rowValues(page, 'data-shoot-at')).map((value) => berlinDay(value))),
      ])
      .toEqual([day]);
    await waitForRows(page);
    await expect(page.getByTestId('orders-chip-from')).toBeVisible();
    await expect(page.getByTestId('orders-chip-to')).toBeVisible();

    await openFilters(page);
    await page.getByTestId('orders-filter-reset').click();
    await closeFilters(page);

    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    expect(searchParam(page, 'customerId')).toBeNull();
    expect(searchParam(page, 'from')).toBeNull();
    expect(searchParam(page, 'to')).toBeNull();
    await expect(page.getByTestId('orders-total')).toHaveText('500 Aufträge');
  });

  test('removes a filter with its chip', async ({ page }) => {
    await openOrders(page, '?status=DELIVERED');
    await expect(page.getByTestId('orders-chip-status')).toBeVisible();

    await page.getByTestId('orders-chip-status').click();

    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    await expect(page.getByTestId('orders-chip-status')).toHaveCount(0);
    await expect(page.getByTestId('orders-total')).toHaveText('500 Aufträge');
  });

  test('restores the previous filter with the browser back button', async ({ page }) => {
    await openOrders(page, '?status=DELIVERED');

    await openFilters(page);
    await page.getByTestId('orders-filter-status').selectOption('CANCELLED');
    await closeFilters(page);
    await expect.poll(() => searchParam(page, 'status')).toBe('CANCELLED');
    await waitForRows(page);

    await page.goBack();

    await expect.poll(() => searchParam(page, 'status')).toBe('DELIVERED');
    await expect
      .poll(async () => [...new Set(await rowValues(page, 'data-status'))])
      .toEqual(['DELIVERED']);
  });

  test('sorts orders by fee ascending', async ({ page }) => {
    await openOrders(page, '?page=2');

    await page.getByTestId('orders-sort').selectOption('FEE');
    await expect.poll(() => searchParam(page, 'sort')).toBe('FEE');
    expect(searchParam(page, 'page')).toBe('1');
    await page.getByTestId('orders-direction').selectOption('ASC');
    await expect.poll(() => searchParam(page, 'direction')).toBe('ASC');
    await expect
      .poll(async () => {
        const fees = (await rowValues(page, 'data-fee')).map(Number);
        return (
          fees.length > 1 &&
          fees.every((fee, index) => index === 0 || fee >= (fees[index - 1] ?? 0))
        );
      })
      .toBe(true);
    await expect(page.getByTestId('orders-scroll')).toHaveAttribute('aria-busy', 'false');
  });

  test('sorts with the column header in the table', async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), 'The phone shows cards without column headers.');
    await openOrders(page);
    const header = page.getByTestId('orders-sort-TITLE');
    const column = page.getByRole('columnheader').filter({ has: header });
    await expect(
      page.getByRole('columnheader').filter({ has: page.getByTestId('orders-sort-SHOOT_AT') }),
    ).toHaveAttribute('aria-sort', 'descending');

    await header.click();

    await expect.poll(() => searchParam(page, 'sort')).toBe('TITLE');
    expect(searchParam(page, 'direction')).toBe('ASC');
    await expect(column).toHaveAttribute('aria-sort', 'ascending');

    await header.click();

    await expect.poll(() => searchParam(page, 'direction')).toBe('DESC');
    await expect(column).toHaveAttribute('aria-sort', 'descending');
    await expect(page.getByTestId('orders-sort')).toHaveValue('TITLE');
  });

  test('pages through the orders', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname === '/api/orders') {
        requests.push(url.search);
      }
    });
    await openOrders(page);
    await expect(page.getByTestId('orders-page-position')).toHaveText('Seite 1 von 10');
    await expect(page.getByTestId('orders-page-prev')).toBeDisabled();
    const firstIds = await rowValues(page, 'data-shoot-at');

    await page.getByTestId('orders-page-next').click();

    await expect.poll(() => searchParam(page, 'page')).toBe('2');
    await expect(page.getByTestId('orders-page-position')).toHaveText('Seite 2 von 10');
    await expect.poll(() => rowValues(page, 'data-shoot-at')).not.toEqual(firstIds);
    await waitForRows(page);
    const pageTwo = requests.filter((search) => new URLSearchParams(search).get('page') === '2');
    expect(pageTwo).toHaveLength(1);
    expect(new URLSearchParams(pageTwo[0]).get('pageSize')).toBe('50');
  });

  test('changes the page size', async ({ page }) => {
    await openOrders(page, '?page=3');

    await page.getByTestId('orders-page-size').selectOption('25');

    await expect.poll(() => searchParam(page, 'pageSize')).toBe('25');
    expect(searchParam(page, 'page')).toBe('1');
    await expect(page.getByTestId('orders-page-position')).toHaveText('Seite 1 von 20');
  });

  test('replaces a page behind the last page with the last page', async ({ page }) => {
    await openOrders(page, '?page=99');

    await expect.poll(() => searchParam(page, 'page')).toBe('10');
    await expect(page.getByTestId('orders-page-position')).toHaveText('Seite 10 von 10');
    await expect(page.getByTestId('orders-page-next')).toBeDisabled();
  });

  test('renders only the visible rows of a page of one hundred orders', async ({
    page,
  }, testInfo) => {
    await openOrders(page, '?pageSize=100');

    expect(await rows(page).count()).toBeLessThan(60);

    await page.getByTestId('orders-scroll').evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    const last = isPhone(testInfo)
      ? page.locator('[data-testid="orders-card"][data-index="99"]')
      : page.locator('[data-testid="orders-row"][aria-rowindex="101"]');
    await expect(last).toBeVisible();
    await expect(last).toBeInViewport();
    expect(await rows(page).count()).toBeLessThan(60);
  });

  test('opens the order detail and returns to the list with the focus on the order', async ({
    page,
  }, testInfo) => {
    test.skip(isWide(testInfo), 'The wide screen shows list and detail side by side.');
    await openOrders(page, '?sort=FEE&direction=ASC');
    const link = rows(page).nth(2).getByTestId('orders-row-link');
    const orderId = (await link.getAttribute('data-order-link')) ?? '';
    const customer =
      (await rows(page).nth(2).getByTestId('orders-row-customer').textContent()) ?? '';

    await link.click();

    await expect(page).toHaveURL(
      (url) => url.pathname === `/auftraege/${orderId}` && url.search === '?sort=FEE&direction=ASC',
    );
    const detail = page.getByTestId('orders-detail');
    await expect(detail).toBeVisible();
    await expect(page.getByTestId('orders-detail-title')).toBeFocused();
    await expect(page.getByTestId('orders-scroll')).toBeHidden();
    await expect(detail.getByTestId('orders-detail-customerName')).toContainText(customer);
    for (const field of ['status', 'shootType', 'shootAt', 'duration', 'location', 'fee']) {
      await expect(detail.getByTestId(`orders-detail-${field}`)).toBeVisible();
    }

    await page.getByTestId('orders-back').click();

    await expect(page).toHaveURL(/\/auftraege\?sort=FEE&direction=ASC$/);
    const focused = page.locator(`[data-order-link="${orderId}"]`);
    await expect(focused).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(page.getByTestId('orders-detail')).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === `/auftraege/${orderId}`);
  });

  test('shows list and detail side by side on wide screens', async ({ page }, testInfo) => {
    test.skip(!isWide(testInfo), 'Master-detail starts at a width of 1920 px.');
    await openOrders(page);
    await expect(page.getByTestId('orders-detail-placeholder')).toBeVisible();
    const scroll = page.getByTestId('orders-scroll');
    await scroll.evaluate((element) => {
      element.scrollTop = 300;
    });
    const scrollTop = await scroll.evaluate((element) => element.scrollTop);
    const row = page.locator('[data-testid="orders-row"][aria-rowindex="10"]');
    const orderId =
      (await row.getByTestId('orders-row-link').getAttribute('data-order-link')) ?? '';

    await row.getByTestId('orders-row-link').click();

    await expect(page).toHaveURL(
      (url) => url.pathname === `/auftraege/${orderId}` && url.search === '',
    );
    await expect(page.getByTestId('orders-detail')).toBeVisible();
    await expect(scroll).toBeVisible();
    expect(await scroll.evaluate((element) => element.scrollTop)).toBe(scrollTop);
    await expect(
      rows(page).filter({ has: page.locator(`[data-order-link="${orderId}"]`) }),
    ).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('orders-back')).toHaveCount(0);
    await expect(page.getByTestId('orders-detail-placeholder')).toHaveCount(0);
    const listBox = await scroll.boundingBox();
    const detailBox = await page.getByTestId('orders-detail').boundingBox();
    expect(detailBox?.x ?? 0).toBeGreaterThanOrEqual((listBox?.x ?? 0) + (listBox?.width ?? 0));
  });

  test('shows no detail placeholder below the wide width', async ({ page }, testInfo) => {
    test.skip(isWide(testInfo), 'The wide screen shows the placeholder.');
    await openOrders(page);

    await expect(page.getByTestId('orders-detail-placeholder')).toHaveCount(0);
  });

  test('shows not found for an unknown order', async ({ page }) => {
    for (const orderId of [unknownOrderId(), 'abc']) {
      await page.goto(`/auftraege/${orderId}`);

      const notFound = page.getByTestId('orders-detail-not-found');
      await expect(notFound).toBeVisible();
      await expect(notFound.getByTestId('orders-detail-list-link')).toHaveAttribute(
        'href',
        '/auftraege',
      );
    }
  });

  test('shows no results and resets the search', async ({ page }) => {
    await page.goto('/auftraege?q=zzzzzzzz&status=DELIVERED');

    const empty = page.getByTestId('orders-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Keine Treffer');

    await page.getByTestId('orders-empty-reset').click();

    await expect.poll(() => searchParam(page, 'q')).toBeNull();
    expect(searchParam(page, 'status')).toBeNull();
    await waitForRows(page);
    await expect(page.getByTestId('orders-search')).toHaveValue('');
  });

  test('makes every control large enough for the pointer', async ({ page }, testInfo) => {
    const isTouch = TOUCH_PROJECTS.includes(testInfo.project.name);
    const minimum = isTouch ? 44 : 24;
    await openOrders(page, '?status=DELIVERED&from=2000-01-01&to=2100-12-31');
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(isTouch);

    const controls = [
      page.getByTestId('orders-search'),
      page.getByTestId('orders-filter-open'),
      page.getByTestId('orders-sort'),
      page.getByTestId('orders-direction'),
      page.getByTestId('orders-page-prev'),
      page.getByTestId('orders-page-next'),
      page.getByTestId('orders-page-size'),
      page.getByTestId('orders-chip-status'),
      page.getByTestId('orders-chip-from'),
      page.getByTestId('orders-chip-to'),
      ...(await page.getByTestId('orders-row-link').filter({ visible: true }).all()),
    ];
    for (const control of controls) {
      const box = await boxOf(control);
      expect(box.width).toBeGreaterThanOrEqual(minimum);
      expect(box.height).toBeGreaterThanOrEqual(minimum);
    }

    if (!isWide(testInfo)) {
      await rows(page).first().getByTestId('orders-row-link').click();
      const back = await boxOf(page.getByTestId('orders-back'));
      expect(back.width).toBeGreaterThanOrEqual(minimum);
      expect(back.height).toBeGreaterThanOrEqual(minimum);
    }
  });

  test('reaches every control of the list with the keyboard', async ({ page }) => {
    await openOrders(page);
    const expected = [
      'orders-search',
      'orders-sort',
      'orders-direction',
      'orders-filter-open',
      'orders-row-link',
      'orders-status-menu',
      'orders-page-next',
      'orders-page-size',
    ];
    const outlines = new Map<string, string>();
    await page.getByTestId('orders-title').click();

    for (let step = 0; step < 160 && outlines.size < expected.length; step += 1) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        return element === null
          ? null
          : {
              testId: element.getAttribute('data-testid'),
              outlineStyle: getComputedStyle(element).outlineStyle,
            };
      });
      if (
        focused?.testId !== null &&
        focused?.testId !== undefined &&
        expected.includes(focused.testId)
      ) {
        outlines.set(focused.testId, focused.outlineStyle);
      }
    }

    for (const testId of expected) {
      expect(outlines.get(testId), testId).toBeDefined();
      expect(outlines.get(testId), testId).not.toBe('none');
    }
  });

  test('closes the filter drawer with escape', async ({ page }) => {
    await openOrders(page);

    await openFilters(page);
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('ui-drawer')).toBeHidden();
    await expect(page.getByTestId('orders-filter-open')).toBeFocused();
  });

  test('shows the order list in english', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('studio-cockpit.language', 'en');
    });
    await openOrders(page);

    await expect(page.getByTestId('orders-title')).toHaveText('Orders');
    await expect(page.getByTestId('shell-nav-link').filter({ hasText: 'Orders' })).toHaveCount(1);
    await expect(page.getByTestId('orders-total')).toHaveText('500 orders');
    const statuses = await rows(page).getByTestId('orders-row-status').allTextContents();
    expect(statuses.length).toBeGreaterThan(0);
    for (const status of statuses) {
      expect(ENGLISH_STATUS).toContain(status);
    }
  });
  test('focuses the search with the slash key', async ({ page }, testInfo) => {
    await openOrders(page);
    const search = page.getByTestId('orders-search');

    if (isTouch(testInfo)) {
      await search.tap();
      await expect(search).toBeFocused();
      return;
    }
    await page.getByTestId('orders-title').click();
    await page.keyboard.press('/');

    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
  });

  test('does not open the status menu on hover', async ({ page }) => {
    await openOrders(page);

    await rows(page).first().getByTestId('orders-status-menu').hover();
    await page.waitForTimeout(500);

    await expect(page.getByTestId('ui-menu')).toHaveCount(0);
  });

  test('changes the status with the keyboard', async ({ page }) => {
    const { row, orderId } = await orderWithStatus(page, 'REQUESTED');
    const trigger = row.getByTestId('orders-status-menu');

    await row.getByTestId('orders-row-link').focus();
    await page.keyboard.press('Tab');

    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe(
      'none',
    );

    await page.keyboard.press('Enter');
    const items = page.getByTestId('ui-menu-item');
    await expect(items.first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('ui-menu')).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(row.getByTestId('orders-row-status')).toHaveText('Angefragt');

    await page.keyboard.press('Enter');
    await expect(items.first()).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('ui-menu')).toHaveCount(0);
    await expect(row.getByTestId('orders-row-status')).toHaveText('Bestätigt');
    await expectStatusAfterReload(page, orderId, 'Bestätigt');
  });

  test('restores the previous status with undo', async ({ page }, testInfo) => {
    const { row, orderId, title } = await orderWithStatus(page, 'DELIVERED');
    const patches = countPatches(page);

    await chooseStatus(page, row, 'IN_PROGRESS', testInfo);

    await expect(row.getByTestId('orders-row-status')).toHaveText('In Arbeit');
    const toast = page.getByTestId('ui-toast').filter({ hasText: `„${title}“: In Arbeit` });
    await expect(toast).toBeVisible();
    await press(toast.getByTestId('ui-toast-undo'), testInfo);

    await expect(row.getByTestId('orders-row-status')).toHaveText('Geliefert');
    await expect.poll(patches).toBe(2);
    await expect(
      page.getByTestId('ui-toast').filter({ hasText: `„${title}“: Geliefert` }),
    ).toBeVisible();
    await expectStatusAfterReload(page, orderId, 'Geliefert');
  });

  test('removes a changed order from a list filtered by status', async ({ page }, testInfo) => {
    await openOrders(page, '?status=REQUESTED');
    const total = (await page.getByTestId('orders-total').textContent()) ?? '';
    const count = Number(/\d+/.exec(total)?.[0]);
    const { row } = await firstOrder(page);
    const response = page.waitForResponse((answer) => answer.request().method() === 'PATCH');

    await chooseStatus(page, row, 'CONFIRMED', testInfo);
    await response;

    await expect(row).toHaveCount(0);
    await expect(page.getByTestId('orders-total')).toHaveText(`${count - 1} Aufträge`);
  });

  test('sizes the status menu for the pointer of the device', async ({ page }, testInfo) => {
    const minimum = isTouch(testInfo) ? 44 : 24;
    await openOrders(page, '?status=IN_PROGRESS');
    const { row } = await firstOrder(page);
    const triggers = await page.getByTestId('orders-status-menu').filter({ visible: true }).all();
    expect(triggers.length).toBeGreaterThan(0);
    for (const trigger of triggers) {
      const box = await boxOf(trigger);
      expect(box.width).toBeGreaterThanOrEqual(minimum);
      expect(box.height).toBeGreaterThanOrEqual(minimum);
    }

    await press(row.getByTestId('orders-status-menu'), testInfo);

    const items = await page.getByTestId('ui-menu-item').all();
    expect(items).toHaveLength(2);
    for (const item of items) {
      const box = await boxOf(item);
      expect(box.width).toBeGreaterThanOrEqual(minimum);
      expect(box.height).toBeGreaterThanOrEqual(minimum);
    }
    await noHorizontalScroll(page);
  });

  test('changes the status with a swipe and ignores a drag with the mouse', async ({
    page,
  }, testInfo) => {
    if (!isTouch(testInfo)) {
      await ignoresMouseDrag(page);
      return;
    }
    const { row, orderId, title } = await orderWithStatus(page, 'REQUESTED');
    const box = await row.boundingBox();
    expect(box).not.toBeNull();
    const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
    const from = { x: x + width * 0.85, y: y + height / 2 };

    const gesture = await startTouch(page, from);
    await gesture.move({ x: from.x - width * 0.3, y: from.y });

    await expect(row.getByTestId('orders-swipe-label')).toHaveText('Bestätigt');
    const moved = await row.boundingBox();
    expect(moved?.x ?? x).toBeLessThan(x - width * 0.2);
    await noHorizontalScroll(page);

    await gesture.move({ x: from.x - width * 0.6, y: from.y });
    await noHorizontalScroll(page);
    await gesture.end();

    await expect(row.getByTestId('orders-row-status')).toHaveText('Bestätigt');
    await expect(
      page.getByTestId('ui-toast').filter({ hasText: `„${title}“: Bestätigt` }),
    ).toBeVisible();
    await expect(row.getByTestId('orders-swipe-label')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/auftraege');
    await expect(page.getByTestId('orders-detail')).toHaveCount(0);
    await expectStatusAfterReload(page, orderId, 'Bestätigt');
  });

  test('cancels a short swipe', async ({ page }, testInfo) => {
    if (!isTouch(testInfo)) {
      await openOrders(page, '?status=DELIVERED');
      await ignoresMouseDrag(page);
      return;
    }
    const patches = countPatches(page);
    await openOrders(page, '?status=REQUESTED');
    const { row } = await firstOrder(page);
    const before = await row.boundingBox();

    await swipeLeft(page, row, 0.2);

    await expect(row.getByTestId('orders-swipe-label')).toHaveCount(0);
    await expect.poll(async () => (await row.boundingBox())?.x).toBeCloseTo(before?.x ?? 0, 0);
    await expect(row.getByTestId('orders-row-status')).toHaveText('Angefragt');

    await openOrders(page, '?status=DELIVERED');
    const delivered = await firstOrder(page);
    await swipeLeft(page, delivered.row, 0.6);

    await expect(delivered.row.getByTestId('orders-swipe-label')).toHaveCount(0);
    await expect(delivered.row.getByTestId('orders-row-status')).toHaveText('Geliefert');
    expect(patches()).toBe(0);
  });

  test('scrolls the list with a vertical swipe', async ({ page }, testInfo) => {
    const patches = countPatches(page);
    if (!isTouch(testInfo)) {
      await openOrders(page, '?status=REQUESTED');
      await page.getByTestId('orders-scroll').hover();
      await page.mouse.wheel(0, 200);
      await expect
        .poll(() => page.getByTestId('orders-scroll').evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
      expect(patches()).toBe(0);
      return;
    }
    await openOrders(page, '?status=REQUESTED');
    const scroll = page.getByTestId('orders-scroll');
    const { row } = await firstOrder(page);
    const box = await row.boundingBox();
    const from = {
      x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
      y: (box?.y ?? 0) + (box?.height ?? 0),
    };

    const gesture = await startTouch(page, from);
    await gesture.move({ x: from.x - 8, y: from.y - 200 }, 12);
    await gesture.end();

    await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(row.getByTestId('orders-row-status')).toHaveText('Angefragt');
    expect(patches()).toBe(0);
  });

  test('shows the status menu in english', async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('studio-cockpit.language', 'en');
    });
    await openOrders(page, '?status=REQUESTED');
    const { row, title } = await firstOrder(page);
    const trigger = row.getByTestId('orders-status-menu');
    await expect(trigger).toHaveAccessibleName(`Change status: ${title}`);

    await press(trigger, testInfo);

    await expect(page.getByTestId('ui-menu-item')).toHaveText(['Confirmed', 'Cancelled']);
  });
});

test.describe('shared link', () => {
  test('restores the list state from a shared link', async ({ page, browser }) => {
    await page.clock.setFixedTime(FIXED_TIME);
    await openOrders(page, '?status=DELIVERED');
    const first = rows(page).first();
    const customerId = (await first.getAttribute('data-customer-id')) ?? '';
    const location = (await first.getByTestId('orders-row-location').textContent()) ?? '';
    const day = berlinDay((await first.getAttribute('data-shoot-at')) ?? '');
    const search = new URLSearchParams({
      q: location.slice(0, 4),
      status: 'DELIVERED',
      customerId,
      from: day,
      to: day,
      sort: 'FEE',
      direction: 'ASC',
      page: '1',
      pageSize: '25',
    });
    await openOrders(page, `?${search.toString()}`);
    const link = page.url();
    const firstId = await rows(page)
      .first()
      .getByTestId('orders-row-link')
      .getAttribute('data-order-link');

    const context = await browser.newContext();
    try {
      const other = await context.newPage();
      await other.clock.setFixedTime(FIXED_TIME);
      await other.goto(link);
      await waitForRows(other);

      await expect(rows(other).first().getByTestId('orders-row-link')).toHaveAttribute(
        'data-order-link',
        firstId ?? '',
      );
      await expect(other.getByTestId('orders-search')).toHaveValue(search.get('q') ?? '');
      await expect(other.getByTestId('orders-sort')).toHaveValue('FEE');
      await expect(other.getByTestId('orders-direction')).toHaveValue('ASC');
      await expect(other.getByTestId('orders-page-size')).toHaveValue('25');
      await openFilters(other);
      await expect(other.getByTestId('orders-filter-status')).toHaveValue('DELIVERED');
      await expect(other.getByTestId('orders-filter-customer')).toHaveValue(customerId);
      await expect(other.getByTestId('orders-filter-from')).toHaveValue(day);
      await expect(other.getByTestId('orders-filter-to')).toHaveValue(day);
    } finally {
      await context.close();
    }
  });
});

test.describe('slow network', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.goto('/auftraege');

    const loading = page.getByTestId('orders-loading');
    await expect(loading).toBeVisible();
    await expect(loading).toHaveAttribute('role', 'status');
    await expect(rows(page)).toHaveCount(0);
    await expect(rows(page).first()).toBeVisible();
    await expect(loading).toHaveCount(0);
  });
  test('changes the status with the menu before the server answers', async ({ page }, testInfo) => {
    await openOrders(page, '?status=REQUESTED');
    const { row, orderId, title } = await firstOrder(page);
    const trigger = row.getByTestId('orders-status-menu');
    await expect(trigger).toHaveAccessibleName(`Status ändern: ${title}`);

    await press(trigger, testInfo);

    const items = page.getByTestId('ui-menu-item');
    await expect(items).toHaveText(['Bestätigt', 'Storniert']);
    expect(
      await items.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('data-value')),
      ),
    ).toEqual(['CONFIRMED', 'CANCELLED']);
    const response = page.waitForResponse((answer) => answer.request().method() === 'PATCH');
    await press(items.first(), testInfo);

    await expect(row.getByTestId('orders-row-status')).toHaveText('Bestätigt', { timeout: 500 });
    const toast = page.getByTestId('ui-toast').filter({ hasText: `„${title}“: Bestätigt` });
    await expect(toast).toBeVisible();
    await expect(toast.getByTestId('ui-toast-undo')).toBeVisible();
    await response;

    await expectStatusAfterReload(page, orderId, 'Bestätigt');
  });
});

test.describe('empty data', () => {
  test.use({ demoState: 'empty' });

  test('shows the empty state without orders', async ({ page }) => {
    await page.goto('/auftraege');

    const empty = page.getByTestId('orders-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('Noch keine Aufträge');
    await expect(page.getByTestId('orders-empty-reset')).toHaveCount(0);
  });
});

test.describe('failing network', () => {
  test.use({ network: { errorRatePercent: 100 } });

  test('shows the error state when every request fails', async ({ page }) => {
    await page.goto('/auftraege');

    await expect(page.getByTestId('orders-error')).toBeVisible({ timeout: ERROR_TIMEOUT });
    await expect(page.getByTestId('orders-retry')).toBeVisible();
  });

  test('shows the error state of the order detail', async ({ page }) => {
    await page.goto(`/auftraege/${unknownOrderId()}`);

    await expect(page.getByTestId('orders-detail-error')).toBeVisible({ timeout: ERROR_TIMEOUT });
    await expect(page.getByTestId('orders-detail-retry')).toBeVisible();
  });
});

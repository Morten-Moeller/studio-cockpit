import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const INITIAL_ORDER = ['upcoming-orders', 'this-week', 'notes', 'network-simulator'];
const SWAPPED_ORDER = ['this-week', 'upcoming-orders', 'notes', 'network-simulator'];
const TITLES = ['Nächste Aufträge', 'Diese Woche', 'Notizen', 'Netzwerk-Simulator'];

const PER_ROW: Record<string, number> = {
  phone: 1,
  'tablet-portrait': 2,
  'tablet-landscape': 2,
  desktop: 3,
  wide: 4,
};

const BREAKPOINTS: Record<string, string> = {
  phone: 'PHONE',
  'tablet-portrait': 'TABLET',
  'tablet-landscape': 'TABLET',
  desktop: 'DESKTOP',
  wide: 'WIDE',
};

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];

interface Point {
  x: number;
  y: number;
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function cards(page: Page): Locator {
  return page.getByTestId('dashboard-grid').locator(':scope > [data-testid^="dashboard-widget-"]');
}

async function readOrder(page: Page): Promise<string[]> {
  return cards(page).evaluateAll((elements) =>
    elements.map(
      (element) => element.getAttribute('data-testid')?.replace('dashboard-widget-', '') ?? '',
    ),
  );
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
}

function waitForSave(page: Page, testInfo: TestInfo) {
  const path = `/api/dashboard-layouts/${BREAKPOINTS[testInfo.project.name] ?? ''}`;
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' && new URL(response.url()).pathname === path,
  );
}

async function center(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
}

async function dragWithMouse(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

async function dragWithTouch(page: Page, from: Point, to: Point): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y }],
  });
  const steps = 12;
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
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

async function swapFirstTwo(page: Page, testInfo: TestInfo): Promise<void> {
  const handle = page.getByTestId('dashboard-move-upcoming-orders');
  const start = await center(handle);
  const first = await center(page.getByTestId('dashboard-widget-upcoming-orders'));
  const second = await center(page.getByTestId('dashboard-widget-this-week'));
  const end = { x: start.x + second.x - first.x, y: start.y + second.y - first.y };
  const saved = waitForSave(page, testInfo);
  if (isTouch(testInfo)) {
    await dragWithTouch(page, start, end);
  } else {
    await dragWithMouse(page, start, end);
  }
  await saved;
}

function liveRegion(page: Page): Locator {
  return page.getByRole('status').and(page.locator('[aria-live="assertive"]'));
}

async function pickUpFirstWithKeyboard(page: Page): Promise<void> {
  await page.getByTestId('dashboard-add').focus();
  await page.keyboard.press('Tab');
  const handle = page.getByTestId('dashboard-move-upcoming-orders');
  await expect(handle).toBeFocused();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
}

function nextKey(testInfo: TestInfo): string {
  return testInfo.project.name === 'phone' ? 'ArrowDown' : 'ArrowRight';
}

test('opens the dashboard from the navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('start-screen')).toBeVisible();

  await page
    .getByTestId('shell-nav-link')
    .and(page.getByRole('link', { name: 'Dashboard' }))
    .click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId('dashboard-screen')).toBeVisible();
});

test('shows the initial layout of the device class', async ({ page }, testInfo) => {
  await openDashboard(page);

  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  for (const [index, id] of INITIAL_ORDER.entries()) {
    const card = page.getByTestId(`dashboard-widget-${id}`);
    await expect(card.getByRole('heading', { level: 2 })).toHaveText(TITLES[index] ?? '');
    await expect(card.getByTestId('dashboard-widget-loading')).toHaveCount(0);
    await expect(card.getByTestId('dashboard-widget-error')).toHaveCount(0);
  }
  const tops = await cards(page).evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().top)),
  );
  expect(tops.filter((top) => top === tops[0])).toHaveLength(PER_ROW[testInfo.project.name] ?? 0);
});

test.describe('slow network', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByTestId('dashboard-loading')).toBeVisible();
    await expect(page.getByTestId('dashboard-grid')).toHaveCount(0);
    await expect(page.getByTestId('dashboard-grid')).toBeVisible();
    await expect(page.getByTestId('dashboard-loading')).toHaveCount(0);
  });
});

test.describe('offline network', () => {
  test.use({ network: { offline: true } });

  test('shows the error state when the network is offline', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByTestId('dashboard-error')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('dashboard-retry')).toBeVisible();
    await expect(page.getByTestId('dashboard-grid')).toHaveCount(0);
  });
});

test('shows the empty state after removing every widget', async ({ page }, testInfo) => {
  await openDashboard(page);

  for (const id of INITIAL_ORDER) {
    const saved = waitForSave(page, testInfo);
    await page.getByTestId(`dashboard-remove-${id}`).click();
    await saved;
  }

  await expect(page.getByTestId('dashboard-empty')).toBeVisible();
  await expect(page.getByTestId('dashboard-empty').getByTestId('dashboard-add')).toHaveText(
    'Widget hinzufügen',
  );
  await page.reload();
  await expect(page.getByTestId('dashboard-empty')).toBeVisible();
  await expect(page.getByTestId('dashboard-grid')).toHaveCount(0);
});

test('moves a widget with the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const handle = page.getByTestId('dashboard-move-upcoming-orders');
  await expect(handle).toHaveCSS('touch-action', 'none');
  await expect(page.getByTestId('dashboard-widget-upcoming-orders')).not.toHaveCSS(
    'touch-action',
    'none',
  );

  await swapFirstTwo(page, testInfo);

  await expect.poll(() => readOrder(page)).toEqual(SWAPPED_ORDER);
  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(SWAPPED_ORDER);
});

test('moves a widget with the keyboard and announces each step', async ({ page }, testInfo) => {
  await openDashboard(page);
  const handle = page.getByTestId('dashboard-move-upcoming-orders');
  await expect(handle).toHaveAccessibleName('Nächste Aufträge verschieben');
  const describedBy = (await handle.getAttribute('aria-describedby')) ?? '';
  expect(describedBy).not.toBe('');
  await expect(page.locator(`[id="${describedBy}"]`)).toContainText('Pfeiltasten');

  await pickUpFirstWithKeyboard(page);
  await expect(liveRegion(page)).toHaveText('Nächste Aufträge aufgenommen, Position 1 von 4.');
  await page.keyboard.press(nextKey(testInfo));
  await expect(liveRegion(page)).toHaveText('Nächste Aufträge verschoben, Position 2 von 4.');
  const saved = waitForSave(page, testInfo);
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toHaveText('Nächste Aufträge auf Position 2 von 4 abgelegt.');
  await saved;

  await expect.poll(() => readOrder(page)).toEqual(SWAPPED_ORDER);
  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(SWAPPED_ORDER);
});

test('keeps the order when the move is cancelled', async ({ page }, testInfo) => {
  await openDashboard(page);

  await pickUpFirstWithKeyboard(page);
  await page.keyboard.press(nextKey(testInfo));
  await expect(liveRegion(page)).toHaveText('Nächste Aufträge verschoben, Position 2 von 4.');
  await page.keyboard.press('Escape');

  await expect(liveRegion(page)).toContainText('abgebrochen');
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
});

test('removes a widget and restores it with undo', async ({ page }, testInfo) => {
  await openDashboard(page);

  const removed = waitForSave(page, testInfo);
  await page.getByTestId('dashboard-remove-this-week').click();
  await removed;
  await expect(page.getByTestId('dashboard-widget-this-week')).toHaveCount(0);
  expect(await readOrder(page)).toEqual(['upcoming-orders', 'notes', 'network-simulator']);
  const restored = waitForSave(page, testInfo);
  await page
    .getByTestId('ui-toast')
    .filter({ hasText: 'Diese Woche wurde entfernt.' })
    .getByTestId('ui-toast-undo')
    .click();
  await restored;

  await expect.poll(() => readOrder(page)).toEqual(INITIAL_ORDER);
  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
});

test('adds a missing widget at the end', async ({ page }, testInfo) => {
  await openDashboard(page);
  const removed = waitForSave(page, testInfo);
  await page.getByTestId('dashboard-remove-upcoming-orders').click();
  await removed;
  const lastBefore = await cards(page).last().boundingBox();

  await page.getByTestId('dashboard-add').click();
  await expect(page.getByTestId('ui-dialog')).toBeVisible();
  await expect(page.locator('[data-testid^="dashboard-add-option-"]')).toHaveCount(1);
  const added = waitForSave(page, testInfo);
  await page.getByTestId('dashboard-add-option-upcoming-orders').click();
  await added;

  await expect
    .poll(() => readOrder(page))
    .toEqual(['this-week', 'notes', 'network-simulator', 'upcoming-orders']);
  const addedBox = await page.getByTestId('dashboard-widget-upcoming-orders').boundingBox();
  expect(addedBox?.width).toBeCloseTo(lastBefore?.width ?? 0, 0);
  expect(addedBox?.height).toBeCloseTo(lastBefore?.height ?? 0, 0);
  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual([
    'this-week',
    'notes',
    'network-simulator',
    'upcoming-orders',
  ]);
});

test('shows no option when every widget is present', async ({ page }) => {
  await openDashboard(page);

  await page.getByTestId('dashboard-add').click();

  await expect(page.getByTestId('dashboard-add-none')).toBeVisible();
  await expect(page.locator('[data-testid^="dashboard-add-option-"]')).toHaveCount(0);
});

test('keeps a separate layout per device class', async ({ page }, testInfo) => {
  await openDashboard(page);
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  await swapFirstTwo(page, testInfo);
  await expect.poll(() => readOrder(page)).toEqual(SWAPPED_ORDER);

  const otherWidth = ['desktop', 'wide'].includes(testInfo.project.name) ? 390 : 1440;
  await page.setViewportSize({ width: otherWidth, height: viewport.height });
  await expect.poll(() => readOrder(page)).toEqual(INITIAL_ORDER);

  await page.setViewportSize(viewport);
  await expect.poll(() => readOrder(page)).toEqual(SWAPPED_ORDER);
});

test('makes every widget card a size container', async ({ page }) => {
  await openDashboard(page);

  await expect(cards(page)).toHaveCount(4);
  for (const id of INITIAL_ORDER) {
    await expect(page.getByTestId(`dashboard-widget-${id}`)).toHaveCSS(
      'container-type',
      'inline-size',
    );
  }
});

test('sizes the controls for the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const minimum = isTouch(testInfo) ? 44 : 24;

  for (const testId of [
    'dashboard-move-upcoming-orders',
    'dashboard-remove-upcoming-orders',
    'dashboard-add',
  ]) {
    const box = await page.getByTestId(testId).boundingBox();
    expect(box?.width, testId).toBeGreaterThanOrEqual(minimum);
    expect(box?.height, testId).toBeGreaterThanOrEqual(minimum);
  }
});

test('uses the transition while moving with the keyboard', async ({ page }) => {
  await openDashboard(page);

  await pickUpFirstWithKeyboard(page);

  await expect(page.getByTestId('dashboard-widget-this-week')).toHaveCSS(
    'transition-duration',
    '0.15s',
  );
  await page.keyboard.press('Escape');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('turns off the transition for reduced motion', async ({ page }) => {
    await openDashboard(page);

    await pickUpFirstWithKeyboard(page);

    await expect(page.getByTestId('dashboard-widget-this-week')).toHaveCSS(
      'transition-duration',
      '0s',
    );
    await page.keyboard.press('Escape');
  });
});

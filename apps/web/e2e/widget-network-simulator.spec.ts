import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const INITIAL_ORDER = ['upcoming-orders', 'this-week', 'notes', 'network-simulator'];

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];

const BREAKPOINTS: Record<string, string> = {
  phone: 'PHONE',
  'tablet-portrait': 'TABLET',
  'tablet-landscape': 'TABLET',
  desktop: 'DESKTOP',
  wide: 'WIDE',
};

type StatusResult = number | 'TypeError' | 'other';

interface TimedStatus {
  status: StatusResult;
  elapsed: number;
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function card(page: Page): Locator {
  return page.getByTestId('dashboard-widget-network-simulator');
}

function cards(page: Page): Locator {
  return page.getByTestId('dashboard-grid').locator(':scope > [data-testid^="dashboard-widget-"]');
}

function latency(page: Page): Locator {
  return page.getByTestId('widget-network-simulator-latency');
}

function errorRate(page: Page): Locator {
  return page.getByTestId('widget-network-simulator-error-rate');
}

function offline(page: Page): Locator {
  return page.getByTestId('widget-network-simulator-offline');
}

function resetTrigger(page: Page): Locator {
  return page.getByTestId('widget-network-simulator-reset');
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
  await expect(card(page).getByTestId('widget-network-simulator-panel')).toBeVisible();
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

function requestStatus(page: Page): Promise<StatusResult> {
  return page.evaluate(async () => {
    try {
      const response = await fetch('/api/status');
      return response.status;
    } catch (error) {
      return error instanceof TypeError ? 'TypeError' : 'other';
    }
  });
}

function requestTimedStatus(page: Page): Promise<TimedStatus> {
  return page.evaluate(async () => {
    const start = performance.now();
    try {
      const response = await fetch('/api/status');
      return { status: response.status, elapsed: performance.now() - start };
    } catch (error) {
      return {
        status: error instanceof TypeError ? 'TypeError' : 'other',
        elapsed: performance.now() - start,
      };
    }
  });
}

async function expectSettings(
  page: Page,
  expected: { latency: string; errorRate: string; offline: boolean },
): Promise<void> {
  await expect(latency(page)).toHaveValue(expected.latency);
  await expect(errorRate(page)).toHaveValue(expected.errorRate);
  await expect(offline(page)).toHaveAttribute('aria-checked', String(expected.offline));
}

async function openNavigationEntry(page: Page, name: string): Promise<void> {
  await page.getByTestId('shell-nav-link').and(page.getByRole('link', { name })).click();
}

async function hasNoHorizontalOverflow(locator: Locator): Promise<boolean> {
  return locator.evaluate((element) => element.scrollWidth <= element.clientWidth);
}

test('shows the simulator card with the default settings', async ({ page }) => {
  await openDashboard(page);

  await expect(card(page).getByTestId('dashboard-widget-placeholder')).toHaveCount(0);
  await expectSettings(page, { latency: '0', errorRate: '0', offline: false });
  await expect(latency(page).locator('option:checked')).toHaveText('0 ms');
  await expect(errorRate(page).locator('option:checked')).toHaveText('0 %');
  await expect(resetTrigger(page)).toHaveText('Demo zurücksetzen');
});

test.describe('settings from the start of the demo', () => {
  test.use({ network: { latencyMs: 1500, errorRatePercent: 30 } });

  test('shows settings from the start of the demo', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('widget-network-simulator-panel')).toBeVisible({
      timeout: 20_000,
    });

    await expect(latency(page)).toHaveValue('1500');
    await expect(errorRate(page)).toHaveValue('30');
    await expect(latency(page).locator('option:checked')).toHaveText('1.500 ms');
    await expect(errorRate(page).locator('option:checked')).toHaveText('30 %');
    expect(
      await latency(page)
        .locator('option')
        .evaluateAll((options) => options.map((option) => option.getAttribute('value'))),
    ).toEqual(['0', '250', '500', '1000', '1500', '2000', '5000']);
    expect(
      await errorRate(page)
        .locator('option')
        .evaluateAll((options) => options.map((option) => option.getAttribute('value'))),
    ).toEqual(['0', '5', '10', '25', '30', '50', '100']);
  });
});

test('applies the error rate to the next request', async ({ page }) => {
  await openDashboard(page);

  await errorRate(page).selectOption('100');

  await expect.poll(() => requestStatus(page)).toBe(503);
});

test('applies the latency to the next request', async ({ page }) => {
  await openDashboard(page);

  await latency(page).selectOption('1000');

  await expect
    .poll(async () => (await requestTimedStatus(page)).elapsed, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(1000);
  const timed = await requestTimedStatus(page);
  expect(timed.status).toBe(200);
  expect(timed.elapsed).toBeGreaterThanOrEqual(1000);
});

test('switches offline on and off again with the pointer of the device', async ({
  page,
}, testInfo) => {
  await openDashboard(page);

  await press(offline(page), testInfo);
  await expect(offline(page)).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => requestStatus(page)).toBe('TypeError');

  await press(offline(page), testInfo);
  await expect(offline(page)).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => requestStatus(page)).toBe(200);
});

test('switches offline with the keyboard', async ({ page }) => {
  await openDashboard(page);
  await errorRate(page).focus();

  await page.keyboard.press('Tab');
  await expect(offline(page)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(offline(page)).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => requestStatus(page)).toBe('TypeError');

  await page.keyboard.press('Space');
  await expect(offline(page)).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => requestStatus(page)).toBe(200);
});

test('keeps the settings after a change of view and after a reload', async ({ page }) => {
  await openDashboard(page);

  await errorRate(page).selectOption('5');
  await latency(page).selectOption('250');
  await expect
    .poll(async () => (await requestTimedStatus(page)).elapsed)
    .toBeGreaterThanOrEqual(250);

  await openNavigationEntry(page, 'Aufträge');
  await expect(page).toHaveURL(/\/auftraege$/);
  await openNavigationEntry(page, 'Dashboard');
  await expect(card(page).getByTestId('widget-network-simulator-panel')).toBeVisible();
  await expectSettings(page, { latency: '250', errorRate: '5', offline: false });

  await page.reload();
  await expect(card(page).getByTestId('widget-network-simulator-panel')).toBeVisible({
    timeout: 15_000,
  });
  await expectSettings(page, { latency: '250', errorRate: '5', offline: false });
});

test('keeps the dashboard when offline after a change of view', async ({ page }, testInfo) => {
  await openDashboard(page);

  await press(offline(page), testInfo);
  await expect.poll(() => requestStatus(page)).toBe('TypeError');
  await openNavigationEntry(page, 'Aufträge');
  await expect(page).toHaveURL(/\/auftraege$/);
  await openNavigationEntry(page, 'Dashboard');

  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await page.waitForTimeout(8_000);
  await expect(page.getByTestId('dashboard-error')).toHaveCount(0);
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  await expect(offline(page)).toHaveAttribute('aria-checked', 'true');

  await press(offline(page), testInfo);
  await expect.poll(() => requestStatus(page)).toBe(200);
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  await expect(page.getByTestId('dashboard-error')).toHaveCount(0);
});

test.describe('offline from the start of the demo', () => {
  test.use({ network: { offline: true } });

  test('switches offline off from the error state of the dashboard', async ({ page }, testInfo) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard-error')).toBeVisible({ timeout: 15_000 });
    const fallback = page.getByTestId('dashboard-fallback');
    await expect(fallback).toBeVisible();
    await expect(fallback).toHaveCSS('container-type', 'inline-size');
    await expect(fallback.getByRole('heading', { level: 2 })).toHaveText('Netzwerk-Simulator');
    await expect(offline(page)).toHaveAttribute('aria-checked', 'true');
    expect(await hasNoHorizontalOverflow(fallback)).toBe(true);
    expect(
      await hasNoHorizontalOverflow(
        fallback.getByTestId('widget-network-simulator-panel').locator('xpath=..'),
      ),
    ).toBe(true);

    await press(offline(page), testInfo);

    await expect(page.getByTestId('dashboard-grid')).toBeVisible();
    expect(await readOrder(page)).toEqual(INITIAL_ORDER);
    await expect(page.getByTestId('dashboard-error')).toHaveCount(0);
    await expect(page.getByTestId('dashboard-fallback')).toHaveCount(0);
    await expect(offline(page)).toHaveAttribute('aria-checked', 'false');

    await page.reload();
    await expect(page.getByTestId('dashboard-grid')).toBeVisible();
    expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  });
});

async function prepareReset(page: Page, testInfo: TestInfo): Promise<void> {
  await openDashboard(page);
  const path = `/api/dashboard-layouts/${BREAKPOINTS[testInfo.project.name] ?? ''}`;
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PUT' && new URL(response.url()).pathname === path,
  );
  await page.getByTestId('dashboard-remove-this-week').click();
  await saved;
  await latency(page).selectOption('500');
  await press(offline(page), testInfo);
  await expect.poll(() => requestStatus(page)).toBe('TypeError');
}

test('keeps everything when the reset is cancelled', async ({ page }, testInfo) => {
  await prepareReset(page, testInfo);
  const dialog = page.getByTestId('ui-dialog');

  await resetTrigger(page).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toHaveText('Demo zurücksetzen?');
  await expect(dialog).toContainText('Anfangszustand');
  await expect(dialog.getByTestId('widget-network-simulator-reset-confirm')).toHaveText(
    'Zurücksetzen',
  );
  await expect(dialog.getByTestId('widget-network-simulator-reset-cancel')).toHaveText('Abbrechen');
  await dialog.getByTestId('widget-network-simulator-reset-cancel').click();
  await expect(dialog).toHaveCount(0);
  await expect(resetTrigger(page)).toBeFocused();

  await resetTrigger(page).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(resetTrigger(page)).toBeFocused();

  await expectSettings(page, { latency: '500', errorRate: '0', offline: true });
  expect(await readOrder(page)).toEqual(['upcoming-orders', 'notes', 'network-simulator']);
  expect(await requestStatus(page)).toBe('TypeError');
});

test('resets the demo after the confirmation', async ({ page }, testInfo) => {
  await prepareReset(page, testInfo);
  const dialog = page.getByTestId('ui-dialog');

  await resetTrigger(page).click();
  await dialog.getByTestId('widget-network-simulator-reset-confirm').click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByTestId('ui-toast').filter({ hasText: 'Die Demo wurde zurückgesetzt.' }),
  ).toBeVisible();
  await expect.poll(() => readOrder(page)).toEqual(INITIAL_ORDER);
  await expectSettings(page, { latency: '0', errorRate: '0', offline: false });
  expect(await requestStatus(page)).toBe(200);

  await page.reload();
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  expect(await readOrder(page)).toEqual(INITIAL_ORDER);
  await expectSettings(page, { latency: '0', errorRate: '0', offline: false });
});

test('reaches every control with the tab key', async ({ page }) => {
  await openDashboard(page);

  await expect(latency(page)).toHaveAccessibleName('Latenz');
  await expect(errorRate(page)).toHaveAccessibleName('Fehlerquote');
  await expect(page.getByRole('switch', { name: 'Offline' })).toHaveCount(1);
  await expect(resetTrigger(page)).toHaveAccessibleName('Demo zurücksetzen');

  await latency(page).focus();
  await page.keyboard.press('Tab');
  await expect(errorRate(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(offline(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(resetTrigger(page)).toBeFocused();
});

test('sizes the controls for the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const minimum = isTouch(testInfo) ? 44 : 24;

  for (const control of [latency(page), errorRate(page)]) {
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(minimum);
  }
  for (const control of [offline(page), resetTrigger(page)]) {
    const box = await control.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(minimum);
    expect(box?.height).toBeGreaterThanOrEqual(minimum);
  }
});

test('fits the content into the card', async ({ page }) => {
  await openDashboard(page);
  const panel = card(page).getByTestId('widget-network-simulator-panel');

  expect(await hasNoHorizontalOverflow(card(page))).toBe(true);
  expect(await hasNoHorizontalOverflow(panel.locator('xpath=..'))).toBe(true);
  expect(await hasNoHorizontalOverflow(panel)).toBe(true);
});

test.describe('english', () => {
  test('shows english texts', async ({ page }) => {
    await page.context().addInitScript(() => {
      window.localStorage.setItem('studio-cockpit.language', 'en');
    });
    await openDashboard(page);

    await expect(latency(page)).toHaveAccessibleName('Latency');
    await expect(errorRate(page)).toHaveAccessibleName('Error rate');
    await expect(page.getByRole('switch', { name: 'Offline' })).toHaveCount(1);
    await expect(resetTrigger(page)).toHaveText('Reset demo');
  });
});

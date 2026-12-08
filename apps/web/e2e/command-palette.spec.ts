import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const PALETTE_HINT = /^\u2066?(⌘K|Strg\+K)\u2069?$/;
const ISOLATE = /[\u2066\u2069]/g;

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

async function openShell(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.getByTestId('shell-navigation')).toBeVisible();
}

async function openPalette(page: Page, testInfo: TestInfo): Promise<Locator> {
  await press(page.getByTestId('shell-command-open'), testInfo);
  const palette = page.getByTestId('ui-command');
  await expect(palette).toBeVisible();
  return palette;
}

function goItems(page: Page): Locator {
  return page.locator('[data-testid="ui-command-item"][data-value^="go:"]').filter({
    visible: true,
  });
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
}

async function shortcutRows(page: Page): Promise<string[]> {
  const texts = await page
    .getByTestId('ui-shortcut-help')
    .getByTestId('ui-shortcut-item')
    .allTextContents();
  return texts.map((text) => text.replace(ISOLATE, ''));
}

test('opens the command palette with the button and closes it with escape', async ({
  page,
}, testInfo) => {
  await openShell(page);
  const open = page.getByTestId('shell-command-open');
  await expect(open).toBeVisible();
  await expect(open).toHaveAccessibleName('Suchen');

  await openPalette(page, testInfo);

  const input = page.getByTestId('ui-command-input');
  await expect(input).toBeFocused();
  await expect(input).toHaveAccessibleName('Befehl oder Seite suchen');

  await page.keyboard.press('Escape');

  await expect(page.getByTestId('ui-command')).toBeHidden();
  await expect(open).toBeFocused();

  await openPalette(page, testInfo);
  await press(page.getByTestId('ui-dialog-close'), testInfo);

  await expect(page.getByTestId('ui-command')).toBeHidden();
  await expect(open).toBeFocused();
});

test('opens the command palette with the keyboard shortcut', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'Touch devices open the palette with the button.');
  await openShell(page, '/auftraege');
  await expect(page.getByTestId('shell-command-open').locator('kbd')).toHaveText(PALETTE_HINT);

  await page.getByTestId('orders-search').click();
  await page.keyboard.press('ControlOrMeta+k');

  await expect(page.getByTestId('ui-command')).toBeVisible();
  await expect(page.getByTestId('ui-command-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-command')).toBeHidden();

  await openShell(page, '/');
  await page.keyboard.press('ControlOrMeta+k');

  await expect(page.getByTestId('ui-command')).toBeVisible();
});

test('lists every navigation entry and goes to the orders', async ({ page }, testInfo) => {
  await openShell(page);
  const labels = await page.getByTestId('shell-nav-link').allTextContents();
  expect(labels.slice(0, 3)).toEqual(['Start', 'Dashboard', 'Aufträge']);

  await openPalette(page, testInfo);

  await expect(goItems(page)).toHaveText(labels.map((label) => `Gehe zu ${label}`));

  if (!isTouch(testInfo)) {
    const first = goItems(page).first();
    await expect(first).toHaveAttribute('data-highlighted');
    await page.keyboard.press('ArrowDown');
    await expect(goItems(page).nth(1)).toHaveAttribute('data-highlighted');
    await expect(first).not.toHaveAttribute('data-highlighted');
    await page.keyboard.press('ArrowUp');
    await expect(first).toHaveAttribute('data-highlighted');
  }

  await page.getByTestId('ui-command-input').fill('Auftr');

  await expect(goItems(page)).toHaveText(['Gehe zu Aufträge']);
  if (isTouch(testInfo)) {
    await goItems(page).first().tap();
  } else {
    await page.keyboard.press('Enter');
  }

  await expect(page).toHaveURL(/\/auftraege$/);
  await expect(page.getByTestId('ui-command')).toBeHidden();
  await expect(page.getByTestId('shell-nav-link').filter({ hasText: 'Aufträge' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByTestId('orders-screen')).toBeVisible();
});

test('searches the orders from the command palette', async ({ page }, testInfo) => {
  await openShell(page);
  await openPalette(page, testInfo);
  const search = page.locator('[data-testid="ui-command-item"][data-value="search:/auftraege"]');
  await expect(search).toHaveCount(0);

  await page.getByTestId('ui-command-input').fill('Hochzeit');

  await expect(search).toHaveText('Aufträge durchsuchen: „Hochzeit“');
  await press(search, testInfo);

  await expect(page).toHaveURL(
    (url) => url.pathname === '/auftraege' && url.searchParams.get('q') === 'Hochzeit',
  );
  await expect(page.getByTestId('orders-search')).toHaveValue('Hochzeit');
  const rows = page.locator('[data-testid="orders-row"], [data-testid="orders-card"]');
  await expect(rows.first()).toBeVisible();
  await expect(page.getByTestId('orders-scroll')).toHaveAttribute('aria-busy', 'false');
  const texts = await rows.evaluateAll((elements) =>
    elements.map((element) =>
      ['orders-row-link', 'orders-row-customer', 'orders-row-location']
        .map((testId) => element.querySelector(`[data-testid="${testId}"]`)?.textContent ?? '')
        .join(' '),
    ),
  );
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) {
    expect(text.toLowerCase()).toContain('hochzeit');
  }
});

test('shows the shortcut help with the question mark key', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'Touch devices open the help from the palette.');
  await openShell(page);

  await page.keyboard.press('?');

  await expect(page.getByTestId('ui-shortcut-help')).toBeVisible();
  const rows = await shortcutRows(page);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatch(/^(⌘K|Strg\+K)Befehlspalette öffnen$/);
  expect(rows[1]).toBe('?Tastenkürzel anzeigen');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-shortcut-help')).toBeHidden();

  await openShell(page, '/auftraege');
  await expect(page.getByTestId('orders-screen')).toBeVisible();
  await page.keyboard.press('?');

  await expect(page.getByTestId('ui-shortcut-help')).toBeVisible();
  expect(await shortcutRows(page)).toContain('/Aufträge durchsuchen');
  expect(await shortcutRows(page)).toHaveLength(3);
});

test('opens the shortcut help from the command palette', async ({ page }, testInfo) => {
  await openShell(page);
  await openPalette(page, testInfo);

  await press(page.locator('[data-testid="ui-command-item"][data-value="shortcuts"]'), testInfo);

  await expect(page.getByTestId('ui-command')).toBeHidden();
  await expect(page.getByTestId('ui-shortcut-help')).toBeVisible();
  const rows = await shortcutRows(page);
  expect(rows).toContain('?Tastenkürzel anzeigen');
  expect(rows.some((row) => row.endsWith('Befehlspalette öffnen'))).toBe(true);
});

test('types a question mark into a text field', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'The question mark key is a shortcut of the keyboard.');
  await openShell(page, '/auftraege');
  const search = page.getByTestId('orders-search');

  await search.click();
  await page.keyboard.type('?');

  await expect(search).toHaveValue('?');
  await expect(page.getByTestId('ui-shortcut-help')).toHaveCount(0);
});

test('sizes the palette controls for the pointer of the device', async ({ page }, testInfo) => {
  const minimum = isTouch(testInfo) ? 44 : 24;
  await openShell(page);
  const open = await page.getByTestId('shell-command-open').boundingBox();
  expect(open?.width ?? 0).toBeGreaterThanOrEqual(minimum);
  expect(open?.height ?? 0).toBeGreaterThanOrEqual(minimum);

  await openPalette(page, testInfo);

  const items = await page.getByTestId('ui-command-item').filter({ visible: true }).all();
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    const box = await item.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(minimum);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(minimum);
  }
  await noHorizontalScroll(page);
});

test('shows the command palette in english', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('studio-cockpit.language', 'en');
  });
  await openShell(page);

  await expect(page.getByTestId('shell-command-open')).toHaveAccessibleName('Search');
  await openPalette(page, testInfo);

  await expect(goItems(page).filter({ hasText: 'Go to Orders' })).toHaveCount(1);
  await expect(page.getByTestId('ui-command-input')).toHaveAccessibleName(
    'Search a command or page',
  );
});

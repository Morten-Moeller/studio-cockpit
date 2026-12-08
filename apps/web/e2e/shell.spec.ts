import { expect, test, type Locator, type Page } from '@playwright/test';

type NavigationForm = 'bottom-bar' | 'rail' | 'sidebar';

const FORMS: Record<string, NavigationForm> = {
  phone: 'bottom-bar',
  'tablet-portrait': 'rail',
  'tablet-landscape': 'rail',
  desktop: 'sidebar',
  wide: 'sidebar',
};

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];

const LIGHT_BACKGROUND = 'rgb(247, 247, 245)';
const DARK_BACKGROUND = 'rgb(18, 20, 23)';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function openShell(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.getByTestId('shell-navigation')).toBeVisible();
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box ?? { x: 0, y: 0, width: 0, height: 0 };
}

function overlaps(first: Box, second: Box): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

async function bodyBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

async function readCreatedAt(page: Page): Promise<string> {
  const createdAt = page.getByTestId('start-created-at');
  await expect(createdAt).toBeVisible();
  return (await createdAt.getAttribute('datetime')) ?? '';
}

test('shows the navigation in the form of the device', async ({ page }, testInfo) => {
  const form = FORMS[testInfo.project.name];
  expect(form).toBeDefined();
  await openShell(page);
  await expect(page.getByTestId('start-status')).toBeVisible();

  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const navigation = page.getByTestId('shell-navigation');
  const box = await boxOf(navigation);

  expect(box.x).toBeCloseTo(0, 0);
  if (form === 'bottom-bar') {
    expect(box.width).toBeCloseTo(viewport.width, 0);
    expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
    await expect(page.getByTestId('shell-app-name')).toBeHidden();
  } else {
    expect(box.y).toBeCloseTo(0, 0);
    expect(box.height).toBeCloseTo(viewport.height, 0);
    if (form === 'rail') {
      expect(box.width).toBeLessThanOrEqual(96);
      await expect(page.getByTestId('shell-app-name')).toBeHidden();
    } else {
      expect(box.width).toBeGreaterThanOrEqual(200);
      await expect(page.getByTestId('shell-app-name')).toBeVisible();
      await expect(page.getByTestId('shell-app-name')).toHaveText('Studio Cockpit');
    }
  }

  const entry = navigation.getByTestId('shell-nav-link').first();
  await expect(entry).toBeVisible();
  await expect(entry).toHaveText('Start');
  await expect(entry.locator('svg')).toBeVisible();
  await expect(entry).toHaveAttribute('aria-current', 'page');

  expect(overlaps(box, await boxOf(page.getByTestId('shell-main')))).toBe(false);
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
});

test('shows the start screen and the not found screen inside the shell', async ({ page }) => {
  await openShell(page);

  await expect(page.getByTestId('shell-main').getByTestId('start-screen')).toBeVisible();
  await expect(page.locator('main')).toHaveCount(1);

  await openShell(page, '/gibt-es-nicht');

  await expect(page.getByTestId('shell-main').getByTestId('not-found-screen')).toBeVisible();
  await expect(page.locator('main')).toHaveCount(1);

  await page.getByTestId('shell-nav-link').first().click();

  await expect(page.getByTestId('shell-main').getByTestId('start-screen')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('switches the language to English and keeps it after a reload', async ({ page }) => {
  await openShell(page);
  const createdAt = await readCreatedAt(page);
  const english = await page.evaluate(
    (iso) =>
      new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium' }).format(
        new Date(iso),
      ),
    createdAt,
  );
  const reloads: string[] = [];
  page.on('load', () => reloads.push(page.url()));

  await page.getByTestId('shell-language').selectOption('en');

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('shell-nav-link').first()).toHaveText('Home');
  await expect(page.getByTestId('start-created-at')).toHaveText(english);
  expect(reloads).toEqual([]);

  await page.reload();

  await expect(page.getByTestId('shell-navigation')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('shell-nav-link').first()).toHaveText('Home');
  await expect(page.getByTestId('shell-language')).toHaveValue('en');
});

test('starts a new context in the browser language', async ({ page, browser }) => {
  await openShell(page);
  await page.getByTestId('shell-language').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  const context = await browser.newContext({ locale: 'de-DE' });
  try {
    const otherPage = await context.newPage();
    await openShell(otherPage);

    await expect(otherPage.locator('html')).toHaveAttribute('lang', 'de');
    await expect(otherPage.getByTestId('shell-nav-link').first()).toHaveText('Start');
    await expect(otherPage.getByTestId('shell-language')).toHaveValue('de');
  } finally {
    await context.close();
  }
});

test('follows the system colour scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openShell(page);
  await expect(page.getByTestId('shell-color-scheme')).toHaveValue('system');

  expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);

  await page.emulateMedia({ colorScheme: 'dark' });

  await expect.poll(() => bodyBackground(page)).toBe(DARK_BACKGROUND);
});

test('keeps a chosen colour scheme after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openShell(page);

  await page.getByTestId('shell-color-scheme').selectOption('light');

  await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BACKGROUND);

  await page.reload();
  await expect(page.getByTestId('shell-navigation')).toBeVisible();

  await expect(page.getByTestId('shell-color-scheme')).toHaveValue('light');
  expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);

  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByTestId('shell-color-scheme').selectOption('dark');

  await expect.poll(() => bodyBackground(page)).toBe(DARK_BACKGROUND);

  await page.reload();
  await expect(page.getByTestId('shell-navigation')).toBeVisible();

  await expect(page.getByTestId('shell-color-scheme')).toHaveValue('dark');
  expect(await bodyBackground(page)).toBe(DARK_BACKGROUND);
});

test('gives every control of the shell the minimum target size', async ({ page }, testInfo) => {
  const isTouch = TOUCH_PROJECTS.includes(testInfo.project.name);
  const minimum = isTouch ? 44 : 24;
  await openShell(page);

  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(isTouch);

  await page.keyboard.press('Tab');
  await expect(page.getByTestId('shell-skip-link')).toBeFocused();

  const controls = [
    page.getByTestId('shell-skip-link'),
    page.getByTestId('shell-language'),
    page.getByTestId('shell-color-scheme'),
    page.getByTestId('shell-command-open'),
    ...(await page.getByTestId('shell-nav-link').all()),
  ];
  for (const control of controls) {
    const box = await boxOf(control);
    expect(box.width).toBeGreaterThanOrEqual(minimum);
    expect(box.height).toBeGreaterThanOrEqual(minimum);
  }
});

test('moves the focus to the content with the skip link', async ({ page }) => {
  await openShell(page);

  await page.keyboard.press('Tab');

  const skipLink = page.getByTestId('shell-skip-link');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();

  await page.keyboard.press('Enter');

  await expect(page.getByTestId('shell-main')).toBeFocused();
});

test('reaches every control of the shell with the keyboard', async ({ page }) => {
  await openShell(page);
  const expected = ['shell-language', 'shell-color-scheme', 'shell-command-open', 'shell-nav-link'];
  const outlines = new Map<string, string>();
  const order: string[] = [];

  for (let step = 0; step < 20 && outlines.size < expected.length; step += 1) {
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
    if (focused?.testId !== null && focused?.testId !== undefined) {
      if (expected.includes(focused.testId) && !outlines.has(focused.testId)) {
        outlines.set(focused.testId, focused.outlineStyle);
        order.push(focused.testId);
      }
    }
  }

  for (const testId of expected) {
    expect(outlines.get(testId)).toBeDefined();
    expect(outlines.get(testId)).not.toBe('none');
  }
  expect(order.indexOf('shell-command-open')).toBe(order.indexOf('shell-color-scheme') + 1);
});

test('loads the orders screen only when it is opened', async ({ page }, testInfo) => {
  const ordersChunks: string[] = [];
  page.on('request', (request) => {
    if (/^\/assets\/OrdersScreen-[^/]+\.js$/.test(new URL(request.url()).pathname)) {
      ordersChunks.push(request.url());
    }
  });
  await openShell(page);
  await expect(page.getByTestId('start-screen')).toBeVisible();
  await expect(page.getByTestId('shell-nav-link')).toHaveText([
    'Start',
    'Dashboard',
    'Aufträge',
    'Briefing',
  ]);

  expect(ordersChunks).toEqual([]);

  const ordersLink = page.getByTestId('shell-nav-link').filter({ hasText: 'Aufträge' });
  if (TOUCH_PROJECTS.includes(testInfo.project.name)) {
    await ordersLink.tap();
  } else {
    await ordersLink.click();
  }

  await expect(page.getByTestId('orders-row-link').first()).toBeVisible();
  expect(ordersChunks).toHaveLength(1);
});

test('switches off transitions for reduced motion', async ({ page }) => {
  const durations = () =>
    page
      .getByTestId('shell-nav-link')
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration.split(', '));

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openShell(page);

  expect((await durations()).some((duration) => duration !== '0s')).toBe(true);

  await page.emulateMedia({ reducedMotion: 'reduce' });

  await expect.poll(durations).toEqual(expect.arrayContaining(['0s']));
  expect((await durations()).every((duration) => duration === '0s')).toBe(true);
});

test('keeps the bottom bar outside the scrolled content on the phone', async ({
  page,
}, testInfo) => {
  await openShell(page, '/bausteine');
  await expect(page.getByTestId('gallery-screen')).toBeVisible();
  const main = page.getByTestId('shell-main');

  if (FORMS[testInfo.project.name] !== 'bottom-bar') {
    await expect(main).toHaveCSS('overflow-y', 'visible');
    return;
  }
  await expect(main).toHaveCSS('overflow-y', 'auto');
  const sizes = await main.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(sizes.scrollHeight).toBeGreaterThan(sizes.clientHeight);

  await main.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const navigation = await boxOf(page.getByTestId('shell-navigation'));
  expect(navigation.y + navigation.height).toBeCloseTo(viewport.height, 0);
  const lastBottom = await main.evaluate(
    (element) => element.lastElementChild?.getBoundingClientRect().bottom ?? Infinity,
  );
  expect(lastBottom).toBeLessThanOrEqual(navigation.y + 0.5);
  expect(overlaps(navigation, await boxOf(page.getByTestId('gallery-drawer-open')))).toBe(false);
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollY: window.scrollY,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
  expect(scroll.scrollY).toBe(0);
});

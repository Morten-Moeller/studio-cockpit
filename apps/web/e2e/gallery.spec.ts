import { expect, test, type Locator, type Page } from '@playwright/test';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const DARK_SURFACE = 'rgb(27, 30, 35)';
const EXAMPLES = ['Hochzeit Berger', 'Porträt Kaya', 'Produktfotos Lindner'];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CLOCK_START = new Date('2026-12-08T10:00:00+01:00');
const CLOCK_PAUSE = new Date('2026-12-08T10:01:00+01:00');

async function openGalleryWithPausedClock(page: Page): Promise<void> {
  await page.clock.install({ time: CLOCK_START });
  await openGallery(page);
  await page.clock.pauseAt(CLOCK_PAUSE);
}

async function openGallery(page: Page): Promise<void> {
  await page.goto('/bausteine');
  await expect(page.getByTestId('gallery-screen')).toBeVisible();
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

async function focusedTestId(page: Page): Promise<string | null> {
  return page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null);
}

async function focusIsInside(container: Locator): Promise<boolean> {
  return container.evaluate((element) => element.contains(document.activeElement));
}

async function expectFocusTrapped(page: Page, container: Locator): Promise<void> {
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press(key);
      expect(await focusIsInside(container)).toBe(true);
    }
  }
}

async function waitForAnimations(locator: Locator): Promise<void> {
  await locator.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((item) => item.finished));
  });
}

async function waitForDrawerAtRest(page: Page, drawer: Locator): Promise<void> {
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const isBottom = viewport.width < 600;
  await expect
    .poll(async () => {
      const box = await boxOf(drawer);
      return Math.round(isBottom ? box.y + box.height : box.x + box.width);
    })
    .toBe(isBottom ? viewport.height : viewport.width);
}

async function openWithKeyboard(page: Page, trigger: Locator): Promise<void> {
  await trigger.focus();
  await page.keyboard.press('Enter');
}

async function removeWithKeyboard(page: Page, name: string): Promise<void> {
  await openWithKeyboard(page, page.getByRole('button', { name: `${name} entfernen` }));
}

async function listedNames(page: Page): Promise<string[]> {
  return page
    .getByTestId('gallery-list-item')
    .evaluateAll((items) => items.map((item) => item.querySelector('span')?.textContent ?? ''));
}

async function transitionDurations(locator: Locator): Promise<string[]> {
  return locator.evaluate((element) => getComputedStyle(element).transitionDuration.split(', '));
}

test('validates the form fields and focuses the first invalid field', async ({ page }) => {
  await openGallery(page);
  const name = page.getByTestId('gallery-name');
  const email = page.getByTestId('gallery-email');

  await expect(name).toHaveAccessibleName('Name');
  await expect(name).toHaveAccessibleDescription('Vor- und Nachname.');
  await expect(email).toHaveAccessibleName('E-Mail');
  await expect(email).toHaveAccessibleDescription('Optional, für eine Bestätigung.');
  for (const input of [name, email]) {
    const id = await input.getAttribute('id');
    await expect(page.locator(`label[for="${id}"]`)).toBeVisible();
  }

  await page.getByTestId('gallery-save').click();

  const error = page.getByText('Bitte einen Namen eingeben.');
  await expect(error).toBeVisible();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription(/Bitte einen Namen eingeben\./);
  await expect(name).toBeFocused();
  await expect(page.getByTestId('ui-toast')).toHaveCount(0);

  await name.fill('Berger');

  await expect(error).toBeHidden();
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');

  await page.getByTestId('gallery-save').click();

  await expect(page.getByTestId('ui-toast')).toContainText('Gespeichert');
});

test('keeps the focus inside the dialog and returns it to the trigger', async ({ page }) => {
  await openGallery(page);
  const trigger = page.getByTestId('gallery-dialog-open');
  const dialog = page.getByRole('dialog', { name: 'Titel festlegen' });

  await openWithKeyboard(page, trigger);

  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(page.getByTestId('gallery-dialog-input')).toBeFocused();
  await expectFocusTrapped(page, dialog);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await openWithKeyboard(page, trigger);
  await page.getByTestId('gallery-dialog-cancel').click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await openWithKeyboard(page, trigger);
  await page.getByTestId('ui-dialog-close').click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await openWithKeyboard(page, trigger);
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await openWithKeyboard(page, trigger);
  await page.getByTestId('gallery-dialog-input').fill('Hochzeit im Mai');
  await page.getByTestId('gallery-dialog-apply').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('gallery-dialog-result')).toHaveText(
    'Übernommener Titel: Hochzeit im Mai',
  );
  await expect(trigger).toBeFocused();
});

test('opens the drawer from the edge of the device and keeps the focus inside', async ({
  page,
}, testInfo) => {
  await openGallery(page);
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const trigger = page.getByTestId('gallery-drawer-open');
  const drawer = page.getByRole('dialog', { name: 'Details' });

  await openWithKeyboard(page, trigger);

  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute('aria-modal', 'true');
  await waitForDrawerAtRest(page, drawer);
  const box = await boxOf(drawer);
  if (testInfo.project.name === 'phone') {
    expect(box.x).toBeCloseTo(0, 0);
    expect(box.width).toBeCloseTo(viewport.width, 0);
    expect(box.height).toBeLessThanOrEqual(viewport.height * 0.85 + 1);
  } else {
    expect(box.y).toBeCloseTo(0, 0);
    expect(box.height).toBeCloseTo(viewport.height, 0);
    expect(box.width).toBeLessThanOrEqual(448);
  }
  expect(await focusIsInside(drawer)).toBe(true);
  await expectFocusTrapped(page, drawer);

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();

  await openWithKeyboard(page, trigger);
  await waitForDrawerAtRest(page, drawer);
  await page.getByTestId('ui-drawer-close').click();
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('removes an entry and restores it with undo', async ({ page }) => {
  await openGallery(page);
  expect(await listedNames(page)).toEqual(EXAMPLES);

  await page.getByRole('button', { name: 'Porträt Kaya entfernen' }).click();

  expect(await listedNames(page)).toEqual(['Hochzeit Berger', 'Produktfotos Lindner']);
  const toast = page.getByTestId('ui-toast');
  await expect(toast).toContainText('Porträt Kaya entfernt');
  await expect(toast.getByTestId('ui-toast-undo')).toHaveText('Rückgängig');
  await waitForAnimations(toast);
  await expect(toast).toBeInViewport({ ratio: 1 });
  expect(overlaps(await boxOf(toast), await boxOf(page.getByTestId('shell-navigation')))).toBe(
    false,
  );

  await toast.getByTestId('ui-toast-undo').click();

  await expect(toast).toHaveCount(0);
  expect(await listedNames(page)).toEqual(EXAMPLES);
});

test('closes the toast after six seconds', async ({ page }) => {
  await openGalleryWithPausedClock(page);

  await removeWithKeyboard(page, 'Hochzeit Berger');

  const toast = page.getByTestId('ui-toast');
  await expect(toast).toBeVisible();
  await page.clock.runFor(5_900);
  await expect(toast).toBeVisible();
  await page.clock.runFor(200);
  await expect(toast).toHaveCount(0);
  expect(await listedNames(page)).toEqual(['Porträt Kaya', 'Produktfotos Lindner']);
});

test('keeps the toast while it has the focus and restores the entry with the keyboard', async ({
  page,
}) => {
  await openGalleryWithPausedClock(page);

  await removeWithKeyboard(page, 'Produktfotos Lindner');

  const toast = page.getByTestId('ui-toast');
  await expect(toast).toBeVisible();
  await expect(page.getByRole('region', { name: 'Benachrichtigungen' })).toBeVisible();

  await page.keyboard.press('F6');
  expect(await focusIsInside(page.getByTestId('ui-toast-region'))).toBe(true);
  await page.clock.runFor(10_000);
  await expect(toast).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByTestId('ui-toast-undo')).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(toast).toHaveCount(0);
  expect(await listedNames(page)).toEqual(EXAMPLES);
});

test('shows the empty state after the last entry and restores the examples', async ({ page }) => {
  await openGallery(page);

  for (const name of EXAMPLES) {
    await page.getByRole('button', { name: `${name} entfernen` }).click();
  }

  const empty = page.getByTestId('gallery-empty');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText('Keine Beispiele');
  await expect(empty).toContainText('Alle Beispieleinträge sind entfernt.');
  await expect(page.getByTestId('gallery-list')).toHaveCount(0);

  await page.getByTestId('gallery-restore').click();

  await expect(page.getByTestId('gallery-empty')).toHaveCount(0);
  expect(await listedNames(page)).toEqual(EXAMPLES);
});

test('shows the error state', async ({ page }) => {
  await openGallery(page);

  const error = page.getByTestId('gallery-error');
  await expect(error).toHaveAttribute('role', 'alert');
  await expect(error).toContainText('Inhalt nicht verfügbar');
  await expect(page.getByTestId('gallery-retry')).toHaveText('Erneut versuchen');
});

test('gives every control the minimum target size', async ({ page }, testInfo) => {
  const isTouch = TOUCH_PROJECTS.includes(testInfo.project.name);
  const minimum = isTouch ? 44 : 24;
  await openGallery(page);
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(isTouch);

  async function expectMinimum(locators: Locator[]): Promise<void> {
    for (const locator of locators) {
      const box = await boxOf(locator);
      expect(box.width, `width of ${locator.toString()}`).toBeGreaterThanOrEqual(minimum);
      expect(box.height, `height of ${locator.toString()}`).toBeGreaterThanOrEqual(minimum);
    }
  }

  await expectMinimum([
    page.getByTestId('gallery-name'),
    page.getByTestId('gallery-email'),
    page.getByTestId('gallery-save'),
    page.getByTestId('gallery-dialog-open'),
    page.getByTestId('gallery-drawer-open'),
    ...(await page.getByTestId('gallery-remove').all()),
    page.getByTestId('gallery-retry'),
  ]);

  await openWithKeyboard(page, page.getByTestId('gallery-dialog-open'));
  await expect(page.getByTestId('ui-dialog')).toBeVisible();
  await waitForAnimations(page.getByTestId('ui-dialog'));
  await expectMinimum([
    page.getByTestId('gallery-dialog-input'),
    page.getByTestId('gallery-dialog-cancel'),
    page.getByTestId('gallery-dialog-apply'),
    page.getByTestId('ui-dialog-close'),
  ]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-dialog')).toBeHidden();

  await openWithKeyboard(page, page.getByTestId('gallery-drawer-open'));
  await waitForDrawerAtRest(page, page.getByTestId('ui-drawer'));
  await expectMinimum([
    page.getByTestId('gallery-drawer-done'),
    page.getByTestId('ui-drawer-close'),
  ]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-drawer')).toBeHidden();

  await removeWithKeyboard(page, 'Hochzeit Berger');
  await expect(page.getByTestId('ui-toast')).toBeVisible();
  await waitForAnimations(page.getByTestId('ui-toast'));
  await expectMinimum([page.getByTestId('ui-toast-undo')]);
});

test('reaches every control with the keyboard and shows the focus outline', async ({ page }) => {
  await openGallery(page);

  async function tabThrough(expected: string[], steps: number): Promise<void> {
    const outlines = new Map<string, string>();
    for (let step = 0; step < steps && outlines.size < expected.length; step += 1) {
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
        }
      }
    }
    for (const testId of expected) {
      expect({ testId, outline: outlines.get(testId) ?? 'not reached' }).not.toEqual({
        testId,
        outline: 'none',
      });
      expect(outlines.has(testId)).toBe(true);
    }
  }

  await tabThrough(
    [
      'gallery-name',
      'gallery-email',
      'gallery-save',
      'gallery-dialog-open',
      'gallery-drawer-open',
      'gallery-remove',
      'gallery-retry',
    ],
    40,
  );

  await openWithKeyboard(page, page.getByTestId('gallery-dialog-open'));
  await expect(page.getByTestId('ui-dialog')).toBeVisible();
  await tabThrough(
    ['gallery-dialog-input', 'gallery-dialog-cancel', 'gallery-dialog-apply', 'ui-dialog-close'],
    8,
  );
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-dialog')).toBeHidden();

  await openWithKeyboard(page, page.getByTestId('gallery-drawer-open'));
  await expect(page.getByTestId('ui-drawer')).toBeVisible();
  await tabThrough(['gallery-drawer-done', 'ui-drawer-close'], 6);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-drawer')).toBeHidden();

  await removeWithKeyboard(page, 'Hochzeit Berger');
  await expect(page.getByTestId('ui-toast')).toBeVisible();
  await page.keyboard.press('F6');
  await tabThrough(['ui-toast-undo'], 3);
  expect(await focusedTestId(page)).toBe('ui-toast-undo');
});

test('switches off transitions and animations for reduced motion', async ({ page }) => {
  const bar = page.getByTestId('gallery-skeleton').getByTestId('ui-skeleton-bar').first();
  const animation = () =>
    bar.evaluate((element) => {
      const style = getComputedStyle(element);
      return { name: style.animationName, duration: style.animationDuration };
    });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openGallery(page);

  const moving = await animation();
  expect(moving.name).not.toBe('none');
  expect(moving.duration).not.toBe('0s');

  await page.emulateMedia({ reducedMotion: 'reduce' });

  await expect.poll(async () => (await animation()).duration).toBe('0s');

  await openWithKeyboard(page, page.getByTestId('gallery-dialog-open'));
  await expect(page.getByTestId('ui-dialog')).toBeVisible();
  expect(new Set(await transitionDurations(page.getByTestId('ui-dialog')))).toEqual(
    new Set(['0s']),
  );
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-dialog')).toBeHidden();

  await openWithKeyboard(page, page.getByTestId('gallery-drawer-open'));
  await expect(page.getByTestId('ui-drawer')).toBeVisible();
  expect(new Set(await transitionDurations(page.getByTestId('ui-drawer')))).toEqual(
    new Set(['0s']),
  );
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ui-drawer')).toBeHidden();

  await removeWithKeyboard(page, 'Hochzeit Berger');
  await expect(page.getByTestId('ui-toast')).toBeVisible();
  expect(new Set(await transitionDurations(page.getByTestId('ui-toast')))).toEqual(new Set(['0s']));
});

test('uses the surface colour of the dark scheme in the dialog', async ({ page }) => {
  await openGallery(page);
  await page.getByTestId('shell-color-scheme').selectOption('dark');

  await openWithKeyboard(page, page.getByTestId('gallery-dialog-open'));

  const dialog = page.getByTestId('ui-dialog');
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe(DARK_SURFACE);
});

test('shows the gallery in English', async ({ page }) => {
  await openGallery(page);
  await expect(page.getByTestId('gallery-title')).toHaveText('Bausteine');

  await page.getByTestId('shell-language').selectOption('en');

  await expect(page.getByTestId('gallery-title')).toHaveText('Components');
  await openWithKeyboard(page, page.getByRole('button', { name: 'Remove Berger wedding' }));
  await expect(page.getByTestId('ui-toast')).toContainText('Berger wedding removed');
  await expect(page.getByTestId('ui-toast-undo')).toHaveText('Undo');
  await expect(page.getByRole('region', { name: 'Notifications' })).toBeVisible();
});

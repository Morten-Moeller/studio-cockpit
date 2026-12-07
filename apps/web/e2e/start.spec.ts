import { expect, test, type Page } from '@playwright/test';

const RFC_3339_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

async function readCreatedAt(page: Page): Promise<string> {
  const createdAt = page.getByTestId('start-created-at');
  await expect(createdAt).toBeVisible();
  const value = await createdAt.getAttribute('datetime');
  expect(value).toMatch(RFC_3339_WITH_OFFSET);
  return value ?? '';
}

test('shows the demo status on the start screen', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByTestId('start-title')).toHaveText('Studio Cockpit');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByTestId('start-schema-version')).toHaveText('1');
  const value = await readCreatedAt(page);
  const formatted = await page.evaluate(
    (iso) =>
      new Intl.DateTimeFormat(document.documentElement.lang, {
        dateStyle: 'medium',
        timeStyle: 'medium',
      }).format(new Date(iso)),
    value,
  );
  await expect(page.getByTestId('start-created-at')).toHaveText(formatted);
});

test('keeps the creation time after a reload', async ({ page }) => {
  await page.goto('/');
  const first = await readCreatedAt(page);

  await page.reload();

  expect(await readCreatedAt(page)).toBe(first);
});

test('shows a new creation time in a new context', async ({ page, browser }) => {
  await page.goto('/');
  const first = await readCreatedAt(page);

  const context = await browser.newContext();
  try {
    const otherPage = await context.newPage();
    await otherPage.goto('/');

    expect(await readCreatedAt(otherPage)).not.toBe(first);
  } finally {
    await context.close();
  }
});

test('shows the not found screen for an unknown path', async ({ page }) => {
  await page.goto('/gibt-es-nicht');

  await expect(page.getByTestId('not-found-screen')).toBeVisible();
  await expect(page.getByTestId('not-found-title')).toBeVisible();

  await page.getByTestId('not-found-home-link').click();

  await expect(page.getByTestId('start-screen')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

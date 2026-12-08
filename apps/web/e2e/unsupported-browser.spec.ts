import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('shows the hint when the service worker does not start', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByTestId('unsupported-browser-screen')).toBeVisible();
  await expect(page.getByTestId('unsupported-browser-text')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByTestId('start-screen')).toHaveCount(0);
});

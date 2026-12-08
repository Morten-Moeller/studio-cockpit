import { expect, test } from './fixtures.ts';

test.describe('offline network', () => {
  test.use({ network: { offline: true } });

  test('shows the error state when the network is offline', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByTestId('start-error')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('start-status')).toHaveCount(0);
  });
});

test.describe('slow network', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByTestId('start-loading')).toBeVisible();
    await expect(page.getByTestId('start-status')).toHaveCount(0);
    await expect(page.getByTestId('start-status')).toBeVisible();
    await expect(page.getByTestId('start-loading')).toHaveCount(0);
  });
});

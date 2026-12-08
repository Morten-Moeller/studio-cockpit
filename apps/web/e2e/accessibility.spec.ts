import type { Page } from '@playwright/test';
import {
  expectNoAxeFindings,
  failNotesRead,
  measureTargets,
  targetMinimum,
  walkFocus,
} from './accessibility.ts';
import { expect, test } from './fixtures.ts';

const ERROR_TIMEOUT = 20_000;

interface View {
  name: string;
  open(page: Page): Promise<void>;
}

async function openStart(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('start-status')).toBeVisible();
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await expect(page.getByTestId('dashboard-widget-loading')).toHaveCount(0);
}

async function openOrders(page: Page): Promise<void> {
  await page.goto('/auftraege');
  await expect(page.getByTestId('orders-scroll')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('orders-row-link').first()).toBeVisible();
}

async function openOrder(page: Page): Promise<void> {
  await openOrders(page);
  await page.getByTestId('orders-row-link').first().click();
  await expect(page.getByTestId('orders-detail-title')).toBeVisible();
}

async function openDrafts(page: Page): Promise<void> {
  await page.goto('/briefing');
  await expect(page.getByTestId('briefing-new')).toBeVisible();
  await expect(page.getByTestId('briefing-list-loading')).toHaveCount(0);
}

async function openGallery(page: Page): Promise<void> {
  await page.goto('/bausteine');
  await expect(page.getByTestId('gallery-screen')).toBeVisible();
}

const EXAMPLE_VIEWS: readonly View[] = [
  { name: 'the start screen', open: openStart },
  { name: 'the dashboard', open: openDashboard },
  { name: 'the order list', open: openOrders },
  { name: 'the order detail', open: openOrder },
  { name: 'the briefing drafts', open: openDrafts },
  {
    name: 'the briefing form',
    async open(page) {
      await openDrafts(page);
      await page.getByTestId('briefing-new').click();
      await expect(page.getByTestId('briefing-form')).toBeVisible();
    },
  },
  { name: 'the gallery', open: openGallery },
  {
    name: 'the not found screen',
    async open(page) {
      await page.goto('/gibt-es-nicht');
      await expect(page.getByTestId('not-found-screen')).toBeVisible();
    },
  },
  {
    name: 'the command palette',
    async open(page) {
      await openStart(page);
      await page.getByTestId('shell-command-open').click();
      await expect(page.getByTestId('ui-command')).toBeVisible();
    },
  },
  {
    name: 'the shortcut help',
    async open(page) {
      await openStart(page);
      await page.keyboard.press('?');
      await expect(page.getByTestId('ui-shortcut-help')).toBeVisible();
    },
  },
  {
    name: 'the dialog to add a widget',
    async open(page) {
      await openDashboard(page);
      await page.getByTestId('dashboard-add').click();
      await expect(page.getByTestId('ui-dialog-close')).toBeVisible();
    },
  },
  {
    name: 'the dialog to reset the demo',
    async open(page) {
      await openDashboard(page);
      await page.getByTestId('widget-network-simulator-reset').click();
      await expect(page.getByTestId('widget-network-simulator-reset-confirm')).toBeVisible();
    },
  },
  {
    name: 'the status menu',
    async open(page) {
      await openOrders(page);
      await page.getByTestId('orders-status-menu').first().click();
      await expect(page.getByTestId('ui-menu')).toBeVisible();
    },
  },
  {
    name: 'the filter drawer',
    async open(page) {
      await openOrders(page);
      await page.getByTestId('orders-filter-open').click();
      await expect(page.getByTestId('ui-drawer')).toBeVisible();
    },
  },
  {
    name: 'the dialog of the gallery',
    async open(page) {
      await openGallery(page);
      await page.getByTestId('gallery-dialog-open').click();
      await expect(page.getByTestId('ui-dialog-close')).toBeVisible();
    },
  },
  {
    name: 'the drawer of the gallery',
    async open(page) {
      await openGallery(page);
      await page.getByTestId('gallery-drawer-open').click();
      await expect(page.getByTestId('ui-drawer')).toBeVisible();
    },
  },
];

const EMPTY_VIEWS: readonly View[] = [
  {
    name: 'the empty dashboard',
    async open(page) {
      await openDashboard(page);
      await expect(page.getByTestId('widget-upcoming-orders-empty')).toBeVisible();
      await expect(page.getByTestId('widget-this-week-empty')).toBeVisible();
      await expect(page.getByTestId('widget-notes-empty')).toBeVisible();
    },
  },
  {
    name: 'the empty order list',
    async open(page) {
      await page.goto('/auftraege');
      await expect(page.getByTestId('orders-empty')).toBeVisible();
    },
  },
  {
    name: 'the empty briefing drafts',
    async open(page) {
      await page.goto('/briefing');
      await expect(page.getByTestId('briefing-list-empty')).toBeVisible();
    },
  },
];

function offlineView(name: string, path: string, retry: string): View {
  return {
    name,
    async open(page) {
      await page.goto(path);
      await expect(page.getByTestId(retry)).toBeVisible({ timeout: ERROR_TIMEOUT });
    },
  };
}

const OFFLINE_VIEWS: readonly View[] = [
  offlineView('the offline start screen', '/', 'start-retry'),
  offlineView('the offline dashboard', '/dashboard', 'dashboard-retry'),
  offlineView('the offline order list', '/auftraege', 'orders-retry'),
  offlineView('the offline briefing drafts', '/briefing', 'briefing-list-retry'),
];

const NOTES_ERROR_VIEW: View = {
  name: 'the dashboard with a failed read of the notes',
  async open(page) {
    await failNotesRead(page);
    await page.goto('/dashboard');
    await expect(page.getByTestId('widget-notes-retry')).toBeVisible({ timeout: ERROR_TIMEOUT });
  },
};

const UNSUPPORTED_VIEW: View = {
  name: 'the screen without service worker',
  async open(page) {
    await page.goto('/');
    await expect(page.getByTestId('unsupported-browser-screen')).toBeVisible();
  },
};

function describeViews(views: readonly View[]): void {
  for (const view of views) {
    test(`has no axe findings on ${view.name} in the light and the dark colour scheme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await view.open(page);

      await expectNoAxeFindings(page, `${view.name}, light`);
      await page.emulateMedia({ colorScheme: 'dark' });
      await expectNoAxeFindings(page, `${view.name}, dark`);
    });

    test(`keeps every control of ${view.name} at the target size`, async ({ page }, testInfo) => {
      await view.open(page);

      expect(await measureTargets(page, targetMinimum(testInfo))).toEqual([]);
    });

    test(`shows every focused control of ${view.name} outside the navigation`, async ({ page }) => {
      await view.open(page);

      expect(await walkFocus(page)).toEqual([]);
    });
  }
}

test.use({ reducedMotion: 'reduce' });

test.describe('example data', () => {
  describeViews(EXAMPLE_VIEWS);
});

test.describe('no data', () => {
  test.use({ demoState: 'empty' });

  describeViews(EMPTY_VIEWS);
});

test.describe('offline', () => {
  test.use({ network: { offline: true } });

  describeViews(OFFLINE_VIEWS);
});

test.describe('failed read of the notes', () => {
  describeViews([NOTES_ERROR_VIEW]);

  test('shows the retry of the notes widget at the target size when only the notes fail', async ({
    page,
  }, testInfo) => {
    const minimum = targetMinimum(testInfo);
    await NOTES_ERROR_VIEW.open(page);

    const box = await page.getByTestId('widget-notes-retry').boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(minimum);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(minimum);
    await expect(page.getByTestId('dashboard-widget-upcoming-orders')).toBeVisible();
    await expect(
      page.getByTestId('dashboard-widget-this-week').getByTestId('widget-this-week-days'),
    ).toBeVisible();
    await expect(page.getByTestId('widget-network-simulator-offline')).toBeVisible();
  });
});

test.describe('without service worker', () => {
  test.use({ serviceWorkers: 'block' });

  describeViews([UNSUPPORTED_VIEW]);
});

test.describe('reduced motion', () => {
  async function readMotion(page: Page): Promise<{ animations: number; durations: string[] }> {
    return page.evaluate(() => {
      const durations = new Set<string>();
      for (const element of document.querySelectorAll('*')) {
        const style = getComputedStyle(element);
        for (const value of [
          ...style.transitionDuration.split(','),
          ...style.animationDuration.split(','),
        ]) {
          if (parseFloat(value) > 0) {
            durations.add(value.trim());
          }
        }
      }
      return { animations: document.getAnimations().length, durations: [...durations] };
    });
  }

  async function openPalette(page: Page): Promise<void> {
    await openStart(page);
    await page.getByTestId('shell-command-open').click();
    await expect(page.getByTestId('ui-command')).toBeVisible();
  }

  test('switches off animations and transitions with reduced motion', async ({ page }) => {
    await openPalette(page);
    expect(await readMotion(page)).toEqual({ animations: 0, durations: [] });

    await openGallery(page);
    await expect(page.getByTestId('gallery-skeleton')).toBeVisible();
    expect(await readMotion(page)).toEqual({ animations: 0, durations: [] });
  });

  test.describe('without the setting', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('runs animations without the setting', async ({ page }) => {
      await openPalette(page);
      expect((await readMotion(page)).durations).not.toEqual([]);

      await openGallery(page);
      await expect(page.getByTestId('gallery-skeleton')).toBeVisible();
      expect((await readMotion(page)).animations).toBeGreaterThan(0);
    });
  });
});

test.describe('navigation', () => {
  async function currentEntries(page: Page): Promise<string[]> {
    return page
      .getByTestId('shell-nav-link')
      .evaluateAll((links) =>
        links
          .filter((link) => link.getAttribute('aria-current') === 'page')
          .map((link) => link.getAttribute('href') ?? ''),
      );
  }

  test('marks orders and briefing as the current page on their detail paths', async ({ page }) => {
    await openStart(page);
    expect(await currentEntries(page)).toEqual(['/']);

    await openOrders(page);
    expect(await currentEntries(page)).toEqual(['/auftraege']);
    await page.getByTestId('orders-row-link').first().click();
    await expect(page.getByTestId('orders-detail-title')).toBeVisible();
    await expect(page).toHaveURL(/\/auftraege\/[^/]+$/);
    expect(await currentEntries(page)).toEqual(['/auftraege']);

    await openDrafts(page);
    expect(await currentEntries(page)).toEqual(['/briefing']);
    await page.getByTestId('briefing-new').click();
    await expect(page.getByTestId('briefing-form')).toBeVisible();
    await expect(page).toHaveURL(/\/briefing\/[^/]+$/);
    expect(await currentEntries(page)).toEqual(['/briefing']);
  });
});

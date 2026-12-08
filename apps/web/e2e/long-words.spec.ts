import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const LONG_WORD = 'Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung';
const OTHER_WORD = 'Rechtsschutzversicherungsgesellschaften';
const FIXED_TIME = new Date('2026-06-17T08:00:00+02:00');
const SAVE_TIMEOUT = 10_000;
const LANGUAGES = ['de', 'en'] as const;
const SAVED: Record<(typeof LANGUAGES)[number], string> = { de: 'Gespeichert', en: 'Saved' };

interface Overflow {
  page: { scrollWidth: number; clientWidth: number };
  elements: string[];
}

function readOverflow(page: Page): Promise<Overflow> {
  return page.evaluate(() => {
    function isExempt(element: HTMLElement): boolean {
      if (
        element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement ||
        element.closest('.visually-hidden') !== null
      ) {
        return true;
      }
      const style = getComputedStyle(element);
      return (
        style.textOverflow === 'ellipsis' ||
        style.overflowX === 'auto' ||
        style.overflowX === 'scroll' ||
        style.display === 'none'
      );
    }
    function describe(element: HTMLElement): string {
      const testId = element.closest('[data-testid]')?.getAttribute('data-testid') ?? '';
      return `${testId} ${element.tagName.toLowerCase()}.${element.className} ${element.scrollWidth} > ${element.clientWidth}`;
    }
    const elements: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
      if (element.clientWidth === 0 || isExempt(element)) {
        continue;
      }
      if (element.scrollWidth > element.clientWidth + 1) {
        elements.push(describe(element));
      }
    }
    const root = document.documentElement;
    return { page: { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth }, elements };
  });
}

async function expectInsideWindow(page: Page): Promise<void> {
  const overflow = await readOverflow(page);
  expect(overflow.page.scrollWidth).toBeLessThanOrEqual(overflow.page.clientWidth);
  expect(overflow.elements).toEqual([]);
}

async function chooseLanguage(page: Page, language: string): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('start-status')).toBeVisible();
  await page.getByTestId('shell-language').selectOption(language);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
}

function widget(page: Page, type: string): Locator {
  return page.getByTestId(`dashboard-widget-${type}`);
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await expect(page.getByTestId('dashboard-grid')).toBeVisible();
  await expect(page.getByTestId('dashboard-widget-loading')).toHaveCount(0);
}

async function openSearch(page: Page): Promise<void> {
  await page.goto(`/auftraege?q=${encodeURIComponent(LONG_WORD)}`);
  await expect(page.getByTestId('orders-scroll')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('orders-row-link')).toHaveCount(1);
}

async function createDraft(page: Page, language: (typeof LANGUAGES)[number]): Promise<void> {
  await page.goto('/briefing');
  await page.getByTestId('briefing-new').click();
  await expect(page.getByTestId('briefing-form')).toBeVisible();
  await page.getByTestId('briefing-shoot-type-PORTRAIT').click();
  await page.getByTestId('briefing-next').click();
  await page.getByTestId('briefing-customer-kind-new').click();
  await page.getByTestId('briefing-field-customer-name').fill(`${OTHER_WORD} ${LONG_WORD}`);
  await page.getByTestId('briefing-next').click();
  await page.getByTestId('briefing-field-title').fill(`${LONG_WORD} ${OTHER_WORD}`);
  await expect(page.getByTestId('briefing-save-status')).toHaveText(SAVED[language], {
    timeout: SAVE_TIMEOUT,
  });
}

test.use({ demoState: 'long-words' });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(FIXED_TIME);
});

for (const language of LANGUAGES) {
  test(`keeps the start screen and the not found screen inside the window with long German words (${language})`, async ({
    page,
  }) => {
    await chooseLanguage(page, language);
    await expectInsideWindow(page);

    await page.goto('/gibt-es-nicht');
    await expect(page.getByTestId('not-found-screen')).toBeVisible();
    await expectInsideWindow(page);

    await page.goto('/bausteine');
    await expect(page.getByTestId('gallery-screen')).toBeVisible();
    await expectInsideWindow(page);
  });

  test(`keeps the dashboard inside the window with long German words (${language})`, async ({
    page,
  }) => {
    await chooseLanguage(page, language);
    await openDashboard(page);

    await expect(widget(page, 'upcoming-orders')).toContainText(LONG_WORD);
    await expect(widget(page, 'this-week')).toContainText(LONG_WORD);
    await expect(widget(page, 'notes')).toContainText(LONG_WORD);
    await expectInsideWindow(page);
  });

  test(`keeps the order list and the order detail inside the window with long German words (${language})`, async ({
    page,
  }) => {
    await chooseLanguage(page, language);
    await openSearch(page);

    await expect(page.getByTestId('orders-row-link')).toContainText(LONG_WORD);
    await expectInsideWindow(page);

    await page.getByTestId('orders-row-link').click();
    await expect(page.getByTestId('orders-detail-title')).toContainText(LONG_WORD);
    await expectInsideWindow(page);
  });

  test(`keeps the briefing inside the window with long German words (${language})`, async ({
    page,
  }) => {
    await chooseLanguage(page, language);
    await createDraft(page, language);
    await expectInsideWindow(page);

    await page.goto('/briefing');
    await expect(page.getByTestId('briefing-draft-title')).toContainText(LONG_WORD);
    await expectInsideWindow(page);
  });
}

test('keeps the week inside the card of the widget this week', async ({ page }) => {
  await openDashboard(page);
  const card = widget(page, 'this-week');
  await expect(card.getByTestId('widget-this-week-days')).toBeVisible();

  const sizes = await card.evaluate((element) =>
    [element, ...element.querySelectorAll<HTMLElement>('[data-testid^="widget-this-week-day"]')]
      .filter((node): node is HTMLElement => node instanceof HTMLElement)
      .map((node) => ({
        id: node.getAttribute('data-testid') ?? '',
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      })),
  );
  for (const size of sizes) {
    expect(size.scrollWidth, size.id).toBeLessThanOrEqual(size.clientWidth);
  }
  const days = await card.getByTestId('widget-this-week-days').evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(days.scrollWidth).toBeLessThanOrEqual(days.clientWidth);
});

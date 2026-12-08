import { randomUUID } from 'node:crypto';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];
const SAVE_TIMEOUT = 15_000;
const DRAFT_PATH =
  /\/briefing\/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHOOT_TYPE_OF_PROJECT: Record<string, string> = {
  phone: 'PORTRAIT',
  'tablet-portrait': 'WEDDING',
  'tablet-landscape': 'EVENT',
  desktop: 'PRODUCT',
  wide: 'REAL_ESTATE',
};
const TYPE_FIELDS: Record<string, string[]> = {
  PORTRAIT: ['personCount'],
  WEDDING: ['guestCount'],
  EVENT: ['eventName', 'attendeeCount'],
  PRODUCT: ['productCount'],
  REAL_ESTATE: ['roomCount'],
};
const ALL_TYPE_FIELDS = [
  'personCount',
  'guestCount',
  'eventName',
  'attendeeCount',
  'productCount',
  'roomCount',
];

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function isPhone(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'phone';
}

function shootTypeOf(testInfo: TestInfo): string {
  return SHOOT_TYPE_OF_PROJECT[testInfo.project.name] ?? 'PORTRAIT';
}

function unknownDraftId(): string {
  const id = randomUUID();
  return `${id.slice(0, 14)}7${id.slice(15)}`;
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

function navLink(page: Page, name: string): Locator {
  return page.getByTestId('shell-nav-link').and(page.getByRole('link', { name }));
}

function heading(page: Page): Locator {
  return page.getByTestId('briefing-step-heading');
}

function field(page: Page, name: string): Locator {
  return page.getByTestId(`briefing-field-${name}`);
}

function saveStatus(page: Page): Locator {
  return page.getByTestId('briefing-save-status');
}

function toast(page: Page, text: string): Locator {
  return page.getByTestId('ui-toast').filter({ hasText: text });
}

function typeValue(type: string, name: string): string {
  return name === 'eventName' ? `Fest ${type}` : '3';
}

async function newDraft(page: Page, testInfo: TestInfo): Promise<string> {
  await page.goto('/briefing');
  await press(page.getByTestId('briefing-new'), testInfo);
  await expect(page).toHaveURL(DRAFT_PATH);
  await expect(heading(page)).toHaveText('Shooting-Art');
  await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
  return new URL(page.url()).pathname.split('/').at(-1) ?? '';
}

async function next(page: Page, testInfo: TestInfo, expected: string): Promise<void> {
  await press(page.getByTestId('briefing-next'), testInfo);
  await expect(heading(page)).toHaveText(expected);
}

async function chooseShootType(page: Page, testInfo: TestInfo, type: string): Promise<void> {
  await press(page.getByTestId(`briefing-shoot-type-${type}`), testInfo);
  await expect(page.getByTestId(`briefing-shoot-type-${type}`).locator('input')).toBeChecked();
}

async function chooseNewCustomer(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await press(page.getByTestId('briefing-customer-kind-new'), testInfo);
  await field(page, 'customer-name').fill(name);
}

async function chooseExistingCustomer(page: Page, testInfo: TestInfo): Promise<string> {
  await press(page.getByTestId('briefing-customer-kind-existing'), testInfo);
  await page.getByTestId('briefing-customer-search').fill('a');
  const option = page.getByTestId('briefing-customer-option').first();
  await expect(option).toBeVisible();
  const name = (await option.locator('span span').first().textContent()) ?? '';
  await press(option, testInfo);
  await expect(page.getByTestId('briefing-customer-selected')).toHaveText(`Ausgewählt: ${name}`);
  return name;
}

async function fillSchedule(page: Page, title: string): Promise<void> {
  await field(page, 'title').fill(title);
  await field(page, 'shootAt').fill('2026-07-04T14:30');
  await field(page, 'durationMinutes').fill('90');
  await field(page, 'location').fill('Hamburg');
}

async function fillDetails(page: Page, type: string): Promise<void> {
  for (const name of TYPE_FIELDS[type] ?? []) {
    await field(page, name).fill(typeValue(type, name));
  }
  await field(page, 'fee-amountMinor').fill('250,50');
}

async function openDetails(
  page: Page,
  testInfo: TestInfo,
  type: string,
  title = `Briefing ${type}`,
): Promise<string> {
  const draftId = await newDraft(page, testInfo);
  await chooseShootType(page, testInfo, type);
  await next(page, testInfo, 'Kunde');
  await chooseNewCustomer(page, testInfo, 'Ada Beispiel');
  await next(page, testInfo, 'Termin und Ort');
  await fillSchedule(page, title);
  await next(page, testInfo, 'Details');
  return draftId;
}

async function setErrorRate(page: Page, testInfo: TestInfo, value: string): Promise<void> {
  await press(navLink(page, 'Dashboard'), testInfo);
  await page.getByTestId('widget-network-simulator-error-rate').selectOption(value);
  await expect(page.getByTestId('widget-network-simulator-error-rate')).toHaveValue(value);
  await page.goBack();
  await expect(page.getByTestId('briefing-form')).toBeVisible();
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

async function expectTargetSizes(page: Page, testInfo: TestInfo): Promise<void> {
  const minimum = isTouch(testInfo) ? 44 : 24;
  const controls = page
    .locator(
      [
        '[data-testid="briefing-form"] button',
        '[data-testid="briefing-form"] input:not([type="radio"])',
        '[data-testid="briefing-form"] textarea',
        '[data-testid^="briefing-shoot-type-"]',
        '[data-testid="briefing-customer-option"]',
        '[data-testid^="briefing-customer-kind-"]',
      ].join(', '),
    )
    .filter({ visible: true });
  const boxes = await controls.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        id: element.getAttribute('data-testid') ?? element.tagName,
        width: rect.width,
        height: rect.height,
      };
    }),
  );
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.width, box.id).toBeGreaterThanOrEqual(minimum);
    expect(box.height, box.id).toBeGreaterThanOrEqual(minimum);
  }
}

function countDraftPuts(page: Page): { count: () => number } {
  let count = 0;
  page.on('request', (request) => {
    if (
      request.method() === 'PUT' &&
      new URL(request.url()).pathname.startsWith('/api/briefing-drafts/')
    ) {
      count += 1;
    }
  });
  return { count: () => count };
}

test.describe('list', () => {
  test('shows the briefing entry after the orders entry', async ({ page }) => {
    await page.goto('/briefing');

    const links = page.getByTestId('shell-nav-link');
    await expect(links.first()).toBeVisible();
    const labels = await links.allTextContents();
    expect(labels.indexOf('Briefing')).toBe(labels.indexOf('Aufträge') + 1);
    await expect(navLink(page, 'Briefing')).toHaveAttribute('aria-current', 'page');
    await expect(navLink(page, 'Briefing').locator('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  test('shows the empty list of drafts', async ({ page }) => {
    await page.goto('/briefing');

    await expect(page.getByTestId('briefing-list-empty')).toContainText('Noch keine Entwürfe');
    await expect(page.getByTestId('briefing-new')).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test('creates a draft and lists it', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'WEDDING');
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada Beispiel');
    await next(page, testInfo, 'Termin und Ort');
    await field(page, 'title').fill('Hochzeit Ada');

    await press(navLink(page, 'Briefing'), testInfo);

    await expect(page).toHaveURL(/\/briefing$/);
    const item = page.getByTestId('briefing-draft-item');
    await expect(item).toHaveCount(1);
    await expect(item).toHaveAttribute('data-draft-id', draftId);
    await expect(item.getByTestId('briefing-draft-title')).toHaveText('Hochzeit Ada');
    await expect(item).toContainText('Hochzeit');
    await expect(item.getByTestId('briefing-draft-step')).toHaveText('Schritt 3 von 5');
    await expect(item.getByTestId('briefing-draft-updated')).toHaveText(
      /^Geändert: \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}:\d{2}$/,
    );
  });

  test('continues a draft at its step', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PRODUCT');
    await next(page, testInfo, 'Kunde');
    await press(navLink(page, 'Briefing'), testInfo);
    const item = page.locator(`[data-testid="briefing-draft-item"][data-draft-id="${draftId}"]`);
    await expect(item.getByTestId('briefing-draft-title')).toHaveText('Ohne Titel');

    await press(item.getByTestId('briefing-draft-continue'), testInfo);

    await expect(page).toHaveURL((url) => url.pathname === `/briefing/${draftId}`);
    await expect(heading(page)).toHaveText('Kunde');
  });

  test('removes a draft and restores it with undo', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await press(navLink(page, 'Briefing'), testInfo);
    const item = page.locator(`[data-testid="briefing-draft-item"][data-draft-id="${draftId}"]`);
    const remove = item.getByTestId('briefing-draft-remove');
    await expect(remove).toHaveAccessibleName('Entwurf entfernen: Ohne Titel');

    await press(remove, testInfo);

    await expect(item).toHaveCount(0);
    await expect(page.getByTestId('ui-dialog')).toHaveCount(0);
    const message = toast(page, 'Entwurf entfernt.');
    await expect(message).toBeVisible();
    const restored = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        new URL(response.url()).pathname === `/api/briefing-drafts/${draftId}`,
    );
    await press(message.getByTestId('ui-toast-undo'), testInfo);
    expect((await restored).status()).toBe(201);
    await expect(item).toBeVisible();
    await page.reload();
    await expect(item).toBeVisible();
  });
});

test.describe('steps', () => {
  test('moves through the steps and focuses the step heading', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    if (isPhone(testInfo)) {
      await expect(page.getByTestId('briefing-step-compact')).toHaveText(
        'Schritt 1 von 5: Shooting-Art',
      );
      await expect(page.getByTestId('briefing-stepper')).toHaveCount(0);
    } else {
      const steps = page.getByTestId('briefing-step');
      await expect(steps).toHaveCount(5);
      await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step');
    }
    await expect(page.getByTestId('briefing-back')).toHaveCount(0);

    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await expect(heading(page)).toBeFocused();
    if (isPhone(testInfo)) {
      await expect(page.getByTestId('briefing-step-compact')).toHaveText('Schritt 2 von 5: Kunde');
    } else {
      await expect(page.getByTestId('briefing-step').nth(1)).toHaveAttribute(
        'aria-current',
        'step',
      );
    }
    await press(page.getByTestId('briefing-back'), testInfo);
    await expect(heading(page)).toHaveText('Shooting-Art');
    await expect(heading(page)).toBeFocused();
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada Beispiel');
    await next(page, testInfo, 'Termin und Ort');
    await fillSchedule(page, 'Bewerbung');
    await next(page, testInfo, 'Details');
    await fillDetails(page, 'PORTRAIT');
    await next(page, testInfo, 'Prüfen');

    await expect(page.getByTestId('briefing-next')).toHaveCount(0);
    await expect(page.getByTestId('briefing-submit')).toBeVisible();
    if (!isPhone(testInfo)) {
      await press(page.getByTestId('briefing-step').nth(1), testInfo);
      await expect(heading(page)).toHaveText('Kunde');
      await expect(heading(page)).toBeFocused();
    }
  });

  test('shows the fields of the chosen shoot type', async ({ page }, testInfo) => {
    const type = shootTypeOf(testInfo);
    await openDetails(page, testInfo, type);

    for (const name of ALL_TYPE_FIELDS) {
      await expect(field(page, name)).toHaveCount((TYPE_FIELDS[type] ?? []).includes(name) ? 1 : 0);
    }
    await expect(field(page, 'fee-amountMinor')).toBeVisible();
    await expect(field(page, 'notes')).toBeVisible();
  });

  test('keeps the value of another shoot type', async ({ page }, testInfo) => {
    const type = shootTypeOf(testInfo);
    const other = type === 'WEDDING' ? 'PORTRAIT' : 'WEDDING';
    const name = TYPE_FIELDS[type]?.[0] ?? 'personCount';
    await openDetails(page, testInfo, type);
    await field(page, name).fill(typeValue(type, name));

    for (const step of ['Termin und Ort', 'Kunde', 'Shooting-Art']) {
      await press(page.getByTestId('briefing-back'), testInfo);
      await expect(heading(page)).toHaveText(step);
    }
    await chooseShootType(page, testInfo, other);
    await next(page, testInfo, 'Kunde');
    await next(page, testInfo, 'Termin und Ort');
    await next(page, testInfo, 'Details');
    await expect(field(page, name)).toHaveCount(0);
    for (const step of ['Termin und Ort', 'Kunde', 'Shooting-Art']) {
      await press(page.getByTestId('briefing-back'), testInfo);
      await expect(heading(page)).toHaveText(step);
    }
    await chooseShootType(page, testInfo, type);
    await next(page, testInfo, 'Kunde');
    await next(page, testInfo, 'Termin und Ort');
    await next(page, testInfo, 'Details');

    await expect(field(page, name)).toHaveValue(typeValue(type, name));
  });

  test('shows the fields of the customer kind', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');

    await press(page.getByTestId('briefing-customer-kind-existing'), testInfo);
    await expect(page.getByTestId('briefing-customer-search')).toBeVisible();
    await expect(page.getByTestId('briefing-customer-option').first()).toBeVisible();
    await expect(field(page, 'customer-name')).toHaveCount(0);

    await press(page.getByTestId('briefing-customer-kind-new'), testInfo);
    await expect(page.getByTestId('briefing-customer-search')).toHaveCount(0);
    await expect(field(page, 'customer-name')).toBeVisible();
    await expect(field(page, 'customer-email')).toBeVisible();
    await expect(field(page, 'customer-phone')).toBeVisible();
  });

  test('shows the error summary and moves focus to a field from its link', async ({
    page,
  }, testInfo) => {
    await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada Beispiel');
    await next(page, testInfo, 'Termin und Ort');
    await field(page, 'shootAt').fill('2026-07-04T14:30');
    await field(page, 'location').fill('Hamburg');
    await field(page, 'durationMinutes').fill('10');

    await press(page.getByTestId('briefing-next'), testInfo);

    const summary = page.getByTestId('briefing-error-summary');
    await expect(summary).toBeFocused();
    await expect(heading(page)).toHaveText('Termin und Ort');
    await expect(summary.getByRole('heading')).toHaveText('Bitte prüfen Sie 2 Angaben');
    const links = summary.getByTestId('briefing-error-summary-link');
    await expect(links).toHaveText(['Titel: Bitte ausfüllen.', 'Dauer: Mindestens 15 Minuten.']);
    for (const [name, description] of [
      ['title', /Bitte ausfüllen\./],
      ['durationMinutes', /Mindestens 15 Minuten\./],
    ] as const) {
      await expect(field(page, name)).toHaveAttribute('aria-invalid', 'true');
      await expect(field(page, name)).toHaveAccessibleDescription(description);
    }

    await press(links.nth(1), testInfo);
    await expect(field(page, 'durationMinutes')).toBeFocused();
    await field(page, 'title').fill('Bewerbung');
    await expect(page.getByTestId('briefing-field-error-title')).toHaveCount(0);
    await expect(field(page, 'title')).not.toHaveAttribute('aria-invalid', 'true');
    await field(page, 'durationMinutes').fill('60');
    await next(page, testInfo, 'Details');
  });
});

test.describe('saving with latency', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('saves the draft after a pause and resumes it after a reload', async ({
    page,
  }, testInfo) => {
    const type = shootTypeOf(testInfo);
    await openDetails(page, testInfo, type, 'Kurz');
    await fillDetails(page, type);
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    await press(page.getByTestId('briefing-back'), testInfo);
    await expect(heading(page)).toHaveText('Termin und Ort');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    const puts = countDraftPuts(page);

    await field(page, 'title').fill('');
    await field(page, 'title').pressSequentially('Abcdefghij');

    await expect(saveStatus(page)).toHaveText('Wird gespeichert …');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    expect(puts.count()).toBe(1);
    await page.reload();
    await expect(heading(page)).toHaveText('Termin und Ort');
    await expect(field(page, 'title')).toHaveValue('Abcdefghij');
    await expect(field(page, 'shootAt')).toHaveValue('2026-07-04T14:30');
    await next(page, testInfo, 'Details');
    await expect(field(page, 'fee-amountMinor')).toHaveValue('250,50');
    for (const name of TYPE_FIELDS[type] ?? []) {
      await expect(field(page, name)).toHaveValue(typeValue(type, name));
    }
  });

  test('leaves after a pending save without a dialog', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada Wartet');

    await press(navLink(page, 'Aufträge'), testInfo);

    await expect(page).toHaveURL(/\/auftraege$/, { timeout: SAVE_TIMEOUT });
    await expect(page.getByTestId('briefing-leave-dialog')).toHaveCount(0);
    await page.goto(`/briefing/${draftId}`);
    await expect(field(page, 'customer-name')).toHaveValue('Ada Wartet', { timeout: SAVE_TIMEOUT });
  });

  test('shows the loading states', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await page.goto('/briefing');
    await expect(page.getByTestId('briefing-list-loading')).toHaveAttribute('role', 'status');
    await expect(page.getByTestId('briefing-list')).toBeVisible({ timeout: SAVE_TIMEOUT });

    await page.goto(`/briefing/${draftId}`);

    await expect(page.getByTestId('briefing-loading')).toHaveAttribute('role', 'status');
    await expect(page.getByTestId('briefing-form')).toBeVisible({ timeout: SAVE_TIMEOUT });
  });

  test('submits with a busy button', async ({ page }, testInfo) => {
    await openDetails(page, testInfo, 'PORTRAIT', 'Langsam');
    await fillDetails(page, 'PORTRAIT');
    await next(page, testInfo, 'Prüfen');
    const submit = page.getByTestId('briefing-submit');

    await press(submit, testInfo);

    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute('aria-busy', 'true');
    await expect(page).toHaveURL(/\/auftraege\/[0-9a-f-]{36}$/, { timeout: SAVE_TIMEOUT });
  });
});

test.describe('errors of the network', () => {
  test('shows a failed save and saves again after the error rate is zero', async ({
    page,
  }, testInfo) => {
    await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada');
    await next(page, testInfo, 'Termin und Ort');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    await setErrorRate(page, testInfo, '100');

    await field(page, 'title').fill('Fehlerfall');

    await expect(saveStatus(page)).toHaveText('Nicht gespeichert', { timeout: SAVE_TIMEOUT });
    const retry = page.getByTestId('briefing-save-retry');
    await expect(retry).toBeVisible();
    const puts = countDraftPuts(page);
    await press(retry, testInfo);
    await expect.poll(puts.count).toBeGreaterThan(0);
    await expect(saveStatus(page)).toHaveText('Nicht gespeichert', { timeout: SAVE_TIMEOUT });

    await press(navLink(page, 'Dashboard'), testInfo);
    await press(page.getByTestId('briefing-leave-confirm'), testInfo);
    await page.getByTestId('widget-network-simulator-error-rate').selectOption('0');
    await expect(page.getByTestId('widget-network-simulator-error-rate')).toHaveValue('0');
    await page.goBack();
    await expect(page.getByTestId('briefing-form')).toBeVisible();
    await field(page, 'title').fill('Fehlerfall');

    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    await page.reload();
    await expect(field(page, 'title')).toHaveValue('Fehlerfall');
  });

  test('asks before leaving after a failed save', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    await setErrorRate(page, testInfo, '100');
    await chooseNewCustomer(page, testInfo, 'Ada Bleibt');
    await expect(saveStatus(page)).toHaveText('Nicht gespeichert', { timeout: SAVE_TIMEOUT });

    await press(navLink(page, 'Aufträge'), testInfo);

    const dialog = page.getByTestId('briefing-leave-dialog');
    await expect(dialog).toBeVisible();
    await press(page.getByTestId('briefing-leave-stay'), testInfo);
    await expect(dialog).toBeHidden();
    await expect(field(page, 'customer-name')).toHaveValue('Ada Bleibt');
    await expect(page).toHaveURL(DRAFT_PATH);

    await press(navLink(page, 'Aufträge'), testInfo);
    await press(page.getByTestId('briefing-leave-confirm'), testInfo);

    await expect(page).toHaveURL(/\/auftraege$/);
  });

  test('warns before unload only with unsaved changes', async ({ context, page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
    expect(dialogs).toEqual([]);

    const second = await context.newPage();
    await second.goto(`/briefing/${draftId}`);
    await expect(second.getByTestId('briefing-form')).toBeVisible();
    await setErrorRate(second, testInfo, '100');
    await press(second.getByTestId('briefing-shoot-type-WEDDING'), testInfo);
    await expect(saveStatus(second)).toHaveText('Nicht gespeichert', { timeout: SAVE_TIMEOUT });
    const beforeUnload = second.waitForEvent('dialog');

    await second.close({ runBeforeUnload: true });

    const dialog = await beforeUnload;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.accept();
  });
});

test.describe('second tab', () => {
  test('updates the draft in a second tab', async ({ context, page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await next(page, testInfo, 'Kunde');
    await chooseNewCustomer(page, testInfo, 'Ada');
    await next(page, testInfo, 'Termin und Ort');
    await expect(saveStatus(page)).toHaveText('Gespeichert', { timeout: SAVE_TIMEOUT });
    const second = await context.newPage();
    await second.goto(`/briefing/${draftId}`);
    await expect(heading(second)).toHaveText('Termin und Ort');

    await field(page, 'title').fill('Aus dem ersten Tab');

    await expect(field(second, 'title')).toHaveValue('Aus dem ersten Tab', { timeout: 3000 });
  });

  test('shows a removed draft as gone in a second tab', async ({ context, page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    const second = await context.newPage();
    await second.goto(`/briefing/${draftId}`);
    await expect(second.getByTestId('briefing-form')).toBeVisible();

    await press(navLink(page, 'Briefing'), testInfo);
    const item = page.locator(`[data-testid="briefing-draft-item"][data-draft-id="${draftId}"]`);
    await press(item.getByTestId('briefing-draft-remove'), testInfo);
    await expect(item).toHaveCount(0);

    const gone = second.getByTestId('briefing-gone');
    await expect(gone).toContainText('Dieser Entwurf wurde abgeschickt oder entfernt.', {
      timeout: 3000,
    });
    await expect(gone.getByRole('link')).toHaveAttribute('href', '/briefing');
  });
});

test.describe('submit', () => {
  test('submits a wedding with an existing customer', async ({ page }, testInfo) => {
    const draftId = await newDraft(page, testInfo);
    await chooseShootType(page, testInfo, 'WEDDING');
    await next(page, testInfo, 'Kunde');
    const customerName = await chooseExistingCustomer(page, testInfo);
    await next(page, testInfo, 'Termin und Ort');
    await fillSchedule(page, 'Hochzeit Beispiel');
    await next(page, testInfo, 'Details');
    await fillDetails(page, 'WEDDING');
    await next(page, testInfo, 'Prüfen');
    await expect(page.getByTestId('briefing-review')).toContainText(customerName);

    await press(page.getByTestId('briefing-submit'), testInfo);

    await expect(page).toHaveURL(/\/auftraege\/[0-9a-f-]{36}$/, { timeout: SAVE_TIMEOUT });
    await expect(page.getByTestId('orders-detail-title')).toHaveText('Hochzeit Beispiel');
    await expect(page.getByTestId('orders-detail-customerName')).toContainText(customerName);
    await expect(toast(page, 'Auftrag angelegt.')).toBeVisible();
    await page.goto('/briefing');
    await expect(page.getByTestId('briefing-list-empty')).toBeVisible();
    await expect(page.locator(`[data-draft-id="${draftId}"]`)).toHaveCount(0);
  });

  test('submits a portrait with a new customer', async ({ page }, testInfo) => {
    await openDetails(page, testInfo, 'PORTRAIT', 'Bewerbung Neu');
    await fillDetails(page, 'PORTRAIT');
    await next(page, testInfo, 'Prüfen');

    await press(page.getByTestId('briefing-submit'), testInfo);

    await expect(page).toHaveURL(/\/auftraege\/[0-9a-f-]{36}$/, { timeout: SAVE_TIMEOUT });
    await expect(page.getByTestId('orders-detail-title')).toHaveText('Bewerbung Neu');
    await expect(page.getByTestId('orders-detail-customerName')).toContainText('Ada Beispiel');
    await expect(toast(page, 'Auftrag angelegt.')).toBeVisible();
  });
});

test.describe('states', () => {
  test('shows not found for an unknown draft', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/api/briefing-drafts/')) {
        requests.push(path);
      }
    });

    await page.goto('/briefing/abc');
    await expect(page.getByTestId('briefing-not-found')).toBeVisible();
    expect(requests).toEqual([]);
    await expect(page.getByTestId('briefing-not-found').getByRole('link')).toHaveAttribute(
      'href',
      '/briefing',
    );

    await page.goto(`/briefing/${unknownDraftId()}`);
    await expect(page.getByTestId('briefing-not-found')).toBeVisible();
    expect(requests).toHaveLength(1);
  });
});

test.describe('operation', () => {
  test('sizes the controls for the pointer of the device', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    await expectTargetSizes(page, testInfo);
    await chooseShootType(page, testInfo, 'EVENT');
    await next(page, testInfo, 'Kunde');
    await press(page.getByTestId('briefing-customer-kind-existing'), testInfo);
    await expect(page.getByTestId('briefing-customer-option').first()).toBeVisible();
    await expectTargetSizes(page, testInfo);
    await expectNoHorizontalScroll(page);
    await chooseNewCustomer(page, testInfo, 'Ada');
    await expect(field(page, 'customer-email')).toHaveAttribute('inputmode', 'email');
    await expect(field(page, 'customer-phone')).toHaveAttribute('inputmode', 'tel');
    await next(page, testInfo, 'Termin und Ort');
    await expect(field(page, 'durationMinutes')).toHaveAttribute('inputmode', 'numeric');
    await expectTargetSizes(page, testInfo);
    await fillSchedule(page, 'Sommerfest');
    await next(page, testInfo, 'Details');
    await expect(field(page, 'fee-amountMinor')).toHaveAttribute('inputmode', 'decimal');
    await expect(field(page, 'attendeeCount')).toHaveAttribute('inputmode', 'numeric');
    await expectTargetSizes(page, testInfo);
    await expectNoHorizontalScroll(page);
    await fillDetails(page, 'EVENT');
    await next(page, testInfo, 'Prüfen');
    await expectTargetSizes(page, testInfo);
    await expectNoHorizontalScroll(page);
  });

  test('completes a briefing with the keyboard only', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    const keyboard = page.keyboard;
    const tabTo = async (target: Locator) => {
      for (let step = 0; step < 40; step += 1) {
        if (await target.evaluate((element) => element === document.activeElement)) {
          return;
        }
        await keyboard.press('Tab');
      }
      throw new Error('The control was not reached with the Tab key.');
    };

    await tabTo(page.getByTestId('briefing-shoot-type-PORTRAIT').locator('input'));
    await keyboard.press('ArrowRight');
    await expect(page.getByTestId('briefing-shoot-type-WEDDING').locator('input')).toBeChecked();
    await expect(page.getByTestId('briefing-shoot-type-WEDDING').locator('input')).toBeFocused();
    await tabTo(page.getByTestId('briefing-next'));
    await keyboard.press('Space');
    await expect(heading(page)).toHaveText('Kunde');

    await tabTo(page.getByTestId('briefing-customer-kind-existing').locator('input'));
    await keyboard.press('ArrowRight');
    await expect(page.getByTestId('briefing-customer-kind-new').locator('input')).toBeChecked();
    await keyboard.press('Tab');
    await expect(field(page, 'customer-name')).toBeFocused();
    await keyboard.type('Ada Tastatur');
    await keyboard.press('Enter');
    await expect(heading(page)).toHaveText('Termin und Ort');

    await tabTo(field(page, 'title'));
    await keyboard.type('Nur Tastatur');
    await tabTo(field(page, 'shootAt'));
    await field(page, 'shootAt').fill('2026-07-04T14:30');
    await tabTo(field(page, 'durationMinutes'));
    await keyboard.type('120');
    await tabTo(field(page, 'location'));
    await keyboard.type('Hamburg');
    await keyboard.press('Enter');
    await expect(heading(page)).toHaveText('Details');

    await tabTo(field(page, 'guestCount'));
    await keyboard.type('80');
    await tabTo(field(page, 'fee-amountMinor'));
    await keyboard.type('1500');
    await keyboard.press('Enter');
    await expect(heading(page)).toHaveText('Prüfen');

    await tabTo(page.getByTestId('briefing-submit'));
    const outline = await page
      .getByTestId('briefing-submit')
      .evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).not.toBe('none');
    await keyboard.press('Enter');

    await expect(page).toHaveURL(/\/auftraege\/[0-9a-f-]{36}$/, { timeout: SAVE_TIMEOUT });
    await expect(page.getByTestId('orders-detail-title')).toHaveText('Nur Tastatur');
  });

  test('does not scroll the page horizontally', async ({ page }, testInfo) => {
    await page.goto('/briefing');
    await expect(page.getByTestId('briefing-list-empty')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await openDetails(page, testInfo, 'EVENT', 'Ein sehr langer Titel '.repeat(5).trim());
    await expectNoHorizontalScroll(page);
    await press(navLink(page, 'Briefing'), testInfo);
    await expect(page.getByTestId('briefing-draft-item')).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test('shows the form in english', async ({ page }, testInfo) => {
    await newDraft(page, testInfo);
    await page.getByTestId('shell-language').selectOption('en');

    await expect(heading(page)).toHaveText('Shoot type');
    await expect(saveStatus(page)).toHaveText('Saved');
    if (isPhone(testInfo)) {
      await expect(page.getByTestId('briefing-step-compact')).toHaveText('Step 1 of 5: Shoot type');
    } else {
      await expect(page.getByTestId('briefing-step')).toHaveText([
        '1Shoot type',
        '2Customer',
        '3Date and place',
        '4Details',
        '5Review',
      ]);
    }
    await press(page.getByTestId('briefing-next'), testInfo);
    const summary = page.getByTestId('briefing-error-summary');
    await expect(summary.getByRole('heading')).toHaveText('Please check 1 entry');
    await expect(summary.getByTestId('briefing-error-summary-link')).toHaveText(
      'Shoot type: Please choose.',
    );
    await chooseShootType(page, testInfo, 'PORTRAIT');
    await expect(saveStatus(page)).toHaveText(/^(Saving …|Saved)$/);
  });
});

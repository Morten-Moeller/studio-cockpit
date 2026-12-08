import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];

const LOAD_TIMEOUT = 20_000;

const NARROW_CARD_REM = 28;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

function card(page: Page): Locator {
  return page.getByTestId('dashboard-widget-notes');
}

function items(page: Page): Locator {
  return card(page).getByTestId('widget-notes-item');
}

function newText(page: Page): Locator {
  return card(page).getByTestId('widget-notes-new-text');
}

function addButton(page: Page): Locator {
  return card(page).getByTestId('widget-notes-add');
}

function toast(page: Page, text: string): Locator {
  return page.getByTestId('ui-toast').filter({ hasText: text });
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/dashboard');
  await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
}

async function press(locator: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

async function submitNewNote(page: Page, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await addButton(page).tap();
  } else {
    await newText(page).press('Enter');
  }
}

async function submitEdit(item: Locator, testInfo: TestInfo): Promise<void> {
  if (isTouch(testInfo)) {
    await item.getByTestId('widget-notes-save').tap();
  } else {
    await item.getByTestId('widget-notes-edit-text').press('Enter');
  }
}

async function readTexts(page: Page): Promise<string[]> {
  return card(page).getByTestId('widget-notes-text').allTextContents();
}

async function readNoteId(item: Locator): Promise<string> {
  const id = await item.getAttribute('data-note-id');
  if (id === null) {
    throw new Error('The note item has no data-note-id.');
  }
  return id;
}

function noteItem(page: Page, noteId: string): Locator {
  return card(page).locator(`[data-testid="widget-notes-item"][data-note-id="${noteId}"]`);
}

function waitForWrite(page: Page, method: 'PUT' | 'DELETE'): Promise<unknown> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname.startsWith('/api/notes/'),
  );
}

async function readStoredTexts(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const response = await fetch('/api/notes?sort=CREATED_AT&direction=DESC&pageSize=100');
    const body = (await response.json()) as { items: { text: string }[] };
    return body.items.map((note) => note.text);
  });
}

async function watchTexts(page: Page): Promise<void> {
  await card(page).evaluate((element) => {
    const history: string[][] = [];
    const record = () => {
      history.push(
        [...element.querySelectorAll('[data-testid="widget-notes-text"]')].map(
          (text) => text.textContent ?? '',
        ),
      );
    };
    record();
    new MutationObserver(record).observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    Object.assign(window, { notesHistory: history });
  });
}

async function readHistory(page: Page): Promise<string[][]> {
  return page.evaluate(() => (window as unknown as { notesHistory: string[][] }).notesHistory);
}

async function hasNoHorizontalOverflow(locator: Locator): Promise<boolean> {
  return locator.evaluate((element) => element.scrollWidth <= element.clientWidth);
}

async function box(locator: Locator): Promise<Box> {
  const result = await locator.boundingBox();
  if (result === null) {
    throw new Error('The element has no box.');
  }
  return result;
}

async function setErrorRate(page: Page, value: string): Promise<void> {
  const errorRate = page.getByTestId('widget-network-simulator-error-rate');
  await errorRate.selectOption(value);
  await expect(errorRate).toHaveValue(value);
}

async function setOffline(page: Page, testInfo: TestInfo, offline: boolean): Promise<void> {
  const control = page.getByTestId('widget-network-simulator-offline');
  if ((await control.getAttribute('aria-checked')) !== String(offline)) {
    await press(control, testInfo);
  }
  await expect(control).toHaveAttribute('aria-checked', String(offline));
}

test('shows the notes of the example data in the dashboard', async ({ page }) => {
  await openDashboard(page);
  const panel = card(page).getByTestId('widget-notes-panel');

  await expect(panel).toBeVisible();
  await expect(newText(page)).toHaveAccessibleName('Neue Notiz');
  await expect(addButton(page)).toHaveText('Hinzufügen');
  await expect(items(page)).toHaveCount(5);
  expect(await readTexts(page)).toEqual(await readStoredTexts(page));
  await expect(page.getByTestId('dashboard-widget-error')).toHaveCount(0);
});

test.describe('with latency', () => {
  test.use({ network: { latencyMs: 1500 } });

  test('adds a note before the server answers', async ({ page }, testInfo) => {
    await openDashboard(page);
    await newText(page).fill('Akkus laden');
    const saved = waitForWrite(page, 'PUT');

    await submitNewNote(page, testInfo);

    await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText('Akkus laden', {
      timeout: 500,
    });
    await expect(newText(page)).toHaveValue('');
    await expect(newText(page)).toBeFocused();
    await saved;
    await page.reload();
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
    await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText('Akkus laden');
  });

  test('adds a line break without saving', async ({ page }) => {
    await openDashboard(page);
    await newText(page).fill('Zeile 1');

    await newText(page).press('Shift+Enter');
    await newText(page).pressSequentially('Zeile 2');

    await expect(newText(page)).toHaveValue('Zeile 1\nZeile 2');
    await expect(items(page)).toHaveCount(5);
  });

  test('edits a note in place before the server answers', async ({ page }, testInfo) => {
    await openDashboard(page);
    const first = items(page).first();
    const noteId = await readNoteId(first);
    const before = await first.getByTestId('widget-notes-text').textContent();
    const item = noteItem(page, noteId);

    await press(item.getByTestId('widget-notes-edit'), testInfo);

    const field = item.getByTestId('widget-notes-edit-text');
    await expect(field).toHaveValue(before ?? '');
    await expect(field).toBeFocused();
    expect(
      await field.evaluate(
        (element: HTMLTextAreaElement) =>
          element.selectionStart === element.value.length &&
          element.selectionEnd === element.value.length,
      ),
    ).toBe(true);
    await expect(item.getByTestId('widget-notes-save')).toBeVisible();
    await expect(item.getByTestId('widget-notes-cancel')).toBeVisible();
    await field.fill('Neuer Text');
    const saved = waitForWrite(page, 'PUT');
    await submitEdit(item, testInfo);

    await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText('Neuer Text', {
      timeout: 500,
    });
    await expect(item.getByTestId('widget-notes-edit')).toBeFocused();
    await saved;
    await page.reload();
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
    await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText('Neuer Text');
  });

  test('keeps at most one note in edit mode', async ({ page }, testInfo) => {
    await openDashboard(page);

    await press(items(page).nth(0).getByTestId('widget-notes-edit'), testInfo);
    await press(items(page).nth(1).getByTestId('widget-notes-edit'), testInfo);

    await expect(card(page).getByTestId('widget-notes-edit-text')).toHaveCount(1);
    await expect(items(page).nth(1).getByTestId('widget-notes-edit-text')).toBeVisible();
  });

  test('cancels editing with escape and with the cancel button', async ({ page }, testInfo) => {
    await openDashboard(page);
    const noteId = await readNoteId(items(page).first());
    const item = noteItem(page, noteId);
    const before = await readTexts(page);

    await press(item.getByTestId('widget-notes-edit'), testInfo);
    await item.getByTestId('widget-notes-edit-text').fill('Verworfen');
    await item.getByTestId('widget-notes-edit-text').press('Escape');

    await expect(item.getByTestId('widget-notes-edit-text')).toHaveCount(0);
    await expect(item.getByTestId('widget-notes-edit')).toBeFocused();
    expect(await readTexts(page)).toEqual(before);

    await press(item.getByTestId('widget-notes-edit'), testInfo);
    await item.getByTestId('widget-notes-edit-text').fill('Verworfen');
    await press(item.getByTestId('widget-notes-cancel'), testInfo);

    await expect(item.getByTestId('widget-notes-edit-text')).toHaveCount(0);
    await expect(item.getByTestId('widget-notes-edit')).toBeFocused();
    expect(await readTexts(page)).toEqual(before);
  });

  test('shows the loading state during the latency', async ({ page }) => {
    await page.goto('/dashboard');

    const loading = card(page).getByTestId('widget-notes-loading');
    await expect(loading).toBeVisible({ timeout: LOAD_TIMEOUT });
    await expect(loading).toHaveAttribute('role', 'status');
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
  });
});

test.describe('without notes', () => {
  test.use({ demoState: 'empty' });

  test('shows the empty state without notes', async ({ page }) => {
    await page.goto('/dashboard');

    const empty = card(page).getByTestId('widget-notes-empty');
    await expect(empty).toBeVisible({ timeout: LOAD_TIMEOUT });
    await expect(empty).toContainText('Noch keine Notizen');
    await expect(newText(page)).toBeVisible();
  });
});

test('removes a note without a dialog and restores it with undo', async ({ page }, testInfo) => {
  await openDashboard(page);
  const second = items(page).nth(1);
  const noteId = await readNoteId(second);
  const text = (await second.getByTestId('widget-notes-text').textContent()) ?? '';
  const remove = noteItem(page, noteId).getByTestId('widget-notes-remove');
  await expect(remove).toHaveAccessibleName(/^Notiz entfernen: /);
  const removed = waitForWrite(page, 'DELETE');

  await press(remove, testInfo);

  await expect(noteItem(page, noteId)).toHaveCount(0);
  await expect(page.getByTestId('ui-dialog')).toHaveCount(0);
  const message = toast(page, 'Notiz entfernt.');
  await expect(message).toBeVisible();
  await removed;
  const restored = waitForWrite(page, 'PUT');
  await press(message.getByTestId('ui-toast-undo'), testInfo);

  await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText(text);
  await restored;
  await page.reload();
  await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText(text);
  await expect(items(page)).toHaveCount(5);
});

test('keeps a removed note removed after a reload', async ({ page }, testInfo) => {
  await openDashboard(page);
  const noteId = await readNoteId(items(page).nth(2));
  const removed = waitForWrite(page, 'DELETE');

  await press(noteItem(page, noteId).getByTestId('widget-notes-remove'), testInfo);
  await removed;
  await page.reload();

  await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
    timeout: LOAD_TIMEOUT,
  });
  await expect(items(page)).toHaveCount(4);
  await expect(noteItem(page, noteId)).toHaveCount(0);
});

test('limits the text to five hundred characters', async ({ page }, testInfo) => {
  await openDashboard(page);
  const counter = card(page).getByTestId('widget-notes-panel').getByTestId('widget-notes-counter');

  await expect(newText(page)).toHaveAttribute('maxlength', '500');
  await expect(counter.first()).toHaveText('0 / 500');
  await newText(page).fill('x'.repeat(501));

  await expect(newText(page)).toHaveValue('x'.repeat(500));
  await expect(counter.first()).toHaveText('500 / 500');

  const item = items(page).first();
  await press(item.getByTestId('widget-notes-edit'), testInfo);
  await expect(item.getByTestId('widget-notes-edit-text')).toHaveAttribute('maxlength', '500');
});

test('disables saving for blank text', async ({ page }, testInfo) => {
  await openDashboard(page);

  await expect(addButton(page)).toBeDisabled();
  await newText(page).fill('   ');
  await expect(addButton(page)).toBeDisabled();
  await newText(page).press('Enter');
  await expect(items(page)).toHaveCount(5);

  const item = items(page).first();
  await press(item.getByTestId('widget-notes-edit'), testInfo);
  await item.getByTestId('widget-notes-edit-text').fill('  ');
  await expect(item.getByTestId('widget-notes-save')).toBeDisabled();
  await item.getByTestId('widget-notes-edit-text').press('Enter');
  await expect(item.getByTestId('widget-notes-edit-text')).toBeVisible();
});

test('wraps long words inside the card', async ({ page }, testInfo) => {
  await openDashboard(page);
  const longWord = 'x'.repeat(500);

  await newText(page).fill(longWord);
  await submitNewNote(page, testInfo);
  await expect(items(page).first().getByTestId('widget-notes-text')).toHaveText(longWord);
  await newText(page).fill('Zeile 1');
  await newText(page).press('Shift+Enter');
  await newText(page).pressSequentially('Zeile 2');
  await submitNewNote(page, testInfo);

  const multiline = items(page).first().getByTestId('widget-notes-text');
  await expect(multiline).toHaveCSS('white-space', 'pre-wrap');
  await expect
    .poll(() => multiline.evaluate((element: HTMLElement) => element.innerText))
    .toBe('Zeile 1\nZeile 2');
  const panel = card(page).getByTestId('widget-notes-panel');
  expect(await hasNoHorizontalOverflow(panel.locator('xpath=..'))).toBe(true);
  expect(await hasNoHorizontalOverflow(panel)).toBe(true);
  expect(await hasNoHorizontalOverflow(card(page))).toBe(true);
});

test.describe('rollback', () => {
  test('rolls back a new note at an error rate of one hundred percent', async ({
    page,
  }, testInfo) => {
    await openDashboard(page);
    const before = await readTexts(page);
    await setErrorRate(page, '100');
    await watchTexts(page);

    await newText(page).fill('Wird nicht gespeichert');
    await submitNewNote(page, testInfo);

    await expect(toast(page, 'Die Notiz wurde nicht gespeichert.')).toBeVisible();
    await expect(newText(page)).toHaveValue('Wird nicht gespeichert');
    await expect.poll(() => readTexts(page)).toEqual(before);
    expect((await readHistory(page)).some((texts) => texts[0] === 'Wird nicht gespeichert')).toBe(
      true,
    );
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible();
    await expect(card(page).getByTestId('widget-notes-error')).toHaveCount(0);

    await setErrorRate(page, '0');
    await page.reload();
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
    expect(await readTexts(page)).toEqual(before);
  });

  test('rolls back a removed note at an error rate of one hundred percent', async ({
    page,
  }, testInfo) => {
    await openDashboard(page);
    const before = await readTexts(page);
    const noteId = await readNoteId(items(page).nth(1));
    await setErrorRate(page, '100');
    await watchTexts(page);

    await press(noteItem(page, noteId).getByTestId('widget-notes-remove'), testInfo);

    await expect(toast(page, 'Die Notiz wurde nicht entfernt.')).toBeVisible();
    await expect.poll(() => readTexts(page)).toEqual(before);
    await expect(items(page).nth(1)).toHaveAttribute('data-note-id', noteId);
    expect((await readHistory(page)).some((texts) => texts.length === before.length - 1)).toBe(
      true,
    );
    await expect(card(page).getByTestId('widget-notes-error')).toHaveCount(0);

    await setErrorRate(page, '0');
    await page.reload();
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
    expect(await readTexts(page)).toEqual(before);
  });

  test('rolls back an edit while offline', async ({ page }, testInfo) => {
    await openDashboard(page);
    const before = await readTexts(page);
    const noteId = await readNoteId(items(page).first());
    const item = noteItem(page, noteId);
    await setOffline(page, testInfo, true);
    await watchTexts(page);

    await press(item.getByTestId('widget-notes-edit'), testInfo);
    await item.getByTestId('widget-notes-edit-text').fill('Offline geändert');
    await submitEdit(item, testInfo);

    await expect(toast(page, 'Die Notiz wurde nicht gespeichert.')).toBeVisible();
    await expect.poll(() => readTexts(page)).toEqual(before);
    expect((await readHistory(page)).some((texts) => texts[0] === 'Offline geändert')).toBe(true);
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible();
    await expect(card(page).getByTestId('widget-notes-error')).toHaveCount(0);

    await setOffline(page, testInfo, false);
    await page.reload();
    await expect(card(page).getByTestId('widget-notes-list')).toBeVisible({
      timeout: LOAD_TIMEOUT,
    });
    expect(await readTexts(page)).toEqual(before);
  });
});

test('places the actions by the width of the card', async ({ page }) => {
  await openDashboard(page);
  const item = items(page).first();
  const text = await box(item.getByTestId('widget-notes-text'));
  const edit = await box(item.getByTestId('widget-notes-edit'));
  const remove = await box(item.getByTestId('widget-notes-remove'));
  const narrowLimit = await card(page).evaluate(
    (element, rem) =>
      rem * Number.parseFloat(getComputedStyle(document.documentElement).fontSize) >
      element.clientWidth,
    NARROW_CARD_REM,
  );

  if (narrowLimit) {
    expect(edit.y).toBeGreaterThanOrEqual(text.y + text.height - 1);
    expect(remove.y).toBeGreaterThanOrEqual(text.y + text.height - 1);
  } else {
    expect(edit.x).toBeGreaterThanOrEqual(text.x + text.width - 1);
    expect(edit.y).toBeLessThan(text.y + text.height);
    expect(remove.x).toBeGreaterThan(edit.x);
    expect(Math.abs(remove.y - edit.y)).toBeLessThan(1);
  }
});

test('does not scroll the page horizontally', async ({ page }) => {
  await openDashboard(page);

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
  expect(await hasNoHorizontalOverflow(card(page))).toBe(true);
});

test('sizes the controls for the pointer of the device', async ({ page }, testInfo) => {
  await openDashboard(page);
  const minimum = isTouch(testInfo) ? 44 : 24;
  const item = items(page).first();
  const controls = [
    newText(page),
    addButton(page),
    item.getByTestId('widget-notes-edit'),
    item.getByTestId('widget-notes-remove'),
  ];
  for (const control of controls) {
    const size = await box(control);
    expect(size.width).toBeGreaterThanOrEqual(minimum);
    expect(size.height).toBeGreaterThanOrEqual(minimum);
  }

  await press(item.getByTestId('widget-notes-edit'), testInfo);
  for (const control of [
    item.getByTestId('widget-notes-edit-text'),
    item.getByTestId('widget-notes-save'),
    item.getByTestId('widget-notes-cancel'),
  ]) {
    const size = await box(control);
    expect(size.width).toBeGreaterThanOrEqual(minimum);
    expect(size.height).toBeGreaterThanOrEqual(minimum);
  }
});

test('reaches every control with the tab key in reading order', async ({ page }) => {
  await openDashboard(page);
  const first = items(page).nth(0);
  const second = items(page).nth(1);
  const order = [
    addButton(page),
    first.getByTestId('widget-notes-edit'),
    first.getByTestId('widget-notes-remove'),
    second.getByTestId('widget-notes-edit'),
    second.getByTestId('widget-notes-remove'),
  ];
  for (const control of order) {
    await expect(control).toBeVisible();
  }
  await expect(first.getByTestId('widget-notes-edit')).toHaveAccessibleName(
    /^Notiz bearbeiten: .+/,
  );
  await expect(first.getByTestId('widget-notes-remove')).toHaveAccessibleName(
    /^Notiz entfernen: .+/,
  );

  await newText(page).focus();
  for (const control of order) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS('outline-style', 'solid');
  }
});

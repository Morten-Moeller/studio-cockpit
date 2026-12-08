import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

export const AXE_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
  'best-practice',
] as const;

export const TOUCH_PROJECTS = ['phone', 'tablet-portrait', 'tablet-landscape'];

export const TOUCH_TARGET = 44;
export const MOUSE_TARGET = 24;

const FOCUS_STEPS = 60;

export interface TargetFinding {
  control: string;
  width: number;
  height: number;
}

export interface FocusFinding {
  control: string;
  reason: 'no-indicator' | 'under-navigation';
}

export function isTouch(testInfo: TestInfo): boolean {
  return TOUCH_PROJECTS.includes(testInfo.project.name);
}

export function targetMinimum(testInfo: TestInfo): number {
  return isTouch(testInfo) ? TOUCH_TARGET : MOUSE_TARGET;
}

async function waitForTimedAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          !(animation.timeline instanceof DocumentTimeline) ||
          animation.effect?.getComputedTiming().endTime === Infinity,
      ),
  );
}

export async function expectNoAxeFindings(page: Page, view: string): Promise<void> {
  await waitForTimedAnimations(page);
  const results = await new AxeBuilder({ page }).withTags([...AXE_TAGS]).analyze();
  for (const result of results.incomplete) {
    test.info().annotations.push({
      type: 'axe incomplete',
      description: `${view}: ${result.id} ${result.nodes.map((node) => node.target.join(' ')).join(', ')}`,
    });
  }
  const findings = results.violations.flatMap((violation) =>
    violation.nodes.map((node) =>
      `${view}: ${violation.id} ${node.target.join(' ')} ${node.failureSummary ?? ''}`.trim(),
    ),
  );
  expect(findings, `axe findings on ${view}`).toEqual([]);
}

export function measureTargets(page: Page, minimum: number): Promise<TargetFinding[]> {
  return page.evaluate((size) => {
    const selector = [
      'a[href]',
      'button',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      'summary',
      '[role="button"]',
      '[role="link"]',
      '[role="checkbox"]',
      '[role="radio"]',
      '[role="switch"]',
      '[role="tab"]',
      '[role="menuitem"]',
      '[role="menuitemradio"]',
      '[role="option"]',
      '[role="slider"]',
      '[role="combobox"]',
    ].join(',');
    function describe(element: Element): string {
      const testId = element.getAttribute('data-testid');
      if (testId !== null) {
        return testId;
      }
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '';
      return `${element.tagName.toLowerCase()} "${name.slice(0, 40)}"`;
    }
    function isHidden(element: Element): boolean {
      if (element.closest('.visually-hidden, [inert], [aria-hidden="true"]') !== null) {
        return true;
      }
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') {
        return true;
      }
      const rect = element.getBoundingClientRect();
      return rect.width === 0 || rect.height === 0;
    }
    function measured(element: Element): Element {
      const type = element.getAttribute('type');
      if (element instanceof HTMLInputElement && (type === 'radio' || type === 'checkbox')) {
        return element.closest('label') ?? element;
      }
      return element;
    }
    const findings: { control: string; width: number; height: number }[] = [];
    for (const element of document.querySelectorAll(selector)) {
      if (isHidden(element)) {
        continue;
      }
      const rect = measured(element).getBoundingClientRect();
      if (rect.width + 0.5 < size || rect.height + 0.5 < size) {
        findings.push({
          control: describe(element),
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }
    return findings;
  }, minimum);
}

export async function walkFocus(page: Page): Promise<FocusFinding[]> {
  const findings: FocusFinding[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < FOCUS_STEPS; step += 1) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      if (element === null || element === document.body || !element.matches(':focus')) {
        return null;
      }
      const testId = element.getAttribute('data-testid');
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '';
      const control = testId ?? `${element.tagName.toLowerCase()} "${name.slice(0, 40)}"`;
      function hasIndicator(node: Element): boolean {
        const style = getComputedStyle(node);
        const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
        return hasOutline || style.boxShadow !== 'none';
      }
      const navigation = document.querySelector('[data-testid="shell-navigation"]');
      const rect = element.getBoundingClientRect();
      const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      const isUnderNavigation =
        navigation !== null &&
        !navigation.contains(element) &&
        top !== null &&
        navigation.contains(top);
      return { control, hasIndicator: hasIndicator(element), isUnderNavigation };
    });
    if (stop === null) {
      continue;
    }
    if (!stop.hasIndicator && !seen.has(`${stop.control} no-indicator`)) {
      seen.add(`${stop.control} no-indicator`);
      findings.push({ control: stop.control, reason: 'no-indicator' });
    }
    if (stop.isUnderNavigation && !seen.has(`${stop.control} under-navigation`)) {
      seen.add(`${stop.control} under-navigation`);
      findings.push({ control: stop.control, reason: 'under-navigation' });
    }
  }
  return findings;
}

export async function failNotesRead(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const href = input instanceof Request ? input.url : String(input);
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      const url = new URL(href, window.location.href);
      if (method.toUpperCase() === 'GET' && url.pathname === '/api/notes') {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return original(input, init);
    };
  });
}

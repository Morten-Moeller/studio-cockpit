import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import type { E2eSetup, E2eSetupKey } from '@studio-cockpit/mock-api/node';

const E2E_SETUP_KEY: E2eSetupKey = 'studio-cockpit.e2e-setup';

interface Profile {
  name: string;
  runs: number;
  isGate: boolean;
  cpuRate: number;
  downloadMbit: number;
  uploadMbit: number;
  latencyMs: number;
}

interface Vitals {
  lcp: number;
  inp: number;
  cls: number;
}

interface Measurement extends Vitals {
  path: string;
  profile: string;
}

interface Scenario {
  path: string;
  ready: (page: Page) => Locator;
  target: (page: Page) => Locator;
  result: (page: Page) => Locator;
}

const PROFILES: Profile[] = [
  {
    name: 'Gate',
    runs: 5,
    isGate: true,
    cpuRate: 4,
    downloadMbit: 9,
    uploadMbit: 1.5,
    latencyMs: 40,
  },
  {
    name: 'Langsames 4G',
    runs: 3,
    isGate: false,
    cpuRate: 4,
    downloadMbit: 1.6,
    uploadMbit: 0.75,
    latencyMs: 150,
  },
];

const LIMITS: Vitals = { lcp: 2500, inp: 200, cls: 0.1 };

const ordersLink = (page: Page) =>
  page.getByTestId('shell-nav-link').filter({ hasText: 'Aufträge' });
const firstOrderLink = (page: Page) => page.getByTestId('orders-row-link').first();

const SCENARIOS: Scenario[] = [
  {
    path: '/',
    ready: (page) => page.getByTestId('start-screen'),
    target: ordersLink,
    result: firstOrderLink,
  },
  {
    path: '/dashboard',
    ready: (page) => page.getByTestId('dashboard-grid'),
    target: ordersLink,
    result: firstOrderLink,
  },
  {
    path: '/auftraege',
    ready: firstOrderLink,
    target: firstOrderLink,
    result: (page) => page.getByTestId('orders-detail'),
  },
];

const measurements: Measurement[] = [];

function bytesPerSecond(mbit: number): number {
  return (mbit * 1024 * 1024) / 8;
}

function median(values: number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function observeWebVitals(): void {
  interface LayoutShift extends PerformanceEntry {
    value: number;
    hadRecentInput: boolean;
  }
  interface EventTiming extends PerformanceEntry {
    interactionId: number;
  }
  const vitals = { lcp: 0, inp: 0, cls: 0 };
  const record = (entries: PerformanceEntryList) => {
    for (const entry of entries) {
      if (entry.entryType === 'largest-contentful-paint') {
        vitals.lcp = entry.startTime;
      } else if (entry.entryType === 'layout-shift') {
        const shift = entry as LayoutShift;
        vitals.cls += shift.hadRecentInput ? 0 : shift.value;
      } else if ((entry as EventTiming).interactionId > 0) {
        vitals.inp = Math.max(vitals.inp, entry.duration);
      }
    }
  };
  const observers = [
    { type: 'largest-contentful-paint' },
    { type: 'layout-shift' },
    { type: 'event', durationThreshold: 16 },
  ].map((options) => {
    const observer = new PerformanceObserver((list) => record(list.getEntries()));
    observer.observe({ ...options, buffered: true });
    return observer;
  });
  Object.assign(window, {
    readWebVitals: () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          setTimeout(() => {
            for (const observer of observers) {
              record(observer.takeRecords());
            }
            resolve(vitals);
          }, 0);
        });
      }),
  });
}

async function measureRun(browser: Browser, scenario: Scenario, profile: Profile): Promise<Vitals> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  try {
    const setup: E2eSetup = {
      id: randomUUID(),
      state: 'example-data',
      network: { latencyMs: 0, errorRatePercent: 0, offline: false },
    };
    await context.addInitScript(
      ([key, value]) => {
        window.localStorage.setItem(key, value);
      },
      [E2E_SETUP_KEY, JSON.stringify(setup)] as const,
    );
    await context.addInitScript(observeWebVitals);
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: profile.cpuRate });
    await session.send('Network.enable');
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: profile.latencyMs,
      downloadThroughput: bytesPerSecond(profile.downloadMbit),
      uploadThroughput: bytesPerSecond(profile.uploadMbit),
    });

    await page.goto(scenario.path);
    await expect(scenario.ready(page)).toBeVisible();
    await scenario.target(page).tap();
    await expect(scenario.result(page)).toBeVisible();

    return await page.evaluate(() =>
      (window as unknown as { readWebVitals: () => Promise<Vitals> }).readWebVitals(),
    );
  } finally {
    await context.close();
  }
}

function formatTable(): string {
  const rows = measurements.map(
    (row) =>
      `| ${row.path} | ${row.profile} | ${Math.round(row.lcp)} | ${Math.round(row.inp)} | ${row.cls.toFixed(3)} |`,
  );
  return [
    `| Seite | Messprofil | LCP (ms) | INP (ms) | CLS |`,
    '|---|---|---:|---:|---:|',
    ...rows,
    '',
    `Median je Seite. Grenzen im Profil „Gate“: LCP < ${LIMITS.lcp} ms, INP < ${LIMITS.inp} ms, CLS < ${LIMITS.cls}. „Langsames 4G“ nur Bericht.`,
  ].join('\n');
}

test.afterAll(() => {
  const table = formatTable();
  process.stdout.write(`\n${table}\n`);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary !== undefined && summary !== '') {
    appendFileSync(summary, `## Core Web Vitals\n\n${table}\n`);
  }
});

for (const scenario of SCENARIOS) {
  test(`keeps the web vitals of ${scenario.path} within the limits`, async ({ browser }) => {
    for (const profile of PROFILES) {
      const runs: Vitals[] = [];
      for (let run = 0; run < profile.runs; run += 1) {
        runs.push(await measureRun(browser, scenario, profile));
      }
      const result: Measurement = {
        path: scenario.path,
        profile: profile.name,
        lcp: median(runs.map((vitals) => vitals.lcp)),
        inp: median(runs.map((vitals) => vitals.inp)),
        cls: median(runs.map((vitals) => vitals.cls)),
      };
      measurements.push(result);

      if (profile.isGate) {
        for (const metric of ['lcp', 'inp', 'cls'] as const) {
          expect
            .soft(
              result[metric],
              `${scenario.path}: ${metric.toUpperCase()} ${result[metric]} reaches the limit ${LIMITS[metric]}`,
            )
            .toBeLessThan(LIMITS[metric]);
        }
      }
    }
  });
}

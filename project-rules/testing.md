---
sources: [apps/web/playwright.config.ts, apps/web/e2e/fixtures.ts, apps/web/e2e/accessibility.ts, packages/mock-api/src/seed/demo-state.ts, packages/mock-api/src/seed/builders.ts, apps/web/vite.config.ts, apps/web/src/test/setup.ts, scripts/free-port.ts, Makefile, package.json, scripts/check-bundle-budget.ts, apps/web/e2e/performance/playwright.config.ts, apps/web/e2e/performance/web-vitals.perf.ts, .github/workflows/performance.yml]
---

# Testing rules

The general rules are in `harness/testing.md` (T1 to T7). ADR 0003 replaces T1.2 (no database in
a container) and T3.5 (no command line command for test data).

## Levels

| Level | Tool | Runs in | Scope (harness/testing.md T1) |
|---|---|---|---|
| unit | Vitest 5 | `make test` | pure calculations and scripts, table-driven |
| integration | Vitest 5 with MSW `setupServer` and `fake-indexeddb` | `make test` | a handler through `fetch`; a component as a user operates it (Testing Library, jsdom) against the handlers of the mock API |
| end-to-end | Playwright 1.65, Chromium | `make e2e`, in CI as `gates (e2e)` (`e2e_in_ci: true`) | user flows in the browser against the production build with the real IndexedDB |
| performance | Playwright 1.65, Chromium, `PerformanceObserver`, CDP | `make perf`, in CI as `performance (web-vitals)` (`.github/workflows/performance.yml`, not in the ruleset) | Core Web Vitals (LCP, INP, CLS) of the production build, ADR 0013 |

## Additions

- File layout: a test is next to the file it tests (`StartScreen.test.tsx`, `status.test.ts`).
  End-to-end specs are in `apps/web/e2e/<feature>.spec.ts`, those of a widget in
  `apps/web/e2e/widget-<widget>.spec.ts`.
- `apps/web/src/test/setup.ts` starts the mock API server for every test file and gives every
  test an empty database. A request without a handler fails the test.
- `apps/web/src/test/setup.ts` sets `globalThis.File` to `File` from `node:buffer` and
  `globalThis.FormData` to the constructor that `new Response(new URLSearchParams()).formData()`
  returns (`FormData` of Node). Reason: `fetch` in Node does not take the `File` and `FormData`
  objects of jsdom as a multipart body; with the classes of Node, `sendForm` sends a real
  `multipart/form-data` that the handlers of the mock API read (Spec 0011). A test therefore
  builds `File` and `FormData` without an import, with the global classes.
- Bundle budget: `make typecheck` runs `scripts/check-bundle-budget.ts` after the production
  build (budgets in `project-rules/frontend.md`, ADR 0013); it fails above a budget.
- Gate change: a higher budget or a softer limit of `make perf` is a gate change with a line
  `Gate-Änderung:` in the pull request.
- A component test renders with its own `QueryClient` (`retry: false`) and its own i18n instance
  (`createI18n('de')`).
- A test replaces a handler with `server.use(...)` only to produce an error response. It does not
  replace own modules (T1.4).
- A component test of a widget that uses `useDemo()` renders inside `DemoProvider` with a real
  `Demo` from `createDemo({ simulator, now })` and `createNetworkSimulator({ random, wait })` of
  `@studio-cockpit/mock-api/node`. A storage error comes from an `IDBFactory` whose `open` fails,
  set as `globalThis.indexedDB` in the test: a double of the browser, not of an own module
  (T1.4).
- Builders (T3.4): `buildCustomer`, `buildOrder` (every shoot type through `shootType`) and
  `buildNote` from `@studio-cockpit/mock-api/node` (`src/seed/builders.ts`). Without arguments
  they return a record that its schema accepts, with a new id per call; the test states only the
  fields it is about.
- Coverage floor: none.
- A criterion that names a screen runs on all five device projects: `phone` (390 × 844, touch),
  `tablet-portrait` (820 × 1180, touch), `tablet-landscape` (1180 × 820, touch), `desktop`
  (1440 × 900, mouse), `wide` (2560 × 1440, mouse).
- End-to-end selectors: `data-testid` (T6.1).

## Areas

| Source path | Unit and integration | End-to-end |
|---|---|---|
| `scripts/` | `scripts/*.test.ts` | none |
| `packages/schema/` | the tests of `packages/mock-api/` | none |
| `packages/mock-api/src/<feature>/` | `packages/mock-api/src/<feature>/*.test.ts` | `apps/web/e2e/<feature>.spec.ts` |
| `packages/mock-api/src/db/`, `packages/mock-api/src/platform/`, `packages/mock-api/src/seed/`, `packages/mock-api/src/index.ts`, `packages/mock-api/src/browser.ts` | `packages/mock-api/src/**/*.test.ts` | `apps/web/e2e/*.spec.ts` |
| `apps/web/src/features/<feature>/` | `apps/web/src/features/<feature>/*.test.tsx` | `apps/web/e2e/<feature>.spec.ts` |
| `apps/web/src/features/widgets/<widget>/` | `apps/web/src/features/widgets/<widget>/*.test.ts*` | `apps/web/e2e/widget-<widget>.spec.ts`, `apps/web/e2e/dashboard.spec.ts` |
| `apps/web/e2e/performance/` | none | `make perf` (`*.perf.ts`) |
| `apps/web/src/app/`, `apps/web/src/api/`, `apps/web/src/i18n/`, `apps/web/src/shell/`, `apps/web/src/styles/`, `apps/web/src/ui/`, `apps/web/src/main.tsx` | `apps/web/src/**/*.test.tsx` | `apps/web/e2e/*.spec.ts` |

## End-to-end

- Start: `make e2e` builds the application, takes a free port (`scripts/free-port.ts`, passed as
  `E2E_PORT`) and Playwright starts `vite preview` on it (`webServer`). No `app-lock.sh`: every
  run has its own port, its own `dist/` and its own output directories, so two runs in two
  checkouts pass at the same time (T3.6).
- One spec: `pnpm build && E2E_PORT=$(node scripts/free-port.ts) pnpm --filter
  @studio-cockpit/web exec playwright test e2e/start.spec.ts`. One device project: add
  `--project phone`.
- Session setup (T6.2): none, there is no login (ADR 0004).
- Environment check (T4.3): without `E2E_PORT` the Playwright configuration stops with the fix.
  Without the browser Playwright stops with the command `pnpm --filter @studio-cockpit/web exec
  playwright install chromium`.
- The browser locale is `de-DE`, the time zone `Europe/Berlin`.
- Fixture: a spec that needs a test data state or a network state imports `test` and `expect`
  from `apps/web/e2e/fixtures.ts` and sets the options with `test.use({ demoState, network })`.
  `demoState` is `fresh`, `example-data`, `empty` or `long-words`; `network` sets the network simulator
  (`latencyMs`, `errorRatePercent`, `offline`; missing fields get the defaults). The fixture
  writes the E2E setup with `context.addInitScript` and a new `id` per test; `startDemo()`
  applies it before the worker starts and once per `id`, so a reload keeps the data. Without an
  option the simulator has the defaults and a new context starts with `example-data`.

- Accessibility (Spec 0014): `apps/web/e2e/accessibility.spec.ts` holds a table of every view
  (route, test data state, network, open overlay). Rule: a new view gets a row in the table of
  the views. Per row it checks axe in the light and the dark colour scheme, the target size of
  every visible control (44 px on `phone`, `tablet-portrait`, `tablet-landscape`, 24 px on
  `desktop` and `wide`) and a walk with `Tab` (visible focus indicator, centre not under the
  navigation). `expectNoAxeFindings(page, view)` from `apps/web/e2e/accessibility.ts` runs
  `@axe-core/playwright` with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` and
  `best-practice`, without `disableRules` and without `exclude`; results with the status
  `incomplete` go to the annotations of the test. The axe tests run with `reducedMotion:
  'reduce'` and wait for running animations with an end, so axe does not measure colours during
  a transition. No fixed pause.
- Long words (Spec 0014): `apps/web/e2e/long-words.spec.ts` with the state `long-words` checks
  every view without an overlay in German and English for horizontal overflow.
- Error of one request: a test that needs only one request to fail (and not every request, as
  the network simulator does) replaces `window.fetch` for that request with
  `page.addInitScript` and rejects it with `TypeError('Failed to fetch')` (`failNotesRead` in
  `apps/web/e2e/accessibility.ts`). That is a double of the network of the browser (T1.4), not
  of an own module.
- Drag and drop (Spec 0008): with the mouse through `page.mouse` (`down`, `move` with `steps`,
  `up`); with touch through `page.context().newCDPSession(page)` and `Input.dispatchTouchEvent`
  (`touchStart`, several `touchMove`, `touchEnd`), which Chromium turns into pointer events of the
  type `touch`; with the keyboard through `page.keyboard`. After the key that picks up an item, the
  test waits for `aria-pressed="true"` on the handle and one task of the page, so the keyboard
  sensor of dnd-kit listens before the next key. A test reads an order through the `data-testid`
  of the cards in DOM order.

## Performance

- Start: `make perf` builds the application, takes a free port and runs
  `apps/web/e2e/performance/playwright.config.ts` (`testMatch: '*.perf.ts'`, one worker,
  `retries: 0`). `make e2e` does not run these files.
- Pages: `/`, `/dashboard`, `/auftraege`, each with one tap (`/` and `/dashboard`: the
  `shell-nav-link` "Aufträge"; `/auftraege`: the first `orders-row-link`). Every run is a cold run
  in a new browser context with `demoState: 'example-data'` and the network simulator
  `{ latencyMs: 0, errorRatePercent: 0, offline: false }`. No fixed pause.
- Measurement profiles: 390 × 844, `isMobile`, `hasTouch`, `deviceScaleFactor` 3, CPU 4× through
  CDP. "Gate": 9 Mbit/s down, 1.5 Mbit/s up, 40 ms, five runs. "Langsames 4G": 1.6 / 0.75 Mbit/s,
  150 ms, three runs.
- Limits: the median of a page in the profile "Gate" fails the run at LCP ≥ 2500 ms, INP ≥ 200 ms
  or CLS ≥ 0.1. "Langsames 4G" is report only. The table goes to stdout and, in CI, to the job
  summary.

## Test data

- Command: none on the command line (ADR 0003). The data is in the browser. The command is
  `applyTestState(state, { now })` from `@studio-cockpit/mock-api/node`, called by Vitest
  directly and by Playwright through the fixture `apps/web/e2e/fixtures.ts` (option `demoState`).
- Named states: `fresh` (all stores empty, no mark: the next start writes the example data),
  `example-data` (the initial state: example data of `now` and the mark), `empty` (all stores
  empty with the mark: the next start writes nothing), `long-words` (the example data and the
  mark, plus one customer, one order on the next day at 10:00 Europe/Berlin and one note with
  the long words `Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung` and
  `Rechtsschutzversicherungsgesellschaften`, Spec 0014). Playwright gives every test a new context;
  `apps/web/src/test/setup.ts` gives every Vitest test a new `IDBFactory` (`fresh`).
- In Vitest, `now`, `random` and `wait` of the example data and the network simulator are fixed
  values of the test.
- Never write records by hand into IndexedDB in a test. A state that is missing goes into a spec.

## What `/verify` runs

- Automated: `make check`, the tests of the touched areas (table Areas) and `make e2e`.
- Browser checks: the preview URL of the pull request on Vercel (ADR 0005), or `make dev` and
  `http://localhost:5173`. No login. Test data state `fresh`: a new private window.

---
sources: [apps/web/playwright.config.ts, apps/web/vite.config.ts, apps/web/src/test/setup.ts, scripts/free-port.ts, Makefile, package.json]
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

## Additions

- File layout: a test is next to the file it tests (`StartScreen.test.tsx`, `status.test.ts`).
  End-to-end specs are in `apps/web/e2e/<feature>.spec.ts`.
- `apps/web/src/test/setup.ts` starts the mock API server for every test file and gives every
  test an empty database. A request without a handler fails the test.
- A component test renders with its own `QueryClient` (`retry: false`) and its own i18n instance
  (`createI18n('de')`).
- A test replaces a handler with `server.use(...)` only to produce an error response. It does not
  replace own modules (T1.4).
- Builders: Spec 0005 adds them with the example data.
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
| `packages/mock-api/src/db/`, `packages/mock-api/src/platform/`, `packages/mock-api/src/index.ts` | `packages/mock-api/src/**/*.test.ts` | `apps/web/e2e/*.spec.ts` |
| `apps/web/src/features/<feature>/` | `apps/web/src/features/<feature>/*.test.tsx` | `apps/web/e2e/<feature>.spec.ts` |
| `apps/web/src/app/`, `apps/web/src/api/`, `apps/web/src/i18n/`, `apps/web/src/shell/`, `apps/web/src/styles/`, `apps/web/src/main.tsx` | `apps/web/src/**/*.test.tsx` | `apps/web/e2e/*.spec.ts` |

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

## Test data

- Command: none on the command line (ADR 0003). The data is in the browser. Spec 0005 adds a
  function of the mock API with named states, called by Vitest directly and by Playwright through
  a fixture.
- Named states: `fresh` (a new browser context or a new `IDBFactory` with an empty database).
  Playwright gives every test a new context; `apps/web/src/test/setup.ts` gives every Vitest test
  a new `IDBFactory`.
- Never write records by hand into IndexedDB in a test. A state that is missing goes into a spec.

## What `/verify` runs

- Automated: `make check`, the tests of the touched areas (table Areas) and `make e2e`.
- Browser checks: the preview URL of the pull request on Vercel (ADR 0005), or `make dev` and
  `http://localhost:5173`. No login. Test data state `fresh`: a new private window.

---
sources: [packages/mock-api/package.json, packages/mock-api/src/index.ts, packages/mock-api/src/browser.ts, packages/mock-api/src/node.ts, packages/mock-api/src/db/database.ts, packages/mock-api/src/platform/**, packages/mock-api/src/seed/**, packages/schema/package.json, packages/schema/src/problem.ts, packages/schema/src/list.ts, packages/schema/src/openapi.ts, scripts/generate-openapi.ts]
---

# Backend rules

There is no server backend (ADR 0003). The backend of this project is the mock API in
`packages/mock-api`: MSW handlers that answer the HTTP API in the browser, with the data in
IndexedDB. `packages/schema` has the Zod schemas of the contract (ADR 0002).

## Stack

- TypeScript 6.0 on Node.js 26 for tests; the handlers run in the browser.
- MSW 3: `setupWorker` in the browser (`src/browser.ts`), `setupServer` in Vitest
  (`src/node.ts`).
- `src/node.ts` also exports `createNetworkSimulator` and `createDemo` (with the type `Demo`) for
  component tests of `apps/web` against a real `Demo` (Spec 0016). They are only for tests.
- Database: IndexedDB through `idb`. In Vitest `fake-indexeddb`.

## Structure

- No layers. A feature lives in `packages/mock-api/src/<feature>/`: `handlers.ts`, its data
  access and its tests (A1.1).
- A handler file `handlers.ts` exports `handlers: HttpHandler[]`. `src/index.ts` collects these
  files with `import.meta.glob` and adds the 404 answer for unknown paths under `/api/` as the
  last handler. No central file names a feature (geprüft:
  `packages/mock-api/src/status/status.test.ts`).
- `src/db/` has the database schema. `src/platform/` has technical code without business terms:
  problem details (`problem.ts`), the network simulator (`network-simulator.ts`) and the E2E
  setup (`e2e-setup.ts`). `src/seed/` has the example data, the builders and the test data
  states (Spec 0005).
- Network simulator: `createNetworkSimulator({ settings, random, wait })` returns a handler for
  `/api/*` that comes before every feature handler (`startDemo()` in `src/browser.ts`,
  `createServer({ simulator })` in `src/node.ts`). Fields of `NetworkSettings`: `latencyMs` (0
  to 5000, integer), `errorRatePercent` (0 to 100, integer), `offline`. Defaults: 0, 0, false.
  Offline ends every request under `/api/` with a network error and runs no handler; otherwise
  the simulator waits `latencyMs` once, then answers 503 `SERVICE_UNAVAILABLE` when
  `random() * 100 < errorRatePercent`, else the next handler answers. It reads the settings from
  memory and opens no transaction per request (A3.3). Random values and the wait are passed in
  (T4.1).
- Control: `startDemo()` returns a `Demo` with `readNetworkSettings()`,
  `updateNetworkSettings(next)` and `reset()`. There is no endpoint for the simulator or the
  reset; the contract stays the template for a real backend (ADR 0002).
- E2E setup: `startDemo()` reads the `localStorage` key `studio-cockpit.e2e-setup` (`id`,
  optional `state` and `network`) only with `JSON.parse` and the strict Zod schema `E2eSetup`,
  applies it before the worker starts and only once per `id`. Invalid text is ignored. The
  simulator reads no URL parameters.
- Dependency direction: `apps/web` → `mock-api` → `schema`. `schema` depends on `zod` only
  (geprüft: eslint `no-restricted-imports`). Exception: `packages/schema/src/openapi.ts` uses
  `zod-openapi` as a tool of the generator; `src/index.ts` does not export it, so the build of
  `apps/web` contains neither `zod-openapi` nor `yaml` (geprüft:
  `scripts/generate-openapi.test.ts`). A feature uses `db` and `platform`; `platform` uses no
  feature. `seed` is shared code of the mock API: it uses `db` and `platform`; `platform/e2e-setup.ts`
  uses `applyTestState` from `seed`.
- No side effect at import (A6.3): `startDemo()`, `createWorker()` and `createServer()` are
  functions; the caller starts them. The network simulator is an object from a factory function,
  not module state.

## Data

- The IndexedDB schema has the version number `SCHEMA_VERSION` in `src/db/database.ts`. A change
  to object stores or indexes is a new version with its own step in `upgrade` (A4.1). It is high
  risk and runs alone in its wave (`docs/roadmap.md`).
- Schema version 2 (Spec 0002) has these object stores: `meta` (key outside the value),
  `customers` (key `id`, index `name`), `orders` (key `id`, indexes `status`, `shootAt`,
  `customerId`), `briefingDrafts` (key `id`, index `updatedAt`), `dashboardLayouts` (key
  `breakpoint`), `notes` (key `id`, index `createdAt`), `photos` (key `id`, index `orderId`),
  `photoContents` (key `photoId`, the bytes as `ArrayBuffer`). A stored value has the form of its
  Zod schema in `packages/schema`; the types of the stores come from there (`z.infer`).
- Settings and state without an own store are keys in `meta`: `networkSimulator` (the
  `NetworkSettings` in `value`; a damaged value gives the defaults), `exampleData` (the mark of
  the example data), `e2eSetup` (the `id` of the last applied E2E setup), `demoStatus`. The owner
  reads `value` with its Zod schema.
- Example data: `createExampleData({ now })` in `src/seed/example-data.ts` creates the same 60
  customers, 500 orders (100 per shoot type) and 5 notes for the same `now`, from a fixed seed
  (mulberry32) and ids from `v7({ msecs, random })`. Only invented names, e-mail addresses at
  `example.com` and `example.org`, no phone numbers, no dashboard layouts. On the first start
  (`ensureExampleData`) the mock API writes them with the mark `exampleData` in one `readwrite`
  transaction; with the mark it writes nothing.
- `reset()` (`resetDemo`) clears all eight stores (in `meta` only `e2eSetup` stays, so an E2E
  setup is applied once per `id`) and writes the example data and the mark again in one
  `readwrite` transaction; on an error it aborts the transaction and the database stays
  unchanged. After it, the network simulator has the defaults. Features change their data only
  through their handlers (A1.4); the initial state is the exception (ADR 0004).
- Ids are UUIDv7 from `uuid` (A4.2). Every record has `createdAt` and `updatedAt` as RFC 3339
  strings in UTC (A4.3).
- A handler opens the database with `withDatabase` and uses at most one IndexedDB transaction
  (A3.3). A read followed by a write that depends on it runs in one `readwrite` transaction
  (A4.4).
- Personal data: none. The demo has only invented data, and no data leaves the browser
  (ADR 0004).

## Errors, logging, configuration

- Error model: every error response is RFC 9457 problem details with `Content-Type:
  application/problem+json` and a stable `errorCode` (A2.3), built by `problemResponse` in
  `src/platform/problem.ts`. The values of `errorCode` are the enum `ErrorCode` in
  `packages/schema/src/problem.ts`.
- Every handler wraps its resolver with `withProblemDetails` (`src/platform/problem.ts`): a thrown
  error becomes 500 `INTERNAL_ERROR` without message and stack.
- Every handler answers invalid input with `validationProblem(error)`: 400
  `VALIDATION_FAILED` with `invalidParams` (`name` is the path joined with dots, `$` for the
  root; `code` from `InvalidParamCode`). The handler parses with
  `safeParse(input, { reportInput: true })`, so that a missing value gets the code `REQUIRED`.
- Data access code returns values or throws typed errors; the handler builds the HTTP response
  (A3.5).
- Logging: none. The worker starts with `quiet: true`. A6.4 has no subject (ADR 0003).
- Configuration: none. No environment variables and no secrets (ADR 0005).

## APIs

- The Zod schemas in `packages/schema` are the contract (ADR 0002). An endpoint has its request
  and response schema there before the handler exists.
- `packages/schema/src/openapi.ts` is the catalogue of the endpoints. `make contracts` generates
  `contracts/api/openapi.yaml` (OpenAPI 3.1.0) from it; the gate `make drift` fails when the
  committed file does not match (`contracts_generate_target` in `harness/config.yml`). A new or
  changed endpoint changes the catalogue and the generated file in one commit; never edit the
  file by hand.
- Every list uses `ListQuery` (`page`, `pageSize`, `direction`, `sort`) and answers with `Page`
  (`items`, `page`, `pageSize`, `totalItems`, `totalPages`) from `packages/schema/src/list.ts`
  (A2.6). Exception: `GET /api/orders/{orderId}/photos` answers `Photo[]` without paging,
  because an order has at most `PHOTOS_PER_ORDER_MAX` (20) photos (Spec 0002).
- Validation errors answer 400 `VALIDATION_FAILED` with `invalidParams` (`name`, `code`).
- Paths start with `/api/`. Field names in camelCase, enum values in UPPER_SNAKE_CASE, times in
  RFC 3339 with an offset (A2.2).
- A handler checks the request against its schema before the first database operation (A3.1).
- Authentication and authorisation: none (ADR 0004). A5.1 to A5.3 and A2.5 have no subject.

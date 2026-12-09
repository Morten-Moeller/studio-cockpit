# studio-cockpit

Live demo: [https://studio-cockpit-silk.vercel.app](https://studio-cockpit-silk.vercel.app)

A cockpit for freelance photographers: orders, a briefing form, a dashboard and photo upload. It
is a tech demo of frontend work that runs on phone, tablet, desktop and wide screens. There is no
server backend: the application sends HTTP requests to an API that MSW answers in the browser,
and the data is in the IndexedDB of the browser. No data leaves the browser. The plan is in
`docs/roadmap.md`.

## Demo

The GIFs show the German interface (the demo has German and English) with the example data.

| Phone and tablet | Desktop and wide |
|---|---|
| ![Phone, 390 × 844, touch: navigation at the bottom, order list as cards, swipe action with undo, order detail](docs/assets/demo-phone.gif) | ![Desktop, 1440 × 900, mouse and keyboard: command palette, briefing form with error summary](docs/assets/demo-desktop.gif) |
| ![Tablet, 820 × 1180, touch: navigation rail, dashboard, widget moved by touch](docs/assets/demo-tablet.gif) | ![Wide, 2560 × 1440, mouse: order list with master-detail, network simulator card with 1000 ms latency, loading state of the order detail](docs/assets/demo-wide.gif) |

## Design decisions

Each decision has an ADR in `docs/adr/` with the options and the consequences.

**Device classes and input**

- [ADR 0008](docs/adr/0008-drag-and-drop-mit-dnd-kit.md): dnd-kit for drag and drop, because it
  covers mouse, touch and keyboard with one model and leaves the grid to the application.
- [ADR 0009](docs/adr/0009-design-tokens-app-shell-einstellungen.md): design tokens with
  `light-dark()`, one app shell for every device class (bottom navigation, rail, sidebar), and
  language and colour scheme in the browser.
- [ADR 0010](docs/adr/0010-hintergrundfarbe-hinter-dialog-und-drawer.md): one token for the
  backdrop behind dialog and drawer, so both schemes keep the contrast.

**Forms**

- [ADR 0002](docs/adr/0002-zod-als-vertrag.md): Zod schemas as the single source of the
  contract; the form, the mock API and the OpenAPI file validate with the same rules.
- [ADR 0006](docs/adr/0006-zustand-im-frontend.md): server data in TanStack Query and view state
  in the URL, no global store; the briefing draft saves through the API like every other record.

**Large lists**

- [ADR 0006](docs/adr/0006-zustand-im-frontend.md): filter, sort order and page in the URL, and
  `@tanstack/react-virtual` for the 500 orders, so a link restores the view and the list stays
  fast.

**Dashboard**

- [ADR 0008](docs/adr/0008-drag-and-drop-mit-dnd-kit.md): the widgets move with mouse, touch and
  keyboard, one layout per breakpoint.
- [ADR 0011](docs/adr/0011-widget-registry-im-dashboard.md): a widget registry, so a new widget
  is a new directory and the dashboard imports no widget.

**Data without a backend**

- [ADR 0003](docs/adr/0003-daten-im-browser-mit-msw-und-indexeddb.md): MSW answers the API in the
  browser, also in production, and IndexedDB keeps the data; the frontend code is the same as
  with a real server.
- [ADR 0004](docs/adr/0004-demo-ohne-konto.md): no account; every browser gets its own example
  data and can reset it.
- [ADR 0012](docs/adr/0012-demo-steuerung-und-rueckweg-aus-offline.md): the demo controls live in
  the frontend, and the dashboard keeps a way back from offline.

**Performance**

- [ADR 0013](docs/adr/0013-bundle-budget-und-web-vitals-in-der-ci.md): lazy routes, a bundle
  budget as a build gate and Core Web Vitals in their own workflow, so a regression fails before
  the merge.

**Foundation**

- [ADR 0001](docs/adr/0001-stack-react-monorepo.md): pnpm monorepo with React, Vite and
  TypeScript, the packages used as source without their own build.
- [ADR 0005](docs/adr/0005-statisches-hosting-auf-vercel.md): static hosting on Vercel through
  the GitHub integration; the same build runs in preview and production.
- [ADR 0007](docs/adr/0007-ui-bausteine-mit-ui-sdk.md): UI building blocks from the UI SDK with
  own styling, so behaviour and accessibility come from the library and the look from the
  tokens.

## Network simulator

The card "Network simulator" on the dashboard controls the mock API. No developer tools are
needed.

| Setting | Effect |
|---|---|
| Latency | 0 to 5000 ms delay for every request under `/api/`: the screens show their loading state |
| Error rate | 0 to 100 % of the requests fail: the screens show their error state with "Try again" |
| Offline | every request fails as without network: the screens show their error state, the dashboard keeps the card to switch offline off again |
| Reset demo | orders, customers, notes, dashboard layouts and the simulator settings return to the initial state; language and colour scheme stay |

Visible effects: a note change that fails is shown first and then rolled back with the message
"The note was not saved." (rollback of the optimistic update), and the briefing form shows "Not
saved" with "Try again" while the form keeps the input; with the error rate back at 0 % the next
input saves the draft.
The settings stay when the view changes and after a reload. The end-to-end tests set the
simulator to fixed values (`latencyMs: 0`, `errorRatePercent: 0`, `offline: false`, or the values
of a test) through the E2E setup in `apps/web/e2e/fixtures.ts`.

## Next steps

Out of scope for the demo (see "Nicht-Ziele" in `docs/roadmap.md`), and the next steps for a
product:

- **Real backend.** `contracts/api/openapi.yaml`, generated from the Zod schemas in
  `packages/schema` (ADR 0002), is the template for the server. The server replaces the MSW
  handlers in `packages/mock-api`; the frontend keeps its requests and its validation.
- **PWA.** Installation on the home screen and offline operation with a service worker. Today the
  network simulator only shows the offline state; it does not work offline.

## Setup

Requirements: Node.js 26 (`.nvmrc`) and pnpm 12.

```bash
git clone https://github.com/Morten-Moeller/studio-cockpit.git
cd studio-cockpit
pnpm install
make dev
```

`make dev` starts the application on `http://localhost:5173`. No database and no account are
needed.

## For developers

| Target | Does |
|---|---|
| `make dev` | start the application with the Vite dev server |
| `make check` | run every quality gate (test, typecheck, lint, sast, deps, drift) |
| `make test` | unit and integration tests (Vitest in every package) |
| `make typecheck` | `tsc` in every package, the production build and the bundle budget |
| `make lint` | ESLint, Prettier and the check of the message keys |
| `make e2e` | end-to-end tests against the production build; once before: `pnpm --filter @studio-cockpit/web exec playwright install chromium` |
| `make perf` | Core Web Vitals of the production build |
| `make format` | format every file with Prettier |
| `make contracts` | generate `contracts/api/openapi.yaml` from the Zod schemas |
| `make help` | list every target |

The demo GIFs come from a Playwright tour in `apps/web/demo/`. After a change of the interface,
run `node scripts/record-demo.ts`: it builds the application, records one tour per device class
and writes the GIFs to `docs/assets/`. It needs `ffmpeg` (`brew install ffmpeg` or
`sudo apt-get install ffmpeg`) and the Playwright Chromium from `make e2e`. The script stops when
a GIF is longer than 12 s or larger than 3 MiB, or all GIFs together are larger than 10 MiB;
`node scripts/record-demo.ts --check` checks the GIFs only.

## Working in this repository

This repository uses the AI Development Harness. Start with `AGENTS.md` and `harness/README.md`.

| I want to | Do |
|---|---|
| propose a change | `/spec <topic>` in Claude Code, then a person approves the spec |
| implement an approved spec | `/implement <spec-id>` |
| record a decision | `/adr <title>` |
| check a pull request | `/review <PR>`, `/verify <PR>` |

## Structure

```text
apps/web/           the application: React, React Router, TanStack Query
apps/web/demo/      Playwright tour for the demo GIFs
packages/schema/    Zod schemas, the contract between application and mock API
packages/mock-api/  MSW handlers and IndexedDB access
scripts/            checks and tools for the gates, the recording of the demo GIFs
docs/               roadmap, domain, specs, ADRs, architecture, demo GIFs in docs/assets/
contracts/          API, event and schema contracts
project-rules/      stack rules for frontend, backend, testing
harness/            workflow, policies, quality gates (harness-owned)
```

Harness version: see `HARNESS_VERSION`. Update with `harness/scripts/update.sh`.

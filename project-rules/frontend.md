---
sources: [apps/web/package.json, apps/web/vite.config.ts, apps/web/src/main.tsx, apps/web/src/app/router.tsx, apps/web/src/i18n/i18n.ts, apps/web/src/api/http.ts, apps/web/src/shell/AppShell.tsx, apps/web/src/shell/navigation.ts, apps/web/src/shell/colorScheme.ts, apps/web/src/i18n/format.ts, apps/web/src/styles/tokens.css, eslint.config.js, tsconfig.base.json, scripts/check-messages.ts, scripts/check-bundle-budget.ts]
---

# Frontend rules

The application is `apps/web`. Decisions: ADR 0001 (stack), 0002 (contract), 0005 (hosting),
0006 (state), 0007 (UI SDK), 0008 (drag and drop).

## Stack

- React 19, React Router 8, TypeScript 6.0 (ADR 0001 names the reason for 6.0 instead of 7.0).
  `stack` in `harness/config.yml` lists `nodejs 26` and `react 19`.
- pnpm 12 (`packageManager` in `package.json`), Node.js 26 (`.nvmrc`, `engines.node`).
- Build tool: Vite 8. `pnpm-workspace.yaml` sets `minimumReleaseAge: 10080`; a version younger
  than seven days is not installed.
- The packages `@studio-cockpit/schema` and `@studio-cockpit/mock-api` are used as TypeScript
  source. They have no build step.

## Structure

- A feature lives in `apps/web/src/features/<feature>/`: screens, components, queries, tests and
  `messages/`.
- A route is a file `route.tsx` in the feature directory that exports `route: RouteObject`.
  `apps/web/src/app/router.tsx` collects these files with `import.meta.glob`. No central file
  names a feature (geprüft: `apps/web/src/app/router.test.tsx`).
- Lazy routes (ADR 0013): `route.tsx` loads its screens only through `lazy` of the route object
  (`lazy: { Component }`), never through `element`, `Component` or a static import of a
  `*Screen.tsx`; `navigation` imports only the icon. One route chunk per screen (geprüft:
  `apps/web/src/app/router.test.tsx`).
- `apps/web/src/app/` has the router and the screen "Seite nicht gefunden". `apps/web/src/api/`
  has the HTTP client, `id.ts` with `createId(now, random)` (a UUIDv7 for every id that the
  client creates, Spec 0010) and `demoContext.tsx` (ADR 0012): `DemoProvider` and `useDemo()` for the
  object `Demo` of `startDemo()`. `main.tsx` puts `DemoProvider` around the router only when the
  worker runs; `useDemo()` outside the provider throws. Only `main.tsx`, widgets and tests import
  `demoContext.tsx`; no module keeps `Demo` in a variable at module level. `apps/web/src/i18n/` has the i18n setup and the format functions.
  `apps/web/src/shell/` has the app shell: the layout route around every feature route and the
  screen "Seite nicht gefunden", the navigation, the language select and the colour scheme
  select. `apps/web/src/styles/` has `tokens.css` and `global.css`, imported once in `main.tsx`.
- A navigation entry is the export `navigation: NavigationEntry` (`path`, `namespace`,
  `labelKey`, `icon`, `order`, optional `searchParam`) in the `route.tsx` of the feature. `router.tsx` collects it with
  the same `import.meta.glob`; the shell sorts the entries by `order` (geprüft:
  `apps/web/src/app/router.test.tsx`). The icon is an inline SVG with `aria-hidden` in the feature
  directory.
- The command palette of the shell (`CommandPalette`, Spec 0012) builds its entries only from
  the navigation entries: "Gehe zu <label>" per entry in the order of `order`, and for an entry
  with `searchParam` a search that opens `<path>?<searchParam>=<text>`. No module in
  `apps/web/src/shell/` names a feature (geprüft: `apps/web/src/shell/CommandPalette.test.tsx`).
- A part of a feature in a subdirectory (`apps/web/src/features/orders/photos/`) has its own
  `messages/` with the namespace `<feature>/<part>` (`orders/photos`) and the test id prefix
  `<feature>-<part>-` (`orders-photos-`).
- Screens render no `<main>`; the shell owns the one `<main>` (`UnsupportedBrowserScreen` is
  outside the router and keeps its own).
- Shared UI parts go to `apps/web/src/ui/` (Spec 0004): `Button`, `Field`, `Dialog`, `Drawer`,
  `showToast` with `ToastRegion`, `Skeleton`, `EmptyState` and `ErrorState`; since Spec 0012
  also `Menu` (no submenus), `CommandDialog`, `ShortcutHelp` and `shortcuts.ts`. Feature code imports UI
  parts from there, not from `@ui-sdk/react` (ADR 0007). Only files in `apps/web/src/ui/` import
  `@ui-sdk/react` or `@ui-sdk/core`; tests are exempt (geprüft: `apps/web/src/ui/imports.test.ts`).
- A notification is shown with `showToast({ title, description, undo })` from
  `apps/web/src/ui/toast.ts`. The shell renders the one `ToastRegion`. `undo` only calls the given
  function; a feature restores its own state there.
- Import direction: `app` → `shell` → `ui` → `i18n`; `features` → `ui`, `api`, `i18n` → packages. A
  feature imports only the type `NavigationEntry` from `shell`. A feature does not import another
  feature. `app` imports features only through `import.meta.glob`. Exception (ADR 0011):
  `features/dashboard/widgetRegistry.ts` loads `features/widgets/*/widget.tsx` through
  `import.meta.glob`. The packages do not import
  `apps/web` (geprüft: eslint `no-restricted-imports`).
- Widget registry (ADR 0011): a widget of the dashboard lives in
  `apps/web/src/features/widgets/<widget>/` and exports `widget` from `widget.tsx` with `type`
  (`WidgetType` from `@studio-cockpit/schema`) and `component` (`React.lazy`, one chunk per
  widget). `apps/web/src/features/dashboard/widgetRegistry.ts` collects these files with
  `import.meta.glob`; no other file of the dashboard names a widget directory, and a widget
  imports nothing from `dashboard`. The titles of the widgets are in the `messages/` of the
  dashboard, one key per `WidgetType` (geprüft:
  `apps/web/src/features/dashboard/widgetRegistry.test.ts`).
- Fallback card of the dashboard (ADR 0012): when the first read of the layout fails,
  `DashboardScreen` shows below `dashboard-error` the card `dashboard-fallback` with the widget of
  the type `NETWORK_SIMULATOR` from the registry (`FallbackWidget.tsx`), so offline can be
  switched off again. Without that definition there is no fallback card. This is the second
  place after `widgetTitles.ts` that names a `WidgetType`; it names no widget directory. When a
  later read fails and a layout is in the cache, the grid stays.
- Import paths name the file extension (`./StartScreen.tsx`).

## State and data

- Server state: TanStack Query 5. One `QueryClient`, created in `main.tsx`. A query key starts
  with the resource name (`['status']`). A write invalidates the query keys it changes (A7.2).
- Client state: filters, sorting, page and tabs are in the URL. Language and colour scheme are the
  only state of the whole application (Spec 0003). Both are in `localStorage`
  (`studio-cockpit.language`, `studio-cockpit.color-scheme`), not in the API and not in
  IndexedDB; `main.tsx` applies both before the first render. The language is in the i18n
  instance and `lang` on `<html>` (`changeLanguage` in `i18n.ts`), the colour scheme in
  `data-color-scheme` on `<html>` (`colorScheme.ts`). Everything else is local component state. No
  global store (ADR 0006).
- API client: `getJson` in `apps/web/src/api/http.ts`. Every response is checked against a Zod
  schema from `@studio-cockpit/schema` before it reaches the query cache. An error response
  becomes an `ApiError` with `status` and `errorCode`; code branches on `errorCode`.
- Writes: `sendJson(path, { method, body, signal })` in `apps/web/src/api/http.ts` for `POST`,
  `PUT`, `PATCH` and `DELETE`; `sendForm(path, { body, signal })` sends a `POST` with
  `FormData` (file uploads, Spec 0011). It sends the body as JSON, resolves without a value on 2xx and
  throws `ApiError` like `getJson`. A write with an optimistic update sets the new value in the
  query cache, restores the previous value on an error with a message, and invalidates the query
  key afterwards; writes of one resource run in order through `scope` of the mutation.
- Ids for `PUT`: the client creates the id of a new record with `createId()` from
  `apps/web/src/api/id.ts` (A4.2), also the id of a new widget of the dashboard. With several
  open writes of one resource, a failed write reverts only its own change in the cache (the
  reverse operation, not a copy of the whole list from before), so an earlier successful change
  of another record stays visible (Spec 0010).
- Settings of the network simulator: query key `['network-settings']`, read with
  `demo.readNetworkSettings()`, written with `demo.updateNetworkSettings()` as a mutation with an
  optimistic update (Spec 0016). After a saved change and after `demo.reset()` the widget
  invalidates every query key (`invalidateQueries()` without a filter), so every view reads again
  with the new settings. The mutation does not wait for these reads.
- No hand-written type of an API response. Types come from `z.infer` of the schema (ADR 0002).
- `main.tsx` starts the MSW worker before the first render, also in the production build
  (ADR 0003). When the worker does not start, the page shows
  `UnsupportedBrowserScreen` instead of the application.

## UI

- Component library: UI SDK (`@ui-sdk/react`, `@ui-sdk/core`), pinned to an exact version.
  `@ui-sdk/core/web.css` is not used. Design tokens: Spec 0003. Token values are the design
  decision of the person; report, do not change, unless a design specification names the value.
- Styling: CSS Modules with CSS variables from `apps/web/src/styles/tokens.css`. Colour values
  are only in `tokens.css`, as `light-dark()` pairs; no other CSS file has hex, `rgb()` or
  `hsl()` values (geprüft: `apps/web/src/styles/tokens.test.ts`, also the contrast of WCAG 2.2
  AA). Controls are at least `var(--size-target)` large (24 px, 44 px with `pointer: coarse`).
  Transitions use `var(--motion-duration)` (0 ms with `prefers-reduced-motion: reduce`).
- Navigation forms by width: bottom bar below 600 px, rail from 600 to 1279 px, sidebar from
  1280 px. Below 600 px `shell-main` scrolls itself (`overflow-y: auto`, the shell has the height
  of the window) and the bottom bar lies outside the scrolled area, so no content and no focused
  control lies under the bar (Spec 0014).
- Navigation entries are `NavLink` with `end` only for `/`: an entry is the current page
  (`aria-current="page"`) on its path and on every path below it (`/auftraege/<id>`).
- Long words: `body` breaks long words (`overflow-wrap: break-word`, `hyphens: auto` with `lang`
  on `<html>`). A text that must stay on one line ends with `text-overflow: ellipsis`
  (`overflow: hidden`, `white-space: nowrap`). No content is wider than its box (geprüft:
  `apps/web/e2e/long-words.spec.ts`).
- Device classes of the dashboard (`Breakpoint`) by window width: `PHONE` below 600 px, `TABLET`
  600 to 1279 px, `DESKTOP` 1280 to 1919 px, `WIDE` from 1920 px
  (`apps/web/src/features/dashboard/useBreakpoint.ts`). Every device class has its own dashboard
  layout.
- A widget card is a size container (`container-type: inline-size`). The card and the widget
  content adapt to the width of the card with `@container`, not with `@media`; the CSS files in
  `apps/web/src/features/dashboard/` have no `@media` rule (geprüft:
  `apps/web/src/features/dashboard/styles.test.ts`).
- i18n: `i18next` with `react-i18next`. Texts are in
  `apps/web/src/features/<feature>/messages/de.json` and `en.json`; the namespace is the feature
  directory (`useTranslation('start')`), `widgets/<widget>` for a widget
  (`useTranslation('widgets/network-simulator')`), `app` for `apps/web/src/app/`, `shell` for
  `apps/web/src/shell/`, `ui` for `apps/web/src/ui/`. A new text gets both
  languages in the same change. A key is used only in the directory that has its `messages/`.
  - No text in JSX (geprüft: eslint `no-restricted-syntax`).
  - No missing and no unused key (geprüft: `scripts/check-messages.ts` in `make lint`).
- Dates, numbers and currency: `formatDate`, `formatDateTime`, `formatTime`, `formatNumber` and
  `formatCurrency` from `apps/web/src/i18n/format.ts`, in components through `useFormat()`. A
  feature does not call `Intl` (geprüft: `apps/web/src/i18n/format.test.ts`).
- Calendar days and weeks are computed in the time zone of the browser; the end-to-end tests run
  in `Europe/Berlin`.
- Accessibility: keyboard reachable, labelled controls (geprüft: eslint `jsx-a11y` strict).
  WCAG 2.2 AA through axe on every view in `make e2e`, with target sizes and a walk with `Tab`
  (geprüft: `apps/web/e2e/accessibility.spec.ts`, `project-rules/testing.md`). Findings on
  colour values are reported, not fixed.
- Input methods (Spec 0012): no function only through Hover. A rule with `:hover` sets only
  `color`, `background-color`, `border-color` or `text-decoration`; no source file uses
  `onMouseEnter`, `onMouseOver`, `onPointerEnter` or `onPointerOver` (geprüft:
  `apps/web/src/ui/hover.test.ts`). Menus open with a click, a tap, `Enter` or `Space`.
- Keyboard shortcuts only through `useShortcut` and `useShortcutHint` from
  `apps/web/src/ui/shortcuts.ts`, each with a `description` for the help of the shortcuts. A
  shortcut without a modifier key does not run in a text field.
- Every swipe action has the same action in a menu. A swipe runs only with `pointer: coarse` and
  `pointerType` `touch`, with `touch-action: pan-y`, so vertical scrolling stays free.
- Elements that end-to-end tests drive have a `data-testid` with the feature name as prefix
  (`start-retry`), `shell-` in `apps/web/src/shell/`, `ui-` in `apps/web/src/ui/`, `widget-<widget>-`
  in `apps/web/src/features/widgets/<widget>/` (`widget-network-simulator-offline`).
- `apps/web/src/styles/global.css` starts with `@layer ui-sdk;`, so the own rules win over the CSS
  that the UI SDK adds. The colour behind a dialog and a drawer is `var(--color-backdrop)`.
- A component test that renders a part of `apps/web/src/ui/` imports `apps/web/src/test/uiSdk.ts`
  first: the jsdom additions from the test guide of the UI SDK and `__UI_SDK_STRICT__`.

## Quality

- No comments in code (geprüft: eslint `local/no-comments`).
- `make typecheck` runs `tsc --noEmit` for `scripts/` and every package, then the production
  build. `make lint` runs ESLint, Prettier (`--check`) and `scripts/check-messages.ts`.
  `make format` runs Prettier with `--write`.
- Bundle budget (ADR 0013): `make typecheck` runs `scripts/check-bundle-budget.ts` after the
  production build. Budgets after gzip level 9: initial JavaScript (the entry of `index.html` and
  every static import) at most 230 KiB, mock API chunk (the dynamic import of
  `packages/mock-api/src/browser.ts` without the initial JavaScript) at most 210 KiB. Every
  dynamic entry (screens, widgets, mock API) lies outside the initial JavaScript. A higher budget
  is a gate change (`project-rules/testing.md`).

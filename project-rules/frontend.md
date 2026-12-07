---
sources: [apps/web/package.json, apps/web/vite.config.ts, apps/web/src/main.tsx, apps/web/src/app/router.tsx, apps/web/src/i18n/i18n.ts, apps/web/src/api/http.ts, eslint.config.js, tsconfig.base.json, scripts/check-messages.ts]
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
- `apps/web/src/app/` has the router and the screen "Seite nicht gefunden". `apps/web/src/api/`
  has the HTTP client. `apps/web/src/i18n/` has the i18n setup.
- Shared UI parts go to `apps/web/src/ui/` (Spec 0004). Feature code imports UI parts from there,
  not from `@ui-sdk/react` (ADR 0007).
- Import direction: `features` → `ui`, `api`, `i18n` → packages. A feature does not import another
  feature. `app` imports features only through `import.meta.glob`. The packages do not import
  `apps/web` (geprüft: eslint `no-restricted-imports`).
- Import paths name the file extension (`./StartScreen.tsx`).

## State and data

- Server state: TanStack Query 5. One `QueryClient`, created in `main.tsx`. A query key starts
  with the resource name (`['status']`). A write invalidates the query keys it changes (A7.2).
- Client state: filters, sorting, page and tabs are in the URL. Language and colour scheme are the
  only state of the whole application (Spec 0003). Everything else is local component state. No
  global store (ADR 0006).
- API client: `getJson` in `apps/web/src/api/http.ts`. Every response is checked against a Zod
  schema from `@studio-cockpit/schema` before it reaches the query cache. An error response
  becomes an `ApiError` with `status` and `errorCode`; code branches on `errorCode`.
- No hand-written type of an API response. Types come from `z.infer` of the schema (ADR 0002).
- `main.tsx` starts the MSW worker before the first render, also in the production build
  (ADR 0003). When the worker does not start, the page shows
  `UnsupportedBrowserScreen` instead of the application.

## UI

- Component library: UI SDK (`@ui-sdk/react`, `@ui-sdk/core`), pinned to an exact version.
  `@ui-sdk/core/web.css` is not used. Design tokens: Spec 0003. Token values are the design
  decision of the person; report, do not change, unless a design specification names the value.
- Styling: CSS Modules with CSS variables from the design tokens (Spec 0003). Until then screens
  have no styling.
- i18n: `i18next` with `react-i18next`. Texts are in
  `apps/web/src/features/<feature>/messages/de.json` and `en.json`; the namespace is the feature
  directory (`useTranslation('start')`), `app` for `apps/web/src/app/`. A new text gets both
  languages in the same change. A key is used only in the directory that has its `messages/`.
  - No text in JSX (geprüft: eslint `no-restricted-syntax`).
  - No missing and no unused key (geprüft: `scripts/check-messages.ts` in `make lint`).
- Dates, numbers and currency: `Intl` with `i18n.language`.
- Accessibility: keyboard reachable, labelled controls (geprüft: eslint `jsx-a11y` strict).
  Findings on colour values are reported, not fixed.
- Elements that end-to-end tests drive have a `data-testid` with the feature name as prefix
  (`start-retry`).

## Quality

- No comments in code (geprüft: eslint `local/no-comments`).
- `make typecheck` runs `tsc --noEmit` for `scripts/` and every package, then the production
  build. `make lint` runs ESLint, Prettier (`--check`) and `scripts/check-messages.ts`.
  `make format` runs Prettier with `--write`.
- Bundle budget: Spec 0013.

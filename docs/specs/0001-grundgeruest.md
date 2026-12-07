---
id: "0001"
title: Grundgerüst
status: in Arbeit
risk: high
adrs: ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008"]
owner: Morten Möller
created: 2026-12-07
updated: 2026-12-07
pr: "#2"
note: "A1 und A14 nicht erfüllt: make deps meldet GHSA-3924-r96c-gp9w in minimatch 11.0.9; Update nach 20:39 Uhr"
---

# Grundgerüst

## Ziel

Das Repository bekommt die Struktur, den Build und die Gates, auf denen jede weitere Spec der
Roadmap aufsetzt: ein pnpm-Monorepo mit `apps/web`, `packages/schema` und `packages/mock-api`,
echte Targets für `test`, `typecheck`, `lint` und `e2e`, und einen durchgehenden Weg vom
Bildschirm über HTTP und MSW nach IndexedDB. Gelöst ist es, wenn ein frischer Klon nach wenigen
Befehlen läuft, die CI grün ist und die Vorschau auf Vercel den Startbildschirm mit Daten aus
IndexedDB zeigt.

## Scope

### Enthalten

- pnpm-Workspace mit den drei Paketen, TypeScript, ESLint, Prettier, Vitest, Playwright.
- Alle absehbaren Abhängigkeiten der Roadmap (Liste unter `Entscheidungen`), ohne `@lhci/cli`
  (Offene Fragen).
- Makefile-Targets `test`, `typecheck`, `lint`, `e2e`, `dev`, `format`.
- Mock-API: Worker-Start im Browser (Dev- und Production-Build), Server für Vitest, Öffnen der
  IndexedDB mit Schema-Version 1, Handler-Registrierung je Feature-Verzeichnis, Fehlerformat
  nach RFC 9457.
- Ein Endpunkt `GET /api/status` und der Startbildschirm, der ihn anzeigt, mit Lade- und
  Fehlerzustand.
- Routen-Registrierung je Feature-Verzeichnis, Bildschirm „Seite nicht gefunden“.
- Hinweis-Bildschirm, wenn der Service Worker der Mock-API nicht startet.
- i18n-Grundlage: Texte je Feature in `messages/de.json` und `messages/en.json`, Prüfung auf
  fehlende und unbenutzte Schlüssel in `make lint`.
- Playwright mit fünf Projekten für die vier Geräteklassen; `make e2e` startet den
  Production-Build selbst auf einem freien Port.
- `vercel.json`, Setup-Action der CI, Dependabot für npm, `stack` in `harness/config.yml`.
- `project-rules/*.md` und `docs/architecture/overview.md` ausgefüllt, README mit Start-Befehlen.

### Nicht enthalten

- Datenmodell der Fachobjekte und erzeugte OpenAPI (Spec 0002).
- Design-Tokens, App-Shell, Navigation, Sprachumschalter, Dunkelmodus (Spec 0003). Der
  Startbildschirm hat kein eigenes Styling.
- Gemeinsame UI-Bausteine (Spec 0004); der Startbildschirm nutzt einfaches HTML.
- Beispieldaten, Zurücksetzen, Netzwerk-Simulator (Spec 0005).
- Bundle-Budget und Messung der Core Web Vitals (Spec 0013), axe in Playwright (Spec 0014).

## Begriffe

Diese Spec verwendet keine Fachbegriffe. Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Mock-API | Die MSW-Handler in `packages/mock-api`, die im Browser die HTTP-API beantworten (ADR 0003) |
| Demo-Status | Ein Datensatz in IndexedDB mit Schema-Version und Zeitpunkt der Anlage; beweist den Weg vom Bildschirm zur Datenbank |
| Geräteprojekt | Ein Playwright-Projekt mit festem Viewport und fester Eingabeart |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | In einem frischen Klon laufen `pnpm install` und danach `make check` ohne Fehler; das README nennt höchstens fünf Befehle bis zur laufenden Anwendung (`make dev`). | Aufruf |
| A2 | `make test` führt Vitest in allen Paketen aus, `make typecheck` führt `tsc` für alle Pakete und den Production-Build aus, `make lint` führt ESLint, Prettier und die Prüfung der Textschlüssel aus. Jedes Target endet mit einem Fehler, wenn ein Test, ein Typ oder eine Regel verletzt ist. | Aufruf |
| A3 | Der Startbildschirm unter `/` zeigt den Titel der Anwendung und den Demo-Status: die Schema-Version und den Zeitpunkt der Anlage, formatiert mit `Intl` in der Sprache der Seite. Die Werte kommen über `GET /api/status` aus IndexedDB. Das gilt im Dev-Server und im Production-Build. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A4 | Nach einem Neuladen zeigt der Startbildschirm denselben Zeitpunkt der Anlage. Ein neuer Browser-Kontext zeigt einen neuen Zeitpunkt. | Bildschirm: End-to-End-Test |
| A5 | `GET /api/status` antwortet 200 mit einem Körper, den das Schema `DemoStatus` aus `packages/schema` annimmt (`schemaVersion`, `createdAt` als RFC 3339 mit Offset). Der erste Aufruf legt den Datensatz an, jeder weitere liefert denselben. | Test |
| A6 | Eine Anfrage an einen unbekannten Pfad unter `/api/` antwortet 404 mit `Content-Type: application/problem+json` und `errorCode` `NOT_FOUND`. | Test |
| A7 | Schlägt `GET /api/status` fehl, zeigt der Startbildschirm einen Fehlerzustand mit der Schaltfläche „Erneut versuchen“; ein Klick lädt erneut und zeigt bei Erfolg den Demo-Status. Während des Ladens ist ein Ladezustand sichtbar. | Test (Komponente gegen die Mock-API) |
| A8 | Ein unbekannter Pfad, zum Beispiel `/gibt-es-nicht`, zeigt den Bildschirm „Seite nicht gefunden“ mit einem Link zum Startbildschirm, auch beim direkten Aufruf der URL. | Bildschirm: End-to-End-Test |
| A9 | Eine Route entsteht durch eine Datei `route.tsx` in `apps/web/src/features/<feature>/`, ein Handler durch eine Datei `handlers.ts` in `packages/mock-api/src/<feature>/`; keine zentrale Datei nennt ein Feature beim Namen. | Test |
| A10 | Alle Texte des Startbildschirms und des Bildschirms „Seite nicht gefunden“ kommen aus den `messages`-Dateien auf Deutsch und Englisch. `make lint` endet mit einem Fehler, wenn ein Schlüssel in einer Sprache fehlt oder nirgends verwendet wird. | Test |
| A11 | `make e2e` baut die Anwendung, startet den Production-Build auf einem freien Port und führt die End-to-End-Tests in fünf Geräteprojekten aus: `phone` (390 × 844, Touch), `tablet-portrait` (820 × 1180, Touch), `tablet-landscape` (1180 × 820, Touch), `desktop` (1440 × 900, Maus), `wide` (2560 × 1440, Maus). Zwei Läufe in zwei Checkouts zur selben Zeit sind beide erfolgreich. | Aufruf |
| A12 | Im Pull Request sind die Checks `gates (test)`, `gates (typecheck)`, `gates (lint)`, `gates (sast)`, `gates (deps)`, `gates (drift)` und `gates (e2e)` erfolgreich; `gates (e2e)` führt die Tests aus. | Aufruf (`gh pr checks`) |
| A13 | Der Pull Request hat einen Vorschau-Deploy auf Vercel. Die Vorschau-URL zeigt den Startbildschirm mit dem Demo-Status, und `/gibt-es-nicht` zeigt dort „Seite nicht gefunden“. | Bildschirm: Browser auf der Vorschau-URL |
| A14 | `stack` in `harness/config.yml` nennt `nodejs 26` und `react 19`; `.nvmrc`, `engines.node` in `package.json` und die Setup-Action nennen Node.js 26; `make deps` ist erfolgreich. | Aufruf |
| A15 | `project-rules/frontend.md`, `project-rules/backend.md`, `project-rules/testing.md` und `docs/architecture/overview.md` enthalten kein `TODO`; `.github/dependabot.yml` hat einen Eintrag für npm im Verzeichnis `/`. | Aufruf (`grep`) |
| A16 | Startet der Service Worker der Mock-API nicht (Browser ohne Service Worker), zeigt die Seite statt der Anwendung einen Hinweis, dass die Demo einen Browser mit Service Worker braucht. Der Text kommt aus den `messages`-Dateien auf Deutsch und Englisch. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |

## Contracts

keine. `contracts/api/` und das Generator-Target entstehen in Spec 0002. Die Schemas `DemoStatus`
und `Problem` in `packages/schema` sind die Grundlage dafür.

## Risiko

Stufe: high
Begründung: `harness/scripts/risk-level.sh` über die Dateien des Plans: `harness/config.yml` ist
high; Makefile, Manifeste, Lockfile, `.github/actions/**`, `apps/**` und `packages/**` sind
medium. Eskalator Abhängigkeits-Manifest greift.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` auf dem Head. Das Regel-Review meldet für das Makefile „Gate-Datei geändert“ und setzt
das Label `needs-human`; damit wartet dieser Pull Request auf die Person.
ADR nötig: ja, 0001 bis 0008 (hohes Risiko, neue Frameworks und Abhängigkeiten, Abweichung von
T1.2 und T3.5 in ADR 0003).

## Umsetzung

Entscheidungen:

- Stack und Linien nach ADR 0001: Node.js 26, pnpm 12, React 19, Vite 8, TypeScript 6.0, React
  Router 8, Vitest 5, Playwright 1.65, ESLint 10, Prettier 3. `stack` in `harness/config.yml`
  bekommt `nodejs 26` und `react 19`; diese Datei ändert sonst nur eine Person, die Freigabe
  dieser Spec deckt genau diese zwei Zeilen.
- Laufzeit-Abhängigkeiten: `react`, `react-dom`, `react-router`, `@tanstack/react-query`,
  `@tanstack/react-virtual`, `@ui-sdk/react`, `@ui-sdk/core` (exakt gepinnt), `@dnd-kit/core`,
  `@dnd-kit/sortable`, `i18next`, `react-i18next`, `zod`, `msw`, `idb`, `uuid`.
- Entwicklungs-Abhängigkeiten: `typescript`, `vite`, `@vitejs/plugin-react`, `vitest`, `jsdom`,
  `fake-indexeddb`, `@testing-library/react`, `@testing-library/dom`,
  `@testing-library/user-event`, `@playwright/test`, `@axe-core/playwright`, `zod-openapi`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`,
  `eslint-plugin-jsx-a11y`, `prettier`, `@types/node`, `@types/react`, `@types/react-dom`.
- Keine Datenbank im Container und kein Kommandozeilen-Befehl für Testdaten: Abweichung von T1.2
  und T3.5 nach ADR 0003. Datenmodell hier nur der Object Store `meta` in Schema-Version 1.
- Alle Geräteprojekte laufen in Chromium mit Emulation von Viewport und Touch; `make e2e` nimmt
  kein `app-lock.sh`, weil jeder Lauf einen freien Port und eigene Ausgabeverzeichnisse hat.

Dateien:

- `package.json`: neu, Wurzel des Workspace, `packageManager`, `engines.node`, Skripte
- `pnpm-workspace.yaml`: neu, Pakete und `minimumReleaseAge`, `blockExoticSubdeps`, `trustPolicy`
- `pnpm-lock.yaml`: neu
- `.nvmrc`: neu, `26`
- `tsconfig.base.json`: neu, strikte Einstellungen für alle Pakete
- `eslint.config.js`: neu, Regeln für alle Pakete, darunter `jsx-a11y`, `react-hooks`, kein Text direkt in JSX, keine Kommentare im Code
- `.prettierrc.json`: neu
- `.prettierignore`: neu
- `vercel.json`: neu, Build von `apps/web`, Ausgabe `apps/web/dist`, Rewrite auf `index.html`
- `Makefile`: ändern, Targets `test`, `typecheck`, `lint`, `e2e`, `dev`, `format`
- `.gitignore`: ändern, `dist/`, `playwright-report/`, `test-results/`
- `.gitattributes`: ändern, `apps/web/public/mockServiceWorker.js` und `pnpm-lock.yaml` als `linguist-generated=true`
- `README.md`: ändern, Zweck, Start-Befehle, Verweis auf die Roadmap
- `src/.gitkeep`: löschen
- `scripts/check-messages.ts`: neu, meldet fehlende und unbenutzte Textschlüssel
- `scripts/check-messages.test.ts`: neu
- `scripts/free-port.ts`: neu, gibt einen freien Port aus
- `scripts/tsconfig.json`: neu, Typprüfung der Skripte in `make typecheck`
- `apps/web/package.json`: neu
- `apps/web/index.html`: neu
- `apps/web/tsconfig.json`: neu
- `apps/web/vite.config.ts`: neu, auch Konfiguration von Vitest
- `apps/web/playwright.config.ts`: neu, fünf Geräteprojekte, `webServer` mit `vite preview` auf dem Port aus der Umgebung
- `apps/web/public/mockServiceWorker.js`: neu, erzeugt von `msw init`
- `apps/web/src/main.tsx`: neu, startet den Worker, dann Query-Client, i18n und Router; ohne Worker der Hinweis-Bildschirm
- `apps/web/src/app/router.tsx`: neu, sammelt `features/*/route.tsx` mit `import.meta.glob`
- `apps/web/src/app/router.test.tsx`: neu
- `apps/web/src/app/NotFoundScreen.tsx`: neu
- `apps/web/src/app/UnsupportedBrowserScreen.tsx`: neu, Hinweis ohne Service Worker
- `apps/web/src/app/messages/de.json`: neu
- `apps/web/src/app/messages/en.json`: neu
- `apps/web/src/api/http.ts`: neu, `fetch` mit Prüfung der Antwort gegen ein Schema und Fehler aus `Problem`
- `apps/web/src/i18n/i18n.ts`: neu, lädt `messages` je Feature mit `import.meta.glob`, Sprache aus dem Browser, Rückfall Deutsch
- `apps/web/src/features/start/route.tsx`: neu
- `apps/web/src/features/start/StartScreen.tsx`: neu
- `apps/web/src/features/start/StartScreen.test.tsx`: neu
- `apps/web/src/features/start/messages/de.json`: neu
- `apps/web/src/features/start/messages/en.json`: neu
- `apps/web/src/test/setup.ts`: neu, Mock-API-Server und `fake-indexeddb` für Vitest
- `apps/web/e2e/start.spec.ts`: neu
- `apps/web/e2e/unsupported-browser.spec.ts`: neu
- `packages/schema/package.json`: neu
- `packages/schema/tsconfig.json`: neu
- `packages/schema/src/index.ts`: neu
- `packages/schema/src/status.ts`: neu, Schema `DemoStatus`
- `packages/schema/src/problem.ts`: neu, Schema `Problem` nach RFC 9457 mit `errorCode`
- `packages/mock-api/package.json`: neu
- `packages/mock-api/tsconfig.json`: neu
- `packages/mock-api/src/index.ts`: neu, sammelt `*/handlers.ts` mit `import.meta.glob`, Rückfall-Handler für 404
- `packages/mock-api/src/browser.ts`: neu, `setupWorker`
- `packages/mock-api/src/node.ts`: neu, `setupServer` für Vitest
- `packages/mock-api/src/db/database.ts`: neu, öffnet IndexedDB mit `idb`, Schema-Version 1, Object Store `meta`
- `packages/mock-api/src/platform/problem.ts`: neu, baut Antworten `application/problem+json`
- `packages/mock-api/src/status/handlers.ts`: neu, `GET /api/status`
- `packages/mock-api/src/status/status.test.ts`: neu
- `harness/config.yml`: ändern, nur die Liste `stack`
- `.github/actions/setup/action.yml`: ändern, pnpm, Node.js aus `.nvmrc`, `pnpm install --frozen-lockfile`, Playwright Chromium
- `.github/dependabot.yml`: ändern, Eintrag npm im Verzeichnis `/`
- `project-rules/frontend.md`: ändern, ausfüllen
- `project-rules/backend.md`: ändern, beschreibt die Mock-API
- `project-rules/testing.md`: ändern, ausfüllen
- `docs/architecture/overview.md`: ändern, ausfüllen
- `docs/roadmap.md`: ändern, Verweise auf die ADRs, Stand der Voraussetzungen
- `docs/adr/README.md`: ändern, Zeilen 0001 bis 0008
- `docs/adr/0001-stack-react-monorepo.md`: neu
- `docs/adr/0002-zod-als-vertrag.md`: neu
- `docs/adr/0003-daten-im-browser-mit-msw-und-indexeddb.md`: neu
- `docs/adr/0004-demo-ohne-konto.md`: neu
- `docs/adr/0005-statisches-hosting-auf-vercel.md`: neu
- `docs/adr/0006-zustand-im-frontend.md`: neu
- `docs/adr/0007-ui-bausteine-mit-ui-sdk.md`: neu
- `docs/adr/0008-drag-and-drop-mit-dnd-kit.md`: neu
- `docs/specs/0001-grundgeruest.md`: neu

Schritte:

1. Workspace anlegen: `package.json`, `pnpm-workspace.yaml`, `.nvmrc`, `tsconfig.base.json`, die
   drei Pakete mit ihren Manifesten. Alle Abhängigkeiten aus `Entscheidungen` installieren; das
   UI SDK auf die neueste Version pinnen, die `minimumReleaseAge` erfüllt.
2. `packages/schema`: `DemoStatus` und `Problem`.
3. `packages/mock-api`: Datenbank mit Schema-Version 1, Handler-Registrierung, `GET /api/status`,
   Rückfall 404, Einstiege für Browser und Node. `msw init` erzeugt
   `apps/web/public/mockServiceWorker.js`.
4. `apps/web`: `main.tsx` wartet auf den Worker, dann Query-Client, i18n, Router. Startbildschirm
   mit Lade-, Fehler- und Erfolgszustand, Bildschirm „Seite nicht gefunden“. Elemente, die die
   End-to-End-Tests bedienen, tragen `data-testid`.
5. ESLint, Prettier und `scripts/check-messages.ts`; Vitest-Setup; Tests zu A5 bis A7, A9, A10.
6. Playwright-Konfiguration mit fünf Projekten, `scripts/free-port.ts`, `apps/web/e2e/start.spec.ts`.
7. Makefile-Targets; `.gitignore`, `.gitattributes`; `src/.gitkeep` löschen.
8. `vercel.json`; Setup-Action; Dependabot; `stack` in `harness/config.yml`.
9. `project-rules/*.md`, `docs/architecture/overview.md`, `README.md` ausfüllen.
10. `make check` und `make e2e`; für A11 zwei Läufe von `make e2e` zur selben Zeit in zwei
    Worktrees.

Tests:

| Kriterium | Test |
|---|---|
| A1 | Aufruf: frischer Klon in einem Scratch-Verzeichnis, `pnpm install`, `make check`; README lesen |
| A2 | Aufruf: `make test`, `make typecheck`, `make lint`; je ein absichtlicher Fehler in einer Arbeitskopie beendet das Target mit Fehler |
| A3 | `apps/web/e2e/start.spec.ts`: shows the demo status on the start screen (alle Geräteprojekte); Aufruf `make dev` und Browser für den Dev-Server |
| A4 | `apps/web/e2e/start.spec.ts`: keeps the creation time after a reload; shows a new creation time in a new context |
| A5 | `packages/mock-api/src/status/status.test.ts`: creates the status on the first call; returns the same status on the second call |
| A6 | `packages/mock-api/src/status/status.test.ts`: answers an unknown api path with problem details |
| A7 | `apps/web/src/features/start/StartScreen.test.tsx`: shows the loading state; shows the error state and loads again on retry |
| A8 | `apps/web/e2e/start.spec.ts`: shows the not found screen for an unknown path |
| A9 | `apps/web/src/app/router.test.tsx`: registers the route of every feature directory; `packages/mock-api/src/status/status.test.ts`: registers the handlers of every feature directory |
| A10 | `scripts/check-messages.test.ts`: reports a key missing in one language; reports an unused key |
| A11 | Aufruf: `make e2e`; zwei Läufe zur selben Zeit in zwei Worktrees |
| A12 | Aufruf: `gh pr checks` |
| A13 | Browser: Vorschau-URL des Pull Requests, `/` und `/gibt-es-nicht` |
| A14 | Aufruf: `make deps`; `grep` in `.nvmrc`, `package.json`, `.github/actions/setup/action.yml` |
| A15 | Aufruf: `grep -n TODO project-rules docs/architecture/overview.md`; `.github/dependabot.yml` lesen |
| A16 | `apps/web/e2e/unsupported-browser.spec.ts`: shows the hint when the service worker does not start (alle Geräteprojekte, Kontext mit `serviceWorkers: 'block'`) |

Testdaten-Zustände: nur `fresh` (neuer Browser-Kontext, leere IndexedDB). Contracts: keine neu
zu erzeugen.

## Offene Fragen

- [x] Vercel Authentication für Vorschau-Deploys: Neue Vercel-Projekte schützen Vorschau-URLs
  mit einer Anmeldung. Abschalten oder A13 als „nicht prüfbar“ führen? → Die Person schaltet den
  Schutz im Vercel-Projekt ab (Settings → Deployment Protection). (Morten Möller, 2026-12-07)
- [x] Browser der Geräteprojekte: alle fünf in Chromium mit Emulation, oder `phone` und die
  Tablet-Projekte in WebKit? → Alle in Chromium. (Morten Möller, 2026-12-07)
- [x] `@lhci/cli` ist unter `trustPolicy: no-downgrade` nicht installierbar
  (`chromium-bidi@157.0.8090-0` über `lighthouse` und `puppeteer-core` hat keine
  Provenance-Attestation). Weglassen oder `trustPolicyExclude`? → In 0001 weglassen, kein
  `trustPolicyExclude`. Spec 0013 installiert es später oder nimmt ein anderes Werkzeug.
  (Morten Möller, 2026-12-07)
- [x] `make deps` meldet `GHSA-3924-r96c-gp9w` in `minimatch 11.0.9` (über `eslint`); die
  korrigierte Version 11.0.10 erfüllt `minimumReleaseAge` erst ab 2026-12-07 20:39 Uhr (Berlin).
  Warten, `minimumReleaseAgeExclude` oder Eintrag in `osv-scanner.toml`? → Den Pull Request
  sofort öffnen; `pnpm update minimatch` folgt nach 20:39 Uhr als eigener Commit. Bis dahin
  schlägt `gates (deps)` fehl. Keine Ausnahme in `pnpm-workspace.yaml`, kein Eintrag in
  `osv-scanner.toml`. (Morten Möller, 2026-12-07)
- [x] `gates (deps)` liest mit osv-scanner v2.0.2 nur 17 von 435 Paketen aus `pnpm-lock.yaml`.
  Version heben, hier oder in einer eigenen Spec? → `OSV_VERSION` in
  `.github/actions/setup/action.yml` auf `v2.7.1`, in diesem Pull Request als eigener Commit
  zusammen mit dem Update von `minimatch`. (Morten Möller, 2026-12-07)
- [x] Startet der Service Worker nicht, bleibt die Seite leer. Was zeigt die Seite? → Einen
  Hinweis-Bildschirm, dass die Demo einen Browser mit Service Worker braucht, in der Sprache
  der Seite (Deutsch oder Englisch); Kriterium A16 mit Test. (Morten Möller, 2026-12-07)
- [x] `scripts/tsconfig.json` steht nicht in der Dateiliste. → In Ordnung, nachgetragen.
  (Morten Möller, 2026-12-07)
- [x] Version in `packageManager`? → Die neueste Version von pnpm 12, die `minimumReleaseAge`
  erfüllt: 12.25.1. (Morten Möller, 2026-12-07)

## Verifikationsplan

- make check
- make e2e (alle fünf Geräteprojekte), zwei Läufe zur selben Zeit in zwei Worktrees
- betroffene Tests: `packages/mock-api/src/status/status.test.ts`,
  `apps/web/src/features/start/StartScreen.test.tsx`, `apps/web/src/app/router.test.tsx`,
  `scripts/check-messages.test.ts`, `apps/web/e2e/start.spec.ts`,
  `apps/web/e2e/unsupported-browser.spec.ts`
- Browser: Startbildschirm und „Seite nicht gefunden“ auf der Vorschau-URL von Vercel; Startbildschirm im Dev-Server

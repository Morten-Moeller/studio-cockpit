---
id: "0013"
title: Performance
status: approved
risk: high
adrs: ["0013"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: "freigegeben in der Session"
---

# Performance

## Ziel

Die Qualitätsziele der Roadmap zur Performance (LCP unter 2,5 s, INP unter 200 ms, CLS unter 0,1
bei mobiler Emulation, festes Budget für das initiale JavaScript) werden in der CI gemessen statt
behauptet. Lazy Routes nehmen die Bildschirme der Features aus dem initialen JavaScript (heute
318,6 KiB gzip, danach 206,9 KiB). Das Budget ist ein blockierendes Gate im Production-Build; die
Core Web Vitals misst ein eigener Workflow mit festem Profil auf dem Production-Build und meldet
sie im Pull Request. Gelöst ist es, wenn `make typecheck` bei überschrittenem Budget fehlschlägt,
`make perf` die drei Werte je Seite misst und beide Ergebnisse im Pull Request sichtbar sind.

## Scope

### Enthalten

- Lazy Routes: Die fünf Dateien `route.tsx` (`start`, `dashboard`, `orders`, `gallery`,
  `briefing`) laden ihre Bildschirme über das Feld `lazy` des Route-Objekts von React Router 8
  (`lazy: { Component }`); kein statischer Import eines Bildschirms mehr. `navigation` bleibt in
  `route.tsx` und importiert nur das Icon, damit Navigation und Befehlspalette der Shell ohne
  einen Route-Chunk stehen. `router.tsx` sammelt `route.tsx` weiter eager mit
  `import.meta.glob` (die Pfade der Routen braucht der Router vor dem ersten Rendern).
- `main.tsx` erstellt den Router vor dem Start der Mock-API, damit der Chunk der ersten Route
  parallel zum Mock-API-Chunk lädt und nicht danach.
- Vite schreibt das Build-Manifest (`build.manifest: true`, `apps/web/dist/.vite/manifest.json`).
- Skript `scripts/check-bundle-budget.ts`: liest Manifest und Dateien aus `apps/web/dist`, misst
  zwei Gruppen (gzip Stufe 9 und Brotli mit `node:zlib`, Rohgröße), listet jeden dynamischen
  Einstieg, gibt eine Tabelle aus und endet mit Exit-Code 1 bei überschrittenem Budget.
  - Initiales JavaScript: der Einstieg `index.html` und alle statischen Importe (das, was
    `index.html` als `script` und `modulepreload` lädt).
  - Mock-API-Chunk: der dynamische Import von `packages/mock-api/src/browser.ts` mit seinen
    Importen außerhalb des initialen JavaScripts. `main.tsx` wartet vor dem ersten Rendern auf
    ihn, deshalb steht er auf dem kritischen Pfad.
- `make typecheck` ruft das Skript nach dem Production-Build auf; damit läuft das Budget in
  `make check` und in der Pflicht-Prüfung `gates (typecheck)`.
- Messung der Core Web Vitals mit Playwright (vorhandene Abhängigkeit `@playwright/test`) und
  `PerformanceObserver` im Browser, mobile Emulation, CPU- und Netzwerk-Drosselung über CDP, auf
  dem Production-Build mit `vite preview`. Eigene Playwright-Konfiguration in
  `apps/web/e2e/performance/`, damit `make e2e` die Messung nicht in fünf Projekten parallel
  ausführt.
- Make-Target `perf` und Workflow `.github/workflows/performance.yml` mit dem Job
  `performance (web-vitals)`; Tabelle der Werte in der Job-Zusammenfassung.
- `project-rules/frontend.md`: Regel für Lazy Routes und das Budget. `project-rules/testing.md`:
  Ebene „performance“, Budget-Regel, Bereich `apps/web/e2e/performance/`, Nachtrag aus Spec 0011
  zu `File` und `FormData` in `apps/web/src/test/setup.ts`. `docs/architecture/overview.md`:
  Route-Chunks.
- ADR 0013 (Bundle-Budget, Lazy Routes und Web Vitals in der CI) und Zeile in
  `docs/adr/README.md`.

### Nicht enthalten

- Rendern vor dem Start des Service Workers, Skelett in `apps/web/index.html`, kleinerer
  Mock-API-Chunk (`tldts` über `tough-cookie` in `msw`): Hebel für LCP bei langsamem Netz,
  Folge-Spec.
- Eigene Anzeige, wenn ein Route-Chunk nicht lädt (etwa nach einem neuen Deploy mit neuen
  Dateinamen): React Router zeigt seine Standard-Fehlerseite; gilt heute schon für die Chunks
  der Widgets. Folge-Spec, falls die Demo das braucht.
- Vorladen der Route-Chunks beim Hover oder Fokus eines Navigationslinks.
- Änderungen an `apps/web/src/app/router.tsx`, `apps/web/src/shell/`, den Bildschirmen der
  Features, `apps/web/playwright.config.ts`, `apps/web/tsconfig.json`, `package.json`,
  `apps/web/package.json`, `pnpm-lock.yaml`, `harness/gates.mk`,
  `.github/workflows/quality-gates.yml`, `harness/github/ruleset.json`, `harness/config.yml`,
  `docs/roadmap.md`.
- Lighthouse CI (`@lhci/cli`, siehe Spec 0001: unter `trustPolicy: no-downgrade` nicht
  installierbar) und das Paket `web-vitals`.
- Messung auf der Vorschau von Vercel; Felddaten (RUM).

## Begriffe

Diese Spec verwendet keine Fachbegriffe. Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Initiales JavaScript | Einstieg aus `index.html` und alle statischen Importe laut Build-Manifest |
| Mock-API-Chunk | Der Chunk des dynamischen Imports von `packages/mock-api/src/browser.ts` mit seinen Importen außerhalb des initialen JavaScripts |
| Route-Chunk | Der Chunk eines Bildschirms, den eine `route.tsx` über `lazy` lädt, mit seinen Importen außerhalb des initialen JavaScripts |
| Budget | Obergrenze einer Gruppe in KiB (1 KiB = 1024 Byte) nach gzip Stufe 9 |
| Messprofil | Viewport, Eingabeart, CPU-Faktor und Netzwerk einer Messung (Werte unter `Umsetzung`) |
| Kalter Lauf | Ein Seitenaufruf in einem neuen Browser-Kontext: leerer Cache, kein Service Worker, Beispieldaten neu |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `node scripts/check-bundle-budget.ts` gibt für `apps/web/dist` je Gruppe (initiales JavaScript, Mock-API-Chunk) Rohgröße, gzip und Brotli in KiB, das Budget und den Rest aus und endet mit 0, wenn beide Gruppen im Budget liegen. | Test, Aufruf |
| A2 | Budgets (gzip Stufe 9): initiales JavaScript höchstens 230 KiB (235 520 Byte), Mock-API-Chunk höchstens 210 KiB (215 040 Byte). Liegt eine Gruppe darüber, endet das Skript mit 1 und nennt Gruppe, Wert und Budget. Stand 757a5b4 mit Lazy Routes (Prototyp): 211 847 Byte (206,9 KiB) und 193 616 Byte (189,1 KiB). | Test, Aufruf |
| A3 | Fehlt `apps/web/dist/.vite/manifest.json`, fehlt der dynamische Einstieg `packages/mock-api/src/browser.ts` im Manifest oder liegt sein Chunk im initialen JavaScript, endet das Skript mit 1 und einer Meldung mit dem Befehl `make typecheck`. | Test |
| A4 | Die Ausgabe listet jeden dynamischen Einstieg mit gzip-Größe: die Bildschirme der fünf Features, die vier Widgets unter `apps/web/src/features/widgets/` und die Mock-API. Liegt der Chunk eines dynamischen Einstiegs im initialen JavaScript (Bildschirm zusätzlich statisch importiert), endet das Skript mit 1 und nennt den Einstieg. | Test, Aufruf |
| A5 | `make typecheck` führt nach dem Production-Build das Budget-Skript aus und endet mit einem Fehler, wenn das Budget überschritten ist; `make check` und `gates (typecheck)` zeigen die Tabelle. | Aufruf (Arbeitskopie mit Budget 100 KiB, CI-Log) |
| A6 | Lazy Routes: Jedes Route-Objekt unter der Shell außer `path: '*'` hat `lazy` und weder `element` noch `Component`, auch die Kinder von `/briefing`; keine `route.tsx` importiert eine Datei `*Screen.tsx` statisch. `navigationEntries` enthält weiter die vier Einträge Start, Dashboard, Aufträge, Briefing mit `order` 0 bis 3. | Test |
| A7 | Im Browser zeigt `/` die Navigation der Shell mit allen Einträgen, ohne den Route-Chunk von „Aufträge“ zu laden; erst ein Tippen oder Klicken auf `shell-nav-link` „Aufträge“ lädt ihn und zeigt die Liste. Navigation, Befehlspalette und „Seite nicht gefunden“ bleiben auf allen fünf Geräteprojekten wie vorher (vorhandene Specs grün). | End-to-End (`/verify` im Browser) |
| A8 | `apps/web/src/main.tsx` ruft `createAppRouter()` vor `startMockApi()` auf und übergibt diesen Router an `RouterProvider`; zeigt der Browser `UnsupportedBrowserScreen`, ändert sich nichts. | Aufruf (`grep`), Code-Review, End-to-End `unsupported-browser.spec.ts` |
| A9 | `make perf` baut die Anwendung, startet `vite preview` auf einem freien Port und misst `/`, `/dashboard` und `/auftraege` mit je fünf kalten Läufen im Messprofil „Gate“; je Seite eine Interaktion (`/` und `/dashboard`: Tippen auf den `shell-nav-link` „Aufträge“; `/auftraege`: Tippen auf den ersten `orders-row-link`). Ausgabe: Tabelle mit dem Median von LCP (ms), INP (ms) und CLS je Seite. | Aufruf |
| A10 | `make perf` endet mit einem Fehler, wenn der Median einer Seite im Messprofil „Gate“ LCP ≥ 2500 ms, INP ≥ 200 ms oder CLS ≥ 0,1 erreicht; die Meldung nennt Seite, Wert und Grenze. Die Werte im Messprofil „Langsames 4G“ (drei Läufe je Seite) stehen in der Tabelle und beenden den Lauf nie mit Fehler. | Aufruf |
| A11 | Die Messung setzt den Netzwerk-Simulator über das E2E-Setup auf `{ latencyMs: 0, errorRatePercent: 0, offline: false }` mit `demoState: 'example-data'`; ein Worker, keine Wiederholung (`retries: 0`), keine feste Pause (Warten auf `start-screen`, `dashboard-grid`, `orders-row-link` und das Ergebnis der Interaktion). | Aufruf (`grep`), Code-Review |
| A12 | `.github/workflows/performance.yml` startet bei `pull_request` (nicht Entwurf) und `push` auf `main` den Job `performance (web-vitals)` mit `permissions: contents: read`, der Setup-Action und `make perf`, schreibt die Tabelle nach `$GITHUB_STEP_SUMMARY` und verwendet kein Secret. Im Pull Request dieser Spec ist der Job grün. | Aufruf (`gh pr checks`, `grep -E 'secrets\.\|continue-on-error'` ohne Treffer) |
| A13 | `make e2e` führt die Messung nicht aus (Dateien `*.perf.ts` passen nicht zu `testMatch` von `apps/web/playwright.config.ts`); die vorhandenen End-to-End-Specs bleiben grün. | Aufruf (`make e2e`) |
| A14 | `project-rules/testing.md` nennt die Ebene „performance“ (`make perf`, Messprofile, Grenzen), das Budget-Skript in `make typecheck`, die Regel „Ein höheres Budget oder eine weichere Grenze ist eine Gate-Änderung mit Zeile `Gate-Änderung:` im PR“, den Bereich `apps/web/e2e/performance/` und den Absatz zu `File` und `FormData` in `apps/web/src/test/setup.ts` (Text unter `Umsetzung`). | Aufruf (`grep`) |
| A15 | `project-rules/frontend.md` nennt die Regel „`route.tsx` lädt Bildschirme nur über `lazy`; `navigation` importiert nur das Icon“ (geprüft: `apps/web/src/app/router.test.tsx`) und die Budgets aus A2 mit Verweis auf `make typecheck`; `docs/architecture/overview.md` nennt die Route-Chunks. | Aufruf (`grep`) |
| A16 | `docs/adr/0013-bundle-budget-und-web-vitals-in-der-ci.md` (Status `accepted`) steht mit einer Zeile in `docs/adr/README.md`; `make help` listet `perf`. | Aufruf |

## Contracts

keine. Keine Datei unter `contracts/`, keine Änderung an Schemas oder Handlern.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: high
files: 21, changed lines: 0
  high    .github/workflows/performance.yml  (.github/workflows/**)
  medium  apps/web/e2e/performance/playwright.config.ts  (apps/**)
  medium  apps/web/e2e/performance/web-vitals.perf.ts  (apps/**)
  medium  apps/web/e2e/shell.spec.ts  (apps/**)
  medium  apps/web/src/app/router.test.tsx  (apps/**)
  medium  apps/web/src/features/briefing/route.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/route.tsx  (apps/**)
  medium  apps/web/src/features/gallery/route.tsx  (apps/**)
  medium  apps/web/src/features/orders/route.tsx  (apps/**)
  medium  apps/web/src/features/start/route.tsx  (apps/**)
  medium  apps/web/src/main.tsx  (apps/**)
  medium  apps/web/vite.config.ts  (apps/**)
  low     docs/adr/0013-bundle-budget-und-web-vitals-in-der-ci.md  (docs/**)
  low     docs/adr/README.md  (docs/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/specs/0013-performance.md  (docs/**)
  medium  Makefile  (Makefile)
  medium  project-rules/frontend.md  (project-rules/**)
  medium  project-rules/testing.md  (project-rules/**)
  low     scripts/check-bundle-budget.test.ts  (**/*.test.*)
  medium  scripts/check-bundle-budget.ts  ((no pattern))
```

Stufe: high
Begründung: Der neue Workflow unter `.github/workflows/**` ist high. `Makefile` ist Gate-Datei:
`review-rules` meldet „Gate-Datei geändert“, `ai-review.yml` setzt das Label `needs-human`, damit
wartet der Pull Request auf die Person (G2 zurück trotz `human_gate_for: ""`). Durch die
Gate-Dateien läuft im Pull Request auch `gates (deps)` (`gate-scope.sh`). Kein Manifest, kein
Lockfile, keine neue Abhängigkeit. Die Spec läuft allein in Welle 8 (Roadmap, umgeplant
Welle 7): Das Budget würde parallele Pull Requests blockieren, und die Lazy Routes ändern die
`route.tsx` aller Features. Die Einstufung mit `--files-from` prüft keine Schlüsselwörter; die
geplanten Zeilen brauchen keines aus `keywords` in `harness/risk-matrix.yml` (der Workflow liest
kein Secret und keine Variable mit solchem Namen) und keinen `gate_marker` (kein
`continue-on-error: true`, kein `.skip(`).
Gates: G0 und G1 mit der Freigabe dieser Spec. G2: Label `human-approved` wegen `needs-human`.
G3: Status `verified` auf dem Head (`verify_required_for: high`). Reviews: Code, Sicherheit,
Architektur.
ADR nötig: ja, 0013 (Bedingung 1: hohes Risiko; Bedingung 4: Optionen mit Wirkung auf Build, CI
und alle Features; Bedingung 5: `project-rules/frontend.md` ändert die Regel für `route.tsx`).
Keine Abweichung von `harness/architecture.md` oder `harness/testing.md`; T4.4 (keine
Wiederholung in der CI) gilt, deshalb Median statt `retries`. `Ersetzt Grundregeln: keine`.

## Umsetzung

Entscheidungen:

- Lazy Routes über `lazy: { Component }` im Route-Objekt (React Router 8.5) in den fünf `route.tsx`; `navigation` bleibt dort (nur Icon, keine eigene Datei `navigation.ts`), `router.tsx` und Shell unverändert; `main.tsx` erstellt den Router vor `startMockApi()`. Ersparnis: initiales JavaScript −111,7 KiB gzip, Startpfad von `/` −79,6 KiB.
- Budget gzip Stufe 9 nach Lazy Routes mit etwa 10 % Reserve: initiales JavaScript ≤ 230 KiB (Ist 206,9), Mock-API-Chunk ≤ 210 KiB (Ist 189,1, enthält jetzt den gemeinsamen Chunk aus `packages/schema` mit `zod`); blockierend über `make typecheck`; ein höheres Budget ist eine Gate-Änderung.
- Skript im Wurzelverzeichnis `scripts/` statt `apps/web/scripts/` (Roadmap-Bereich): dort laufen `scripts/*.test.ts` in `make test`, `scripts/tsconfig.json` in `make typecheck` und der Bereich steht in `project-rules/testing.md`; keine neue Konfiguration.
- Web Vitals mit Playwright, `PerformanceObserver` und CDP-Drosselung, eigene Konfiguration in `apps/web/e2e/performance/`, eigener Workflow `performance.yml`; Profil „Gate“: 390 × 844, `isMobile`, `hasTouch`, `deviceScaleFactor` 3, CPU 4×, 9 Mbit/s ab, 1,5 Mbit/s auf, 40 ms; Profil „Langsames 4G“: CPU 4×, 1,6 / 0,75 Mbit/s, 150 ms, nur Bericht (Gate-Profil und Pflicht-Prüfung: `Offene Fragen`).
- ADR 0013 (Nummer frei, 0013 läuft allein in Welle 8, keine Kollision mit `docs/adr/README.md`); keine neue Abhängigkeit, kein Lockfile.

Messung am 2026-12-08 (Build ins Scratchpad mit `vite build --manifest`, gzip Stufe 9 mit
`node:zlib`):

| Gruppe | main 757a5b4 | mit Lazy Routes (Prototyp) | Budget |
|---|---|---|---|
| Initiales JavaScript | 326 252 B (318,6 KiB) | 211 847 B (206,9 KiB) | 230 KiB |
| Mock-API-Chunk | 166 224 B (162,3 KiB) | 193 616 B (189,1 KiB) | 210 KiB |
| Startpfad `/` (initial, Mock-API, Route `start`) | 480,9 KiB | 401,3 KiB | – |

Route-Chunks im Prototyp (gzip, mit dem gemeinsamen Chunk `packages/schema`/`zod` von 26,8 KiB):
`start` 32,1, `gallery` 25,8, `briefing` 37,6 (Liste) und 44,6 (Formular), `dashboard` 50,8,
`orders` 89,2 KiB. Seit dem Entwurf (69989d8: 271,9 KiB initial) haben 0007 und 0012 das initiale
JavaScript um 46,7 KiB wachsen lassen; ohne Lazy Routes läge es über jedem sinnvollen Budget.

LCP (Median, lokal auf Apple Silicon, Playwright mit CDP-Drosselung, nur Richtwert für den
CI-Runner), main 757a5b4 → Prototyp mit Lazy Routes und Router vor `startMockApi()`:

| Seite | „Gate“ (5 Läufe) | „Langsames 4G“ (3 Läufe) |
|---|---|---|
| `/` | 980 → 852 ms | 3476 → 2996 ms |
| `/dashboard` | 980 → 892 ms | 3476 → 3176 ms |
| `/auftraege` | 996 → 964 ms | 3504 → 3448 ms |

INP und CLS stammen aus dem Entwurf (69989d8, vor 0007 und 0012): INP 24 bis 32 ms, CLS 0 bis
0,01 im Profil „Gate“. In allen Läufen ist FCP gleich LCP: Vor dem Start des Service Workers
zeichnet die Seite nichts, weil `main.tsx` vor `createRoot` auf `startDemo()` wartet. Mit Lazy
Routes rendert auch die Shell erst, wenn der Route-Chunk geladen ist (Router noch nicht
initialisiert); deshalb muss `router.test.tsx` auf `shell-main` warten.

Text für `project-rules/testing.md` (Additions): `apps/web/src/test/setup.ts` setzt
`globalThis.File` auf `File` aus `node:buffer` und `globalThis.FormData` auf den Konstruktor, den
`new Response(new URLSearchParams()).formData()` liefert (`FormData` von Node). Grund: `fetch` in
Node nimmt die `File`- und `FormData`-Objekte von jsdom nicht als Multipart-Körper an; mit den
Klassen von Node sendet `sendForm` ein echtes `multipart/form-data`, das die Handler der Mock-API
lesen (Spec 0011). Ein Test baut `File` und `FormData` deshalb ohne Import mit den globalen
Klassen.

Dateien:

- `apps/web/src/features/start/route.tsx`: ändern, `route` mit `lazy: { Component }` für `StartScreen`, kein statischer Import des Bildschirms; `navigation` unverändert
- `apps/web/src/features/dashboard/route.tsx`: ändern, ebenso für `DashboardScreen`
- `apps/web/src/features/orders/route.tsx`: ändern, ebenso für `OrdersScreen`
- `apps/web/src/features/gallery/route.tsx`: ändern, ebenso für `GalleryScreen` (keine Navigation)
- `apps/web/src/features/briefing/route.tsx`: ändern, Kinder `index` mit `DraftListScreen` und `:draftId` mit `BriefingScreen` je über `lazy`
- `apps/web/src/app/router.test.tsx`: ändern, neuer Fall „loads every feature screen lazily“ (A6), Navigation in Reihenfolge, Warten auf `shell-main` mit `findByTestId`
- `apps/web/src/main.tsx`: ändern, `const router = createAppRouter()` vor `await startMockApi()`
- `apps/web/e2e/shell.spec.ts`: ändern, Fall „loads the orders screen only when it is opened“ (Anfragen an `/assets/OrdersScreen-` über `page.on('request')`)
- `apps/web/vite.config.ts`: ändern, `build: { manifest: true }`
- `scripts/check-bundle-budget.ts`: neu, reine Funktion `measureBundle(manifest, readFile)` mit Gruppen, Größen, dynamischen Einstiegen und Verstößen; Einstieg liest `apps/web/dist`, gibt die Tabelle aus, Exit-Code 1 bei Verstoß oder fehlendem Manifest
- `scripts/check-bundle-budget.test.ts`: neu, tabellarisch mit kleinem Manifest und erzeugten Inhalten
- `apps/web/e2e/performance/playwright.config.ts`: neu, `testDir` dieses Verzeichnis, `testMatch: '*.perf.ts'`, `workers: 1`, `retries: 0`, `outputDir` `test-results/performance`, `webServer` mit `vite preview` im Verzeichnis `apps/web` auf `E2E_PORT` (Abbruch mit Hinweis ohne `E2E_PORT` wie die Haupt-Konfiguration)
- `apps/web/e2e/performance/web-vitals.perf.ts`: neu, ein Test je Seite; je Lauf `browser.newContext()` mit Profil, E2E-Setup per `addInitScript` (Schlüssel aus `E2eSetupKey`), `PerformanceObserver` für `largest-contentful-paint`, `layout-shift` ohne `hadRecentInput` und `event` mit `interactionId` (`durationThreshold: 16`); CDP `Emulation.setCPUThrottlingRate` und `Network.emulateNetworkConditions`; Median, Tabelle auf stdout und bei gesetztem `GITHUB_STEP_SUMMARY` als Markdown dorthin; `expect` nur für Profil „Gate“
- `Makefile`: ändern, `typecheck` ruft nach `pnpm typecheck` `node scripts/check-bundle-budget.ts`; neues Target `perf` (Build, freier Port über `scripts/free-port.ts`, `playwright test --config e2e/performance/playwright.config.ts`)
- `.github/workflows/performance.yml`: neu, `pull_request` (Typen wie `quality-gates.yml`, ohne Entwurf) und `push` auf `main`, `permissions: contents: read`, `concurrency` je PR, Job `performance (web-vitals)` auf `ubuntu-latest`: `actions/checkout` (gleicher SHA wie `quality-gates.yml`), `./.github/actions/setup`, `make perf`
- `project-rules/testing.md`: ändern, Ebene „performance“, Budget-Regel, Bereich `apps/web/e2e/performance/`, Absatz zu `File`/`FormData` (Text oben), `sources` um die neuen Dateien
- `project-rules/frontend.md`: ändern, Regel für Lazy Routes unter „Structure“ (geprüft: `router.test.tsx`), Budgets statt „Bundle budget: Spec 0013.“, `sources` um `scripts/check-bundle-budget.ts`
- `docs/architecture/overview.md`: ändern, Absatz Registrierung: `route.tsx` lädt Bildschirme über `lazy`, ein Chunk je Bildschirm
- `docs/adr/0013-bundle-budget-und-web-vitals-in-der-ci.md`: neu
- `docs/adr/README.md`: ändern, Zeile 0013
- `docs/specs/0013-performance.md`: neu

Schritte:

1. ADR 0013 und die Zeile in `docs/adr/README.md` liegen mit der Freigabe auf dem Branch (Status `accepted`); nur anpassen, wenn die Umsetzung abweicht.
2. Lazy Routes in den fünf `route.tsx`, `main.tsx`, `router.test.tsx` (A6, A8); `make test`.
3. `build.manifest` in `vite.config.ts`; `scripts/check-bundle-budget.ts` mit Test (A1 bis A4):
   initiale Gruppe = Manifest-Eintrag mit `isEntry` und transitive `imports`; Mock-API-Gruppe =
   Eintrag `../../packages/mock-api/src/browser.ts` und seine `imports` ohne die initialen;
   Liste aller `isDynamicEntry` mit Prüfung, dass ihr `file` nicht im initialen JavaScript liegt.
   Zuerst messen: liegt das initiale JavaScript mit Lazy Routes über 220 KiB oder der
   Mock-API-Chunk über 200 KiB, hält `/implement` an und fragt nach dem Budget.
4. Makefile: `typecheck` und `perf`. `make check`; Gegenprobe A5 in einer Arbeitskopie mit
   Budget 100 KiB (nicht committen).
5. `shell.spec.ts` (A7); `make e2e` auf allen fünf Projekten grün.
6. `apps/web/e2e/performance/playwright.config.ts` und `web-vitals.perf.ts` (A9 bis A11, A13);
   `make perf` lokal.
7. `.github/workflows/performance.yml` (A12).
8. `project-rules/testing.md`, `project-rules/frontend.md`, `docs/architecture/overview.md`
   (A14, A15).
9. PR-Text mit `Gate-Änderung: neues Budget in make typecheck, neues Target perf, neuer Workflow
   performance.yml` und der Tabelle aus der CI.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `scripts/check-bundle-budget.test.ts`: measures the initial javascript and the mock api chunk; Aufruf `make typecheck` |
| A2 | `scripts/check-bundle-budget.test.ts`: reports a group above its budget (eine Zeile je Gruppe); passes at the budget exactly |
| A3 | `scripts/check-bundle-budget.test.ts`: fails without a manifest; fails when the mock api is part of the initial javascript |
| A4 | `scripts/check-bundle-budget.test.ts`: lists every dynamic entry outside the initial javascript; fails when a dynamic entry is part of the initial javascript; Aufruf: Ausgabe nennt fünf Features, vier Widgets, Mock-API |
| A5 | Aufruf: `make typecheck` mit Budget 100 KiB in einer Arbeitskopie endet ≠ 0; CI-Log `gates (typecheck)` |
| A6 | `apps/web/src/app/router.test.tsx`: loads every feature screen lazily; collects the navigation entry of every feature directory (vier Einträge, `order` 0 bis 3); shows the start screen for the root path inside the shell |
| A7 | `apps/web/e2e/shell.spec.ts`: loads the orders screen only when it is opened (alle fünf Projekte); vorhandene `shell.spec.ts`, `command-palette.spec.ts`, `start.spec.ts` grün; `/verify` im Browser: `/` → „Aufträge“ |
| A8 | Aufruf: `grep -n 'createAppRouter\|startMockApi' apps/web/src/main.tsx` (Router zuerst); `apps/web/e2e/unsupported-browser.spec.ts` grün |
| A9 | Aufruf: `make perf`; `apps/web/e2e/performance/web-vitals.perf.ts`: keeps the web vitals of the start screen / the dashboard / the orders list within the limits |
| A10 | Aufruf: `make perf` mit Grenze LCP 100 ms in einer Arbeitskopie endet ≠ 0 und nennt Seite, Wert, Grenze; Tabelle enthält die Zeilen „Langsames 4G“ |
| A11 | Aufruf: `grep -nE 'latencyMs: 0\|retries: 0\|workers: 1\|waitForTimeout' apps/web/e2e/performance/` (kein `waitForTimeout`) |
| A12 | Aufruf: `gh pr checks` zeigt `performance (web-vitals)` grün; `grep -nE 'secrets\.\|continue-on-error' .github/workflows/performance.yml` ohne Treffer |
| A13 | Aufruf: `make e2e` (Liste der Tests enthält keine `*.perf.ts`) |
| A14 | Aufruf: `grep -n 'make perf\|Gate-Änderung\|FormData' project-rules/testing.md` |
| A15 | Aufruf: `grep -n 'lazy\|230 KiB' project-rules/frontend.md`, `grep -n 'lazy' docs/architecture/overview.md` |
| A16 | Aufruf: `ls docs/adr/0013-*`, `grep 0013 docs/adr/README.md`, `make help` |

Testdaten-Zustände: Messung mit `demoState: 'example-data'` über das E2E-Setup je kaltem Lauf
(T3.5, wie `apps/web/e2e/fixtures.ts`), Netzwerk-Simulator ohne Verzögerung. `shell.spec.ts`
ohne eigenen Zustand (Standard `example-data`). Budget-Test ohne Build: Manifest und
Datei-Inhalte im Test erzeugt. Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Messprofil des Gates. Optionen: (a) „Gate“ (CPU 4×, 9 Mbit/s, 40 ms) blockiert,
  „Langsames 4G“ nur im Bericht; heute lokal LCP 0,85 bis 0,96 s mit Lazy Routes; (b)
  Lighthouse-Mobil „Langsames 4G“ (1,6 Mbit/s, 150 ms) blockiert; heute 3,0 bis 3,4 s, der Pull
  Request dieser Spec wäre rot, bis eine Folge-Spec vor dem Service Worker rendert und den
  Mock-API-Chunk verkleinert; (c) beide nur im Bericht, keine Grenze. Empfehlung: (a); nach der
  Folge-Spec (Rendern vor dem Worker, kleinerer Mock-API-Chunk) die Grenze auf „Langsames 4G“
  heben. → (a) „Gate“ blockiert, „Langsames 4G“ nur im Bericht (Morten Möller, 2026-12-08)
- [x] Blockieren die Web Vitals den Merge? Optionen: (a) nur melden: `performance (web-vitals)`
  wird bei überschrittener Grenze rot, steht aber nicht im Ruleset und hält Auto-Merge nicht
  auf; nach zehn grünen Läufen auf `main` nimmt die Person den Check in
  `harness/github/ruleset.json` auf (eigene kleine Änderung, Harness-Datei); (b) sofort Pflicht
  im Ruleset in diesem Pull Request (Harness-Datei, ohne Erfahrung mit der Streuung auf dem
  Runner; ein flackernder Pflicht-Check blockiert alle Pull Requests, T4.4 verbietet
  Wiederholungen); (c) reiner Bericht, Job immer grün. Empfehlung: (a). → (a) rot, aber kein Pflicht-Check; Aufnahme ins Ruleset nach zehn grünen Läufen auf `main` durch die Person (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check (mit Budget-Tabelle aus `make typecheck`)
- make perf (lokal) und `performance (web-vitals)` in der CI
- make e2e (alle Specs auf allen fünf Geräteprojekten, neuer Fall in `shell.spec.ts`, keine
  `*.perf.ts` im Lauf)
- betroffene Tests: `scripts/check-bundle-budget.test.ts`, `apps/web/src/app/router.test.tsx`,
  `apps/web/src/shell/*.test.tsx` (unverändert grün)
- Aufrufe: Gegenproben zu A5 und A10 in einer Arbeitskopie, `grep` zu A8, A11, A12, A14, A15,
  A16, `gh pr checks`
- Browser: `/` laden, Netzwerk-Liste ohne Chunk von `OrdersScreen`, dann „Aufträge“ öffnen
  (A7); Befehlspalette „Gehe zu Briefing“ und eine unbekannte Adresse

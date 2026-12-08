# 0013: Lazy Routes, Bundle-Budget als Build-Gate und Core Web Vitals mit Playwright in eigenem Workflow

Status: accepted
Datum: 2026-12-08
Spec: docs/specs/0013-performance.md
Ersetzt Grundregeln: keine

## Kontext

Die Roadmap verlangt bei mobiler Emulation LCP unter 2,5 s, INP unter 200 ms, CLS unter 0,1 und
ein festes Budget für das initiale JavaScript; der Wert ist offen bis Spec 0013. Gemessen wird
heute nichts. Auf `main` (757a5b4) liegt das initiale JavaScript bei 318,6 KiB gzip, weil
`apps/web/src/app/router.tsx` alle `route.tsx` eager sammelt und jede `route.tsx` ihren
Bildschirm statisch importiert; 0007 und 0012 haben es seit dem Entwurf dieser Spec um 46,7 KiB
wachsen lassen. Davor lädt `main.tsx` den Mock-API-Chunk (162,3 KiB) und wartet vor dem ersten
Rendern auf den Service Worker (ADR 0003).

Kräfte: `project-rules/frontend.md` verlangt, dass `route.tsx` `route` und `navigation` exportiert
und keine zentrale Datei ein Feature nennt. Neue Abhängigkeiten ändern `pnpm-lock.yaml`;
`@lhci/cli` ist unter `trustPolicy: no-downgrade` nicht installierbar (Spec 0001). Pflicht-Prüfungen
stehen in `harness/github/ruleset.json`; `harness/testing.md` T4.4 verbietet Wiederholungen in
der CI. Die End-to-End-Tests laufen in fünf Geräteprojekten parallel.

## Optionen

### Code-Splitting der Routen

#### Option A: Feld `lazy` im Route-Objekt, `navigation` bleibt in `route.tsx`

`route.tsx` exportiert `route` mit `lazy: { Component }` (React Router 8) statt `element`;
`navigation` importiert nur das Icon. `router.tsx` sammelt weiter eager.

- Vorteile: −111,7 KiB gzip im initialen JavaScript (Prototyp: 206,9 KiB); keine neue Datei je
  Feature, `router.tsx` und Shell bleiben; React Router lädt den Chunk vor dem Wechsel, kein
  `Suspense` nötig.
- Nachteile: Die Shell rendert erst, wenn der Route-Chunk der ersten Seite geladen ist; ohne
  Änderung an `main.tsx` lädt er erst nach dem Mock-API-Chunk.

#### Option B: `React.lazy` mit `Suspense` im `element`

- Vorteile: bekanntes Muster (Widgets, ADR 0011).
- Nachteile: eine Grenze mit Ladeanzeige je Route; die Shell zeigt beim Wechsel einen leeren
  Bereich statt der alten Seite.

#### Option C: eigene Datei `navigation.ts` je Feature, `route.tsx` lazy über `import.meta.glob`

- Vorteile: `route.tsx` ganz aus dem initialen JavaScript.
- Nachteile: Der Router braucht die Pfade vor dem ersten Rendern, also doch eine eager Datei je
  Feature; zwei Dateien je Feature und eine neue Regel für keinen messbaren Gewinn.

#### Option D: eager lassen

- Vorteile: keine Änderung an den Features.
- Nachteile: Ein Budget müsste über 350 KiB liegen und wüchse mit jedem Feature.

### Budget

#### Option A: Skript nach dem Build in `make typecheck`

- Vorteile: blockierend über die vorhandene Pflicht-Prüfung `gates (typecheck)`; kein Eingriff in
  `harness/`; reine Funktion, tabellarisch testbar.
- Nachteile: `Makefile` ist Gate-Datei, der Pull Request braucht `human-approved`.

#### Option B: eigenes Gate in `harness/gates.mk` und Matrix von `quality-gates.yml`

- Vorteile: eigene Prüfung im Pull Request.
- Nachteile: Harness-Dateien und Ruleset; Abweichung vom Harness für ein Projekt.

#### Option C: `size-limit` oder ein Vite-Plugin

- Vorteile: fertige Ausgabe.
- Nachteile: neue Abhängigkeit, Lockfile, eigene Welle.

### Core Web Vitals

#### Option A: Playwright mit `PerformanceObserver` und CDP-Drosselung, eigener Workflow

- Vorteile: vorhandene Abhängigkeit; Profil und Seiten im Code festgelegt; ein Worker ohne
  parallele Last.
- Nachteile: eigene Messlogik (Median, INP aus `event`-Einträgen); Streuung auf dem Runner noch
  unbekannt.

#### Option B: Lighthouse CI

- Vorteile: Standardwerte und Bericht.
- Nachteile: `@lhci/cli` unter `trustPolicy` nicht installierbar (Spec 0001).

#### Option C: Paket `web-vitals`

- Vorteile: dieselbe Definition wie im Feld.
- Nachteile: neue Abhängigkeit; für LCP, INP und CLS im Labor nicht nötig.

#### Option D: Messung in `gates (e2e)`

- Vorteile: kein neuer Workflow.
- Nachteile: fünf Projekte parallel verfälschen die Zeiten; ein flackernder Pflicht-Check ohne
  Wiederholung (T4.4).

## Entscheidung

Lazy Routes nach Option A: Jede `route.tsx` lädt ihre Bildschirme über `lazy`, `navigation` bleibt
dort und importiert nur das Icon, und `main.tsx` erstellt den Router vor dem Start der Mock-API,
damit beide Chunks parallel laden (lokal LCP „Gate“ auf `/` 980 → 852 ms). Das Budget nach
Option A: `scripts/check-bundle-budget.ts` in `make typecheck`, gzip Stufe 9, initiales
JavaScript höchstens 230 KiB, Mock-API-Chunk höchstens 210 KiB (Ist 206,9 und 189,1 KiB, etwa
10 % Reserve); jeder dynamische Einstieg muss außerhalb des initialen JavaScripts liegen. Die
Web Vitals nach Option A in `.github/workflows/performance.yml` (Job `performance (web-vitals)`),
Median aus fünf kalten Läufen. Mit der Freigabe der Spec (Morten Möller, 2026-12-08): Das Profil
„Gate“ lässt den Job bei überschrittener Grenze scheitern, „Langsames 4G“ steht nur im Bericht;
`performance (web-vitals)` ist kein Pflicht-Check, die Person nimmt ihn nach zehn grünen Läufen
auf `main` in `harness/github/ruleset.json` auf.

## Folgen

- `project-rules/frontend.md`: `route.tsx` lädt Bildschirme nur über `lazy` (geprüft:
  `apps/web/src/app/router.test.tsx`); die Budgets mit Verweis auf `make typecheck`.
- `project-rules/testing.md`: Ebene „performance“ mit `make perf`, Messprofilen und Grenzen;
  Bereich `apps/web/e2e/performance/`; ein höheres Budget oder eine weichere Grenze ist eine
  Gate-Änderung mit Zeile `Gate-Änderung:` im Pull Request.
- `docs/architecture/overview.md`: ein Chunk je Bildschirm.
- Ein neues Feature bringt seinen Route-Chunk mit und belastet das Budget nur mit `route.tsx` und
  Icon; ein Bildschirm, der zusätzlich statisch importiert wird, lässt `make typecheck` scheitern.
- Die Shell erscheint erst mit dem Route-Chunk der ersten Seite; Tests warten auf `shell-main`.
- Folge-Spec: Rendern vor dem Service Worker und kleinerer Mock-API-Chunk, danach Grenze auf
  „Langsames 4G“; eigene Anzeige bei nicht ladbarem Chunk.
- ADR 0003, 0006 und 0011 bleiben unverändert `accepted`.

---
id: "0005"
title: Demo-Backend
status: approved
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Demo-Backend

## Ziel

Die Feature-Specs ab Welle 4 brauchen Daten, die beim ersten Aufruf schon da sind, einen Weg
zurück zum Anfangszustand, Lade- und Fehlerzustände, die sich gezielt erzeugen lassen, und
Testdaten in benannten Zuständen. Diese Spec legt in `packages/mock-api` die Beispieldaten je
Browser, das Zurücksetzen, den Netzwerk-Simulator (Latenz, Fehlerquote, Offline) als Logik ohne
Bedienfeld, eine Einstellung für End-to-End-Tests und das einheitliche Fehlerformat der Handler
an. Gelöst ist es, wenn ein neuer Browser beim ersten Start dieselben erfundenen Daten bekommt,
`reset()` sie wiederherstellt, der Simulator jede Anfrage unter `/api/` deterministisch
verzögert, scheitern lässt oder abbricht und ein End-to-End-Test ihn über eine Fixture festsetzt.

## Scope

### Enthalten

- Beispieldaten: eine reine Funktion `createExampleData({ now })`, die aus einem festen Startwert
  (eigener kleiner Zufallsgenerator, keine Bibliothek) und dem Zeitpunkt des ersten Starts
  erfundene Kunden, Aufträge aller Shooting-Arten und Auftragsstatus und Notizen erzeugt.
- Erster Start: `startDemo()` in `src/browser.ts` legt die Beispieldaten an, wenn die
  Datenbank sie noch nicht hat (Schlüssel `exampleData` in `meta`), lädt die Einstellungen des
  Simulators und startet den Worker. `apps/web/src/main.tsx` ruft `startDemo()` statt
  `createWorker().start(...)`.
- Zurücksetzen: `reset()` leert alle Stores in einer `readwrite`-Transaktion und schreibt in
  derselben Transaktion die Beispieldaten neu; die Einstellungen des Simulators gehen auf die
  Standardwerte zurück.
- Netzwerk-Simulator in `src/platform/network-simulator.ts`: ein MSW-Handler vor allen
  Feature-Handlern für `/api/*` mit `latencyMs`, `errorRatePercent`, `offline`; Einstellungen
  im Speicher des Simulators und in `meta` unter `networkSimulator`; Zufall und Warten werden
  übergeben (T1.4, Uhr).
- Steuerung als Funktionen: `startDemo()` gibt ein Objekt `Demo` mit
  `readNetworkSettings()`, `updateNetworkSettings(next)` und `reset()` zurück. Kein Endpunkt,
  keine Änderung am Vertrag.
- Einstellung für End-to-End-Tests: ein Schlüssel `studio-cockpit.e2e-setup` in `localStorage`
  mit Testdaten-Zustand und Simulator-Einstellungen, den `startDemo()` einmal je `id` anwendet;
  dazu die Playwright-Fixture `apps/web/e2e/fixtures.ts`.
- Testdaten: `applyTestState(state, { now })` mit den Zuständen `fresh`, `example-data`,
  `empty` und Builder `buildCustomer`, `buildOrder`, `buildNote` mit Standardwerten
  (T3.4, T3.5, ADR 0003); exportiert über `@studio-cockpit/mock-api/node`.
- Einheitliches Fehlerformat: `validationProblem(error)` (400 `VALIDATION_FAILED` mit
  `invalidParams` aus einem `ZodError`) und `withProblemDetails(resolver)` (eine geworfene
  Ausnahme wird 500 `INTERNAL_ERROR` als problem+json ohne Meldung und Stack) in
  `src/platform/problem.ts`; der Handler von `GET /api/status` nutzt es.
- `project-rules/backend.md` und `project-rules/testing.md` beschreiben Simulator, Beispieldaten,
  Zustände, Builder und Fixture.

### Nicht enthalten

- Bedienfeld des Simulators und Knopf „Demo zurücksetzen“ (0016). 0016 reicht das Objekt `Demo`
  aus `apps/web/src/main.tsx` an seine Karte weiter und nimmt `main.tsx` dafür in seine
  Dateiliste.
- Dashboard-Layouts in den Beispieldaten. Raster, Größen und Anfangslayout je Geräteklasse legt
  0008 fest: `GET /api/dashboard-layouts/{breakpoint}` antwortet ohne gespeichertes Layout mit
  dem Anfangslayout aus `src/layout/`. Nach `reset()` ist der Store `dashboardLayouts` leer, also
  gilt wieder das Anfangslayout. So kann 0008 die Karte `NETWORK_SIMULATOR` (0016) in jedes
  Anfangslayout aufnehmen, ohne `src/seed/` zu ändern.
- Briefing-Entwürfe und Fotos in den Beispieldaten (leer bis zur ersten Eingabe).
- Handler für Aufträge, Kunden, Notizen (0006, 0007, 0010).
- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Schema-Version bleibt 2)
  und an Abhängigkeiten.
- Dateien unter `apps/web/src/ui/`, `apps/web/src/shell/`, `apps/web/src/styles/`,
  `docs/architecture/overview.md`, `project-rules/frontend.md`, `apps/web/package.json`
  (Spec 0004 derselben Welle).
- Daten über Tabs hinweg: Ändert ein Tab die Simulator-Einstellungen, übernimmt ein anderer Tab
  sie beim nächsten Laden.

## Begriffe

Das Glossar ist noch leer. Kunde, Auftrag, Auftragsstatus, Shooting-Art, Honorar, Notiz,
Dashboard-Layout und Geräteklasse wie in Spec 0002. Neu, mit /domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Beispieldaten | Die erfundenen Kunden, Aufträge und Notizen, die ein Browser beim ersten Start bekommt (`createExampleData`). Neu, mit /domain ins Glossar |
| Anfangszustand | Die Datenbank mit genau den Beispieldaten und den Standardwerten des Netzwerk-Simulators. Neu, mit /domain ins Glossar |
| Demo zurücksetzen | Stellt den Anfangszustand her (`Demo.reset`). Neu, mit /domain ins Glossar |
| Netzwerk-Simulator | Logik der Mock-API, die jede Anfrage unter `/api/` verzögert, mit einer Fehlerquote scheitern lässt oder offline abbricht (`NetworkSettings`). Neu, mit /domain ins Glossar |
| Latenz | Wartezeit in Millisekunden vor jeder Antwort (`latencyMs`). Neu, mit /domain ins Glossar |
| Fehlerquote | Anteil der Anfragen in Prozent, die mit 503 `SERVICE_UNAVAILABLE` antworten (`errorRatePercent`). Neu, mit /domain ins Glossar |
| Offline | Jede Anfrage unter `/api/` endet mit einem Netzwerkfehler, ohne dass ein Handler läuft (`offline`). Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Testdaten-Zustand | Benannter Zustand der Datenbank für Tests: `fresh` (leer, ohne Marke), `example-data` (Anfangszustand), `empty` (Marke gesetzt, keine Datensätze) |
| E2E-Einstellung | JSON im `localStorage`-Schlüssel `studio-cockpit.e2e-setup`: `id`, optional `state` und `network`; nur die Fixture schreibt ihn |
| Marke | Datensatz `exampleData` in `meta`; ist er da, legt `startDemo()` keine Beispieldaten an |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `createExampleData({ now })` liefert für denselben `now` zweimal gleiche Daten (tief gleich, auch die Ids) und für jeden `now`: 60 Kunden, 500 Aufträge, 5 Notizen; jede Id ist eine eindeutige UUIDv7, jeder Datensatz wird von `Customer`, `Order` oder `Note` aus `@studio-cockpit/schema` angenommen, und für jeden gilt `createdAt` ≤ `updatedAt` ≤ `now`. | Test |
| A2 | In den Beispieldaten hat jede Shooting-Art mindestens 50 Aufträge und jeder Auftragsstatus mindestens einen; jeder Auftrag verweist auf einen vorhandenen Kunden, jeder Kunde hat mindestens einen Auftrag; Aufträge mit `shootAt` mehr als 14 Tage vor `now` sind `DELIVERED` oder `CANCELLED`, Aufträge nach `now` sind `REQUESTED`, `CONFIRMED` oder `CANCELLED`; mindestens 5 Aufträge mit Status `REQUESTED` oder `CONFIRMED` liegen in den 7 Tagen nach `now`; jede E-Mail-Adresse endet auf `@example.com` oder `@example.org`; kein Kunde hat eine Telefonnummer. | Test |
| A3 | Auf einer leeren Datenbank schreibt der erste Start (`ensureExampleData`) die Beispieldaten und die Marke `exampleData`. Ein zweiter Start schreibt nichts: Ein danach gelöschter Auftrag und eine hinzugefügte Notiz bleiben, wie sie sind. | Test |
| A4 | Nach Änderungen in allen acht Stores und Simulator `offline` stellt `reset()` her: `customers`, `orders`, `notes` gleich `createExampleData` zum Zeitpunkt des Zurücksetzens, `briefingDrafts`, `dashboardLayouts`, `photos`, `photoContents` leer, Simulator auf `latencyMs` 0, `errorRatePercent` 0, `offline` false; `GET /api/status` antwortet danach mit einem neuen `createdAt`. Scheitert das Schreiben, ist die Datenbank unverändert (eine Transaktion). | Test |
| A5 | Mit `offline: true` endet `fetch('/api/status')` mit einem `TypeError` (Netzwerkfehler), ohne zu warten; kein Handler läuft (in `meta` entsteht kein `demoStatus`). Anfragen außerhalb von `/api/` behandelt der Simulator nicht. | Test |
| A6 | Mit `latencyMs: 800` wartet der Simulator vor jeder Antwort genau einmal 800 ms (übergebene Warte-Funktion); mit `latencyMs: 0` wartet er nicht. | Test |
| A7 | Mit `errorRatePercent: 100` antwortet jede Anfrage unter `/api/` 503 mit `Content-Type: application/problem+json`, `errorCode` `SERVICE_UNAVAILABLE`, angenommen von `Problem`; mit 0 scheitert keine. Mit 30 scheitert eine Anfrage bei Zufallswert 0,29 und läuft bei 0,30 zum Handler durch. | Test |
| A8 | `NetworkSettings` lehnt ab: `latencyMs` kleiner 0, größer 5000 oder nicht ganzzahlig, `errorRatePercent` kleiner 0, größer 100 oder nicht ganzzahlig, unbekannte Felder. `updateNetworkSettings` wirft bei ungültigen Werten und behält die alten. Gültige Werte gelten ab der nächsten Anfrage, stehen in `meta` unter `networkSimulator` und gelten nach einem neuen Start weiter; ein beschädigter gespeicherter Wert ergibt die Standardwerte. | Test |
| A9 | `validationProblem` macht aus einem `ZodError` 400 `VALIDATION_FAILED` mit `invalidParams` (`name` als Pfad mit Punkten, `code` aus `InvalidParamCode`, z. B. `REQUIRED` für fehlende, `TOO_LONG` für zu lange Werte). `withProblemDetails` macht aus einer geworfenen Ausnahme 500 `INTERNAL_ERROR`; der Körper enthält weder Meldung noch Stack der Ausnahme. Beide Antworten haben `application/problem+json` und werden von `Problem` angenommen. `GET /api/status` nutzt `withProblemDetails`. | Test |
| A10 | `applyTestState('fresh')` hinterlässt alle Stores leer ohne Marke; `'example-data'` den Anfangszustand zu `now`; `'empty'` leere Stores mit Marke, und ein folgender Start legt keine Beispieldaten an. `buildCustomer`, `buildOrder` (jede Shooting-Art), `buildNote` liefern ohne Angaben Datensätze, die ihr Schema annimmt, mit neuer Id je Aufruf, und übernehmen übergebene Felder. | Test |
| A11 | Eine gültige E2E-Einstellung wendet `startDemo()` vor dem Start des Workers an (Zustand, Simulator) und genau einmal je `id`: Ein zweiter Start mit derselben `id` lässt die Daten unverändert, eine neue `id` wendet sie wieder an. Kein JSON, unbekannte Felder oder Werte außerhalb von `NetworkSettings` werden ohne Ausnahme ignoriert. Der Text wird nur mit `JSON.parse` und dem Zod-Schema gelesen; der Simulator liest keine URL-Parameter. | Test, Aufruf (`grep` in `src/platform/`) |
| A12 | Startbildschirm in allen fünf Geräteprojekten: Mit der Fixture `network: { offline: true }` zeigt er den Fehlerzustand (`start-error`) und nicht `start-status`; mit `network: { latencyMs: 1500 }` zeigt er zuerst `start-loading` und danach `start-status`; ohne Fixture-Option laufen die vorhandenen Specs `start`, `shell` und `unsupported-browser` unverändert grün. | Browser (End-to-End, `/verify`) |
| A13 | `project-rules/backend.md` nennt Simulator (Handler vor allen Feature-Handlern, Felder, Grenzen, Standardwerte, Schlüssel in `meta`), Beispieldaten, `reset()`, `withProblemDetails` und `validationProblem` als Pflicht für jeden Handler; `project-rules/testing.md` nennt die Zustände `fresh`, `example-data`, `empty`, die Builder, `applyTestState` und die Fixture mit dem Festsetzen des Simulators. | Aufruf (`grep`) |

## Contracts

Keine. Der Endpunkt-Katalog aus Spec 0002 bleibt bei 21 Operationen; er hat keinen Endpunkt für
Zurücksetzen oder Simulator, und diese Spec fügt keinen hinzu. Der Simulator steht zwischen
Client und API (er ist das Netz, nicht ein Teil der API), und Zurücksetzen gibt es nur in der
Demo; beides gehört nicht in den Vertrag, der die Vorlage für ein echtes Backend ist (ADR 0002).
Die 503 `SERVICE_UNAVAILABLE` des Simulators und die 500 `INTERNAL_ERROR` stehen schon an jeder
Operation des Katalogs.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 22, changed lines: 0
  medium  apps/web/e2e/demo.spec.ts  (apps/**)
  medium  apps/web/e2e/fixtures.ts  (apps/**)
  medium  apps/web/src/main.tsx  (apps/**)
  low     docs/specs/0005-demo-backend.md  (docs/**)
  medium  packages/mock-api/src/browser.ts  (packages/**)
  medium  packages/mock-api/src/db/database.ts  (packages/**)
  medium  packages/mock-api/src/node.ts  (packages/**)
  medium  packages/mock-api/src/platform/e2e-setup.test.ts  (packages/**)
  medium  packages/mock-api/src/platform/e2e-setup.ts  (packages/**)
  medium  packages/mock-api/src/platform/network-simulator.test.ts  (packages/**)
  medium  packages/mock-api/src/platform/network-simulator.ts  (packages/**)
  medium  packages/mock-api/src/platform/problem.test.ts  (packages/**)
  medium  packages/mock-api/src/platform/problem.ts  (packages/**)
  medium  packages/mock-api/src/seed/builders.ts  (packages/**)
  medium  packages/mock-api/src/seed/demo-state.test.ts  (packages/**)
  medium  packages/mock-api/src/seed/demo-state.ts  (packages/**)
  medium  packages/mock-api/src/seed/example-data.test.ts  (packages/**)
  medium  packages/mock-api/src/seed/example-data.ts  (packages/**)
  medium  packages/mock-api/src/seed/fictional-names.ts  (packages/**)
  medium  packages/mock-api/src/status/handlers.ts  (packages/**)
  medium  project-rules/backend.md  (project-rules/**)
  medium  project-rules/testing.md  (project-rules/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium, die Spec low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`. Die Einstufung mit `--files-from` prüft keine
Schlüsselwörter; die geplanten Zeilen brauchen keines aus `keywords` in
`harness/risk-matrix.yml`: Namen sind `e2e-setup`, `networkSimulator`, `exampleData`,
`reset`, `clear()`; nicht verwendet werden „token“, „secret“, „password“, „truncate“,
„delete from“ und der Aufruf von `eval`. Taucht beim Bau doch ein Schlüsselwort auf, steigt die
Stufe auf high und braucht ein ADR (Bedingung 1); `/implement` hält dann an. Der Upgrade-Pfad der
IndexedDB bleibt unberührt (Schema-Version 2); `database.ts` ändert nur den TypeScript-Typ des
Werts in `meta`. Die E2E-Einstellung ist auch im Production-Build aktiv, weil `make e2e` gegen
ihn läuft: Sie wirkt nur aus dem eigenen `localStorage` des Browsers, nicht über einen Link, und
kann nur Daten dieses Browsers zurücksetzen oder den Simulator stellen, also nichts, was der
Besucher nicht ohnehin selbst kann; gelesen wird nur über `JSON.parse` und ein striktes
Zod-Schema mit Grenzen.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Stufe medium ist (Bedingung 1), keine Abhängigkeit hinzukommt
(Bedingung 2), sich kein Contract ändert (Bedingung 3) und die Spec ADR 0003 (Beispieldaten und
Netzwerk-Simulator in der Mock-API, Testdaten als Funktion mit benannten Zuständen und Fixture)
und ADR 0004 („Demo zurücksetzen“ statt Löschfrist) ausführt. Keine Abweichung von
`harness/architecture.md` oder `harness/testing.md`: Der Simulator hält seine Einstellungen im
Speicher und öffnet je Anfrage keine Transaktion (A3.3); er ist ein Objekt aus einer
Fabrikfunktion, kein veränderlicher Modulzustand (A6.3); Zufall und Warten sind übergebene
Funktionen (T1.4, Uhr). Dass `src/seed/` in die Stores `customers`, `orders`, `notes` schreibt,
die später den Features 0006 und 0010 gehören, ist der Anfangszustand nach ADR 0004, kein
Schreiben am Feature vorbei (A1.4); Features ändern Daten nur über ihre Handler. Die Wahl
„Funktionen statt Endpunkte“ hat eine Alternative (siehe `Offene Fragen`); wünscht die Person
Endpunkte, wird daraus high mit ADR.

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit, keine Contract- und Schema-Änderung: Simulator und Zurücksetzen sind
  Funktionen von `@studio-cockpit/mock-api/browser` (`startDemo()` → `Demo`), keine Endpunkte.
- Daten: Marke `exampleData`, `networkSimulator` und `e2eSetup` als Schlüssel in `meta`; der Typ
  `MetaRecord` bekommt ein optionales Feld `value: unknown`, das der Besitzer mit Zod liest.
  Schema-Version bleibt 2.
- Neue Module `src/platform/network-simulator.ts`, `src/platform/e2e-setup.ts` und
  `src/seed/`; Simulator-Handler wird in `browser.ts` (und optional in `node.ts`) vor die
  Handler aus `src/index.ts` gestellt, `index.ts` bleibt unverändert.
- Beispieldaten deterministisch aus festem Startwert (mulberry32, handgeschrieben) und `now`,
  Ids mit `v7({ msecs, random })` aus `uuid`; keine Dashboard-Layouts (0008).
- Standardwerte des Simulators 0 ms, 0 %, online (Qualitätsziel Performance, End-to-End-Tests
  ohne Fixture deterministisch).

Dateien:

- `packages/mock-api/src/platform/network-simulator.ts`: neu, `NetworkSettings` (Zod, strikt: `latencyMs` 0 bis 5000, `errorRatePercent` 0 bis 100, `offline`), `DEFAULT_NETWORK_SETTINGS`, `createNetworkSimulator({ settings, random, wait })` mit `handler`, `read()`, `update()`, Lesen und Schreiben von `meta`/`networkSimulator`
- `packages/mock-api/src/platform/network-simulator.test.ts`: neu
- `packages/mock-api/src/platform/problem.ts`: ändern, `validationProblem`, `withProblemDetails`
- `packages/mock-api/src/platform/problem.test.ts`: neu
- `packages/mock-api/src/platform/e2e-setup.ts`: neu, `E2E_SETUP_KEY`, `E2eSetup` (Zod, strikt), `readE2eSetup(storage)`
- `packages/mock-api/src/platform/e2e-setup.test.ts`: neu
- `packages/mock-api/src/seed/fictional-names.ts`: neu, handgeschriebene Listen erfundener Vor- und Nachnamen, Firmennamen, Orte, Titel je Shooting-Art, Notiztexte
- `packages/mock-api/src/seed/example-data.ts`: neu, `createExampleData({ now })`, Zufallsgenerator mit festem Startwert
- `packages/mock-api/src/seed/example-data.test.ts`: neu
- `packages/mock-api/src/seed/builders.ts`: neu, `buildCustomer`, `buildOrder`, `buildNote`
- `packages/mock-api/src/seed/demo-state.ts`: neu, `ensureExampleData`, `resetDemo`, `applyTestState`, `TestState`
- `packages/mock-api/src/seed/demo-state.test.ts`: neu
- `packages/mock-api/src/db/database.ts`: ändern, nur `MetaRecord` um `value?: unknown`
- `packages/mock-api/src/status/handlers.ts`: ändern, Resolver mit `withProblemDetails`
- `packages/mock-api/src/browser.ts`: ändern, `startDemo({ now, random, storage })` → `Demo` (`readNetworkSettings`, `updateNetworkSettings`, `reset`); `createWorker` bleibt
- `packages/mock-api/src/node.ts`: ändern, `createServer({ simulator })` optional; Export von `applyTestState`, `TestState` und den Buildern für Vitest
- `apps/web/src/main.tsx`: ändern, `startDemo()` statt `createWorker().start(...)`
- `apps/web/e2e/fixtures.ts`: neu, `test` mit den Optionen `demoState` und `network`, schreibt die E2E-Einstellung mit `context.addInitScript` und einer neuen `id` je Test
- `apps/web/e2e/demo.spec.ts`: neu
- `project-rules/backend.md`: ändern, Abschnitte Structure, Data, Errors
- `project-rules/testing.md`: ändern, Abschnitte Additions (Builder), Test data, End-to-End (Fixture); Tabelle Areas um `apps/web/src/ui/` (Bereich von Spec 0004 derselben Welle)
- `docs/specs/0005-demo-backend.md`: neu

Beispieldaten (A1, A2):

| Datensatz | Anzahl | Regeln |
|---|---|---|
| `Customer` | 60 | 40 Personen (Vor- und Nachname), 20 Firmen; E-Mail `@example.com` oder `@example.org`; keine Telefonnummer |
| `Order` | 500 | je Shooting-Art 100; `shootAt` von 365 Tagen vor bis 120 Tage nach `now`, zur vollen oder halben Stunde; Status nach Zeit (A2); Dauer und Honorar in Bereichen je Shooting-Art, Honorar in ganzen Euro; Felder der Shooting-Art aus Spec 0002; `notes` bei etwa jedem fünften |
| `Note` | 5 | kurze deutsche Texte der Fotografin |

Schritte:

1. `fictional-names.ts`, `example-data.ts` mit Generator (mulberry32, fester Startwert) und
   Ids über `v7({ msecs: createdAt, random })`; Tests zu A1, A2.
2. `builders.ts`, `demo-state.ts` (`ensureExampleData`, `resetDemo`, `applyTestState`): jedes
   Schreiben in einer `readwrite`-Transaktion über die betroffenen Stores; `database.ts` Typ von
   `MetaRecord`; Tests zu A3, A4, A10.
3. `problem.ts` mit `validationProblem` und `withProblemDetails`, `status/handlers.ts`; Tests
   zu A9.
4. `network-simulator.ts`: `http.all('/api/*')`; offline → `HttpResponse.error()`; sonst
   `wait(latencyMs)` falls größer 0, dann bei `random() * 100 < errorRatePercent` 503
   `SERVICE_UNAVAILABLE`, sonst kein Rückgabewert (MSW gibt an den nächsten Handler weiter).
   `node.ts` nimmt den Simulator optional; Tests zu A5 bis A8.
5. `e2e-setup.ts` und `startDemo()` in `browser.ts`: Reihenfolge E2E-Einstellung anwenden (falls
   neue `id`), `ensureExampleData`, Einstellungen laden, Worker mit Simulator starten
   (`onUnhandledFrame: 'bypass'`, `quiet: true`); Tests zu A11.
6. `apps/web/src/main.tsx`, `apps/web/e2e/fixtures.ts`, `apps/web/e2e/demo.spec.ts` (A12). Der
   `QueryClient` aus `main.tsx` wiederholt eine gescheiterte Anfrage dreimal (etwa 7 s); der Fall
   „offline“ wartet deshalb mit einem eigenen Timeout von 15 s auf `start-error`.
7. `project-rules/backend.md`, `project-rules/testing.md` (A13); `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/seed/example-data.test.ts`: creates the same example data for the same time; creates 60 customers, 500 orders and 5 notes; accepts every record with its schema; uses unique UUIDv7 ids; keeps createdAt before updatedAt before now |
| A2 | `packages/mock-api/src/seed/example-data.test.ts`: covers every shoot type and every order status; links every order to a customer and every customer to an order; matches the status to the shoot time; plans at least five orders in the next seven days; uses only example domains and no phone numbers |
| A3 | `packages/mock-api/src/seed/demo-state.test.ts`: writes the example data on the first start; keeps changed data on the second start |
| A4 | `packages/mock-api/src/seed/demo-state.test.ts`: restores the initial state on reset; resets the network simulator; answers the status with a new creation time after reset; leaves the database unchanged when the reset fails |
| A5 | `packages/mock-api/src/platform/network-simulator.test.ts`: fails every api request with a network error when offline; runs no handler when offline; ignores paths outside the api |
| A6 | `packages/mock-api/src/platform/network-simulator.test.ts`: waits the latency once before the answer; does not wait without latency |
| A7 | `packages/mock-api/src/platform/network-simulator.test.ts`: answers every request with service unavailable at an error rate of 100; fails no request at an error rate of 0; fails below the error rate and passes at it |
| A8 | `packages/mock-api/src/platform/network-simulator.test.ts`: rejects settings out of range; keeps the old settings after an invalid update; keeps the settings after a new start; falls back to the defaults for a damaged stored value |
| A9 | `packages/mock-api/src/platform/problem.test.ts`: maps a zod error to invalid params; turns a thrown error into an internal error without details; sends problem details with the problem content type; `packages/mock-api/src/status/status.test.ts` unverändert grün |
| A10 | `packages/mock-api/src/seed/demo-state.test.ts`: applies the states fresh, example-data and empty; builds valid records with defaults and overrides |
| A11 | `packages/mock-api/src/platform/e2e-setup.test.ts`: applies a setup once per id; applies a new id again; ignores invalid setups. Aufruf: `grep -rn "location\|URLSearchParams" packages/mock-api/src/platform/` ohne Treffer |
| A12 | `apps/web/e2e/demo.spec.ts`: shows the error state when the network is offline; shows the loading state during the latency (alle fünf Projekte); `make e2e` mit `start.spec.ts`, `shell.spec.ts`, `unsupported-browser.spec.ts` |
| A13 | Aufruf: `grep` nach `networkSimulator`, `withProblemDetails`, `example-data`, `applyTestState` in `project-rules/backend.md` und `project-rules/testing.md` |

Testdaten-Zustände: `fresh` (neue `IDBFactory` je Test aus `apps/web/src/test/setup.ts` und
den Tests in `packages/mock-api`), `example-data` und `empty` über `applyTestState` (diese Spec
legt sie an). End-to-End: neuer Browser-Kontext je Test; ohne Fixture-Option `example-data`
über den ersten Start. `now`, `random` und `wait` sind in den Vitest-Tests feste Werte.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Steuerung von Simulator und Zurücksetzen als Funktionen der Mock-API (`Demo`, kein
  Endpunkt, medium) oder als Endpunkte `POST /api/demo/reset` und `GET`/`PUT
  /api/demo/network-settings` (Änderung an `packages/schema`, `contracts/api/openapi.yaml`, high
  mit ADR, Ausnahme dieser Pfade vom Simulator, damit „offline“ sich wieder abschalten lässt)?
  Empfehlung: Funktionen; der Vertrag bleibt die Vorlage für ein echtes Backend, und 0016 holt
  das Objekt `Demo` aus `main.tsx`. → Funktionen. (Morten Möller, 2026-12-08)
- [x] Umfang und Inhalt der Beispieldaten: 60 Kunden, 500 Aufträge (genug für Paginierung und
  Virtualisierung in 0006), 5 Notizen, keine Dashboard-Layouts (Anfangslayout in 0008), keine
  Telefonnummern? Empfehlung: ja, wie in der Tabelle unter `Umsetzung`. → Ja, so übernehmen. (Morten Möller, 2026-12-08)
- [x] Setzt `reset()` auch den Simulator auf die Standardwerte zurück? Empfehlung: ja; wer nach
  dem Ausprobieren von „offline“ zurücksetzt, erwartet eine wieder erreichbare Demo. → Ja. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `demo.spec.ts` und die vorhandenen Specs auf allen fünf Geräteprojekten)
- betroffene Tests: `packages/mock-api/src/seed/example-data.test.ts`,
  `packages/mock-api/src/seed/demo-state.test.ts`,
  `packages/mock-api/src/platform/network-simulator.test.ts`,
  `packages/mock-api/src/platform/problem.test.ts`,
  `packages/mock-api/src/platform/e2e-setup.test.ts`,
  `packages/mock-api/src/status/status.test.ts`, `apps/web/src/features/start/StartScreen.test.tsx`
- Aufrufe: `grep` zu A11 und A13
- Browser: Startbildschirm (A12) über die Fixture in `make e2e`; im Vorschau-Deploy ein neues
  privates Fenster öffnen, Startbildschirm lädt mit Status (erster Start mit Beispieldaten)

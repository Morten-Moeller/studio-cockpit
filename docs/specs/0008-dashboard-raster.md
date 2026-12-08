---
id: "0008"
title: Dashboard-Raster
status: approved
risk: medium
adrs: ["0011"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Dashboard-Raster

## Ziel

Die Fotografin stellt sich ein Dashboard aus Widgets zusammen: hinzufügen, entfernen und mit
Maus, Finger oder Tastatur verschieben, je Geräteklasse ein eigenes Layout, das ein Neuladen
übersteht. Diese Spec baut das Raster, die Widget-Registry, die Handler für Dashboard-Layouts
und das Anfangslayout; die echten Widgets folgen mit 0009, 0010 und 0016 und legen dafür nur
Dateien in ihrem eigenen Verzeichnis an. Gelöst ist es, wenn `/dashboard` auf allen fünf
Geräteprojekten das Anfangslayout der Geräteklasse zeigt, Verschieben per Zeiger und per
Tastatur (mit Ansagen) die Reihenfolge ändert und die Änderung nach dem Neuladen nur in dieser
Geräteklasse gilt.

## Scope

### Enthalten

- Mock-API `packages/mock-api/src/layout/`: `GET /api/dashboard-layouts/{breakpoint}` und
  `PUT /api/dashboard-layouts/{breakpoint}` nach dem Katalog aus Spec 0002. Ohne gespeichertes
  Layout antwortet `GET` mit dem Anfangslayout der Geräteklasse und schreibt nichts; nach
  `reset()` ist der Store `dashboardLayouts` leer, also gilt wieder das Anfangslayout (Spec 0005).
- Anfangslayout je Geräteklasse mit je einem Widget jedes `WidgetType` in der Reihenfolge
  `UPCOMING_ORDERS`, `THIS_WEEK`, `NOTES`, `NETWORK_SIMULATOR` (also auch die Karte von 0016).
- `PUT` prüft das Schema mit `safeParse(input, { reportInput: true })` und zusätzlich, dass sich
  keine zwei Widgets überdecken; Fehler mit `validationProblem`, Resolver mit
  `withProblemDetails`.
- Schreib-Helfer `sendJson` in `apps/web/src/api/http.ts` für `POST`, `PUT`, `PATCH`, `DELETE`;
  spätere Specs nutzen ihn.
- Feature `apps/web/src/features/dashboard/`: Route `/dashboard` mit Navigationseintrag,
  Raster auf CSS Grid mit 12 Spalten, Widget-Karte mit Titel, Griff zum Verschieben und Knopf
  „Entfernen“, Dialog „Widget hinzufügen“, Lade-, Leer- und Fehlerzustand.
- Widget-Registry: `widgetRegistry.ts` sammelt `apps/web/src/features/widgets/*/widget.tsx`
  mit `import.meta.glob`; ein Widget exportiert `widget` mit `type` (`WidgetType`) und
  `component` (`React.lazy`, eigener Chunk). Kein zentraler Code nennt ein Widget-Verzeichnis.
- Drag & drop mit `@dnd-kit/core` und `@dnd-kit/sortable` (ADR 0008): `PointerSensor` am Griff
  (Maus und Touch), `KeyboardSensor` mit eigener Koordinaten-Funktion (Pfeil rechts oder unten
  eine Position weiter, links oder oben eine zurück), Ansagen und Anleitung für Screenreader
  aus `messages/`.
- Layout je Geräteklasse: `PHONE` unter 600 px, `TABLET` 600 bis 1279 px, `DESKTOP` 1280 bis
  1919 px, `WIDE` ab 1920 px Fensterbreite; Wechsel der Klasse lädt das Layout dieser Klasse.
- Speichern nach jedem Verschieben, Hinzufügen und Entfernen mit Optimistic Update; bei einem
  Fehler zurück zum vorigen Stand mit Meldung; Entfernen mit „Rückgängig“ in der Meldung.
- Container Queries je Widget-Karte (`container-type: inline-size`).
- In dieser Welle ist kein Widget registriert: Jede Karte zeigt einen Platzhalter. Je
  `WidgetType` höchstens ein Widget je Layout; der Dialog bietet nur Typen an, die fehlen.
- `project-rules/frontend.md`, `project-rules/testing.md` und
  `docs/architecture/overview.md` beschreiben Registry, `sendJson`, Geräteklassen und das
  Ziehen per Touch im End-to-End-Test.

### Nicht enthalten

- Inhalte der Widgets (0009, 0010, 0016) und ihre Verzeichnisse unter
  `apps/web/src/features/widgets/`.
- Größe eines Widgets ändern (ADR 0008 nennt es eine eigene Entscheidung): Breite und Höhe
  kommen aus der Standardgröße der Geräteklasse.
- Startbildschirm ersetzen; `/` bleibt der Startbildschirm (Offene Frage 1).
- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Version bleibt 2), an
  `package.json` und `pnpm-lock.yaml`, an `apps/web/e2e/fixtures.ts`,
  `packages/mock-api/src/seed/` und `project-rules/backend.md`.
- Dateien der Spec 0006 derselben Welle: `packages/mock-api/src/orders/`,
  `packages/mock-api/src/customers/`, `apps/web/src/features/orders/`,
  `apps/web/e2e/orders.spec.ts`.
- Abgleich zwischen Tabs: Ein zweiter Tab zeigt ein geändertes Layout nach dem nächsten Laden.
- axe-Prüfung jeder Ansicht (0014).

## Begriffe

Das Glossar ist noch leer. Dashboard-Layout, Widget und Geräteklasse wie in Spec 0002,
Anfangszustand und Demo zurücksetzen wie in Spec 0005. Neu, mit /domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Dashboard-Layout | Anordnung der Widgets für eine Geräteklasse (`DashboardLayout`). Neu, mit /domain ins Glossar |
| Widget | Eine Karte im Dashboard mit Typ, Position und Größe im Raster (`WidgetPlacement`, `WidgetType`). Neu, mit /domain ins Glossar |
| Geräteklasse | `PHONE`, `TABLET`, `DESKTOP`, `WIDE` (`Breakpoint`), hier aus der Fensterbreite. Neu, mit /domain ins Glossar |
| Anfangslayout | Das Dashboard-Layout einer Geräteklasse, solange keines gespeichert ist (`initialLayout(breakpoint)`). Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Widget-Registry | Liste der registrierten Widgets aus `apps/web/src/features/widgets/*/widget.tsx` (`widgetRegistry.ts`) |
| Widget-Definition | Export `widget` eines Widget-Verzeichnisses: `type` und `component` (`React.lazy`) |
| Griff | Knopf in der Kopfzeile einer Widget-Karte, an dem Zeiger und Tastatur das Widget verschieben |
| Platzhalter | Inhalt einer Karte, deren `WidgetType` keine Widget-Definition hat |
| Packen | Positionen aus der Reihenfolge neu berechnen: zeilenweise von links nach rechts in 12 Spalten, ohne Lücke vor dem nächsten Widget (`packWidgets`) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `GET /api/dashboard-layouts/{breakpoint}` ohne gespeichertes Layout antwortet für `PHONE`, `TABLET`, `DESKTOP`, `WIDE` 200 mit einem Layout, das `DashboardLayout` annimmt: `breakpoint` wie angefragt, je ein Widget jedes `WidgetType` in der Reihenfolge `UPCOMING_ORDERS`, `THIS_WEEK`, `NOTES`, `NETWORK_SIMULATOR`, Breite 12 / 6 / 4 / 3 je Klasse, Höhe 3, gepackt, keine Überdeckung, `createdAt` gleich `updatedAt`. Zwei Aufrufe liefern dieselben Widget-Ids. Danach ist der Store `dashboardLayouts` leer. | Test |
| A2 | `PUT` mit gültigen `widgets` antwortet 204; das folgende `GET` derselben Klasse liefert genau diese Widgets. Ein zweites `PUT` behält `createdAt` und setzt `updatedAt` neu. Die anderen Klassen liefern weiter ihr Anfangslayout. Nach `resetDemo` liefert `GET` wieder das Anfangslayout. | Test |
| A3 | `PUT` antwortet 400 `VALIDATION_FAILED` mit `invalidParams` und `application/problem+json` (von `Problem` angenommen) und lässt den Store unverändert bei: fehlendem Körper (`$`, `REQUIRED`), `{}` (`widgets`, `REQUIRED`), unbekanntem Feld (`INVALID_VALUE`), 25 Widgets (`widgets`, `TOO_LONG`), `column + width` über 12 (`widgets.0.width`, `INVALID_VALUE`), doppelter Id (`widgets`, `INVALID_VALUE`), zwei Widgets, die sich überdecken (`widgets.1`, `INVALID_VALUE`), unbekannter Klasse im Pfad (`breakpoint`, `INVALID_VALUE`). `GET` mit unbekannter Klasse antwortet 404 `NOT_FOUND`. | Test |
| A4 | `sendJson(path, { method, body, signal })` sendet den Körper als JSON mit `Content-Type: application/json`, löst bei 2xx ohne Wert auf und wirft bei einer Fehlerantwort `ApiError` mit `status` und `errorCode` aus dem Problem (sonst `UNKNOWN`). | Test |
| A5 | `collectWidgetDefinitions` nimmt die Module von `../widgets/*/widget.tsx` an und wirft mit dem Pfad im Text, wenn `widget.type` kein `WidgetType` ist, `widget.component` kein `React.lazy`-Objekt ist oder ein Typ zweimal registriert ist. Keine Datei in `apps/web/src/features/dashboard/` außer Tests enthält den Pfad eines Verzeichnisses unter `features/widgets/`. Die Route `/dashboard` und ihr Navigationseintrag kommen über `route.tsx`. | Test |
| A6 | Bildschirm `/dashboard` in allen fünf Geräteprojekten (neuer Kontext, Anfangszustand): Der Navigationseintrag „Dashboard“ führt dorthin; vier Karten in der Reihenfolge von A1 mit den deutschen Titeln „Nächste Aufträge“, „Diese Woche“, „Notizen“, „Netzwerk-Simulator“, jede mit Platzhalter; Karten je Zeile: `phone` 1, `tablet-portrait` und `tablet-landscape` 2, `desktop` 3, `wide` 4. | Browser (End-to-End, `/verify`) |
| A7 | Lade- und Fehlerzustand in allen fünf Geräteprojekten: mit `network: { latencyMs: 1500 }` zuerst `dashboard-loading`, danach `dashboard-grid`; mit `network: { offline: true }` `dashboard-error` mit `dashboard-retry` und kein `dashboard-grid`. Leerzustand: Nach dem Entfernen aller vier Widgets zeigt der Bildschirm `dashboard-empty` mit einem Knopf „Widget hinzufügen“, auch nach dem Neuladen. | Browser (End-to-End, `/verify`), Test |
| A8 | Verschieben per Zeiger in allen fünf Geräteprojekten, mit der Maus in `desktop` und `wide`, per Touch in `phone`, `tablet-portrait` und `tablet-landscape`: Das erste Widget am Griff auf das zweite gezogen tauscht die beiden; die neue Reihenfolge steht nach dem Neuladen. Nur der Griff hat `touch-action: none`; die Karte hat es nicht. | Browser (End-to-End, `/verify`) |
| A9 | Verschieben per Tastatur in allen fünf Geräteprojekten: Fokus mit Tab auf den Griff des ersten Widgets, Leertaste nimmt auf, Pfeil rechts (auf `phone` Pfeil unten) verschiebt um eine Position, Leertaste legt ab; die Reihenfolge steht nach dem Neuladen. Escape statt Ablegen lässt die Reihenfolge unverändert. Die Live-Region (Rolle `status`) sagt nacheinander „Nächste Aufträge aufgenommen, Position 1 von 4.“, „… Position 2 von 4.“ und „Nächste Aufträge auf Position 2 von 4 abgelegt.“; der Griff hat den Namen „Nächste Aufträge verschieben“ und über `aria-describedby` die Anleitung. | Browser (End-to-End, `/verify`) |
| A10 | Hinzufügen und Entfernen in allen fünf Geräteprojekten: „Entfernen“ an „Diese Woche“ nimmt die Karte weg und zeigt eine Meldung mit „Rückgängig“; „Rückgängig“ stellt sie an der alten Position wieder her. Der Dialog „Widget hinzufügen“ bietet nur fehlende Typen an; die Auswahl fügt das Widget am Ende mit der Standardgröße der Klasse an. Sind alle vier da, zeigt der Dialog `dashboard-add-none`. Jeder Stand gilt nach dem Neuladen. | Browser (End-to-End, `/verify`) |
| A11 | Layout je Geräteklasse in allen fünf Geräteprojekten: Nach dem Tausch der ersten beiden Widgets zeigt eine andere Klasse (Fenster auf 1440 px, im Projekt `desktop` und `wide` auf 390 px) ihr Anfangslayout; zurück in der eigenen Klasse steht der Tausch. | Browser (End-to-End, `/verify`) |
| A12 | Scheitert `PUT` (503 `SERVICE_UNAVAILABLE`), zeigt das Dashboard wieder den Stand vor der Änderung und eine Meldung „Das Layout wurde nicht gespeichert.“; nach einem erfolgreichen `PUT` liest das Dashboard das Layout neu (Invalidierung, A7.2). Speichervorgänge laufen nacheinander in der Reihenfolge der Änderungen. | Test |
| A13 | Eine registrierte Widget-Definition lädt ihr `component` erst beim Rendern der Karte: bis dahin zeigt die Karte `dashboard-widget-loading`, danach den Inhalt. Scheitert das Laden oder wirft das Widget, zeigt nur diese Karte `dashboard-widget-error`; die anderen Karten bleiben unverändert. | Test |
| A14 | Jede Widget-Karte hat `container-type: inline-size` (alle fünf Geräteprojekte); die Kopfzeile ordnet Titel und Knöpfe über `@container` an. Die CSS-Dateien in `apps/web/src/features/dashboard/` enthalten keine `@media`-Regel und keinen Farbwert. | Browser (End-to-End), Test |
| A15 | Griff, „Entfernen“ und „Widget hinzufügen“ sind in `phone`, `tablet-portrait`, `tablet-landscape` mindestens 44 × 44 px und in `desktop`, `wide` mindestens 24 × 24 px groß. Mit `reducedMotion: 'reduce'` hat eine Karte beim Verschieben per Tastatur `transition-duration` 0 s, sonst 0,15 s. | Browser (End-to-End, `/verify`) |
| A16 | `packWidgets` und `moveWidget` (Tabelle mit einer Zeile je Fall): Reihenfolge bleibt, keine Überdeckung, `column + width` ≤ 12, Zeilen ohne Lücke; `moveWidget` von Position 1 auf 2, von der letzten auf die erste, auf dieselbe Position. `createWidgetId(now, random)` liefert eine Id, die `Id` annimmt, und für einen späteren `now` eine größere. | Test |
| A17 | Alle Texte stehen in `messages/de.json` und `en.json` des Features (`make lint` ohne Befund). `project-rules/frontend.md` nennt Widget-Registry, die Ausnahme zur Import-Richtung, `sendJson` und die Grenzen der Geräteklassen; `project-rules/testing.md` nennt das Ziehen per Touch über CDP und die Zeile `apps/web/src/features/widgets/<widget>/` in der Tabelle Areas; `docs/architecture/overview.md` nennt die Registry in der Tabelle Modulgrenzen. | Aufruf (`make lint`, `grep`) |

## Contracts

Keine. Die Endpunkte `GET` und `PUT /api/dashboard-layouts/{breakpoint}` stehen mit Schemas und
Statuscodes schon im Katalog aus Spec 0002 (`packages/schema/src/openapi.ts`,
`contracts/api/openapi.yaml`); diese Spec setzt nur die Handler um. `GET` antwortet nie 404 für
eine gültige Klasse, weil das Anfangslayout immer da ist; 404 bleibt für eine unbekannte Klasse.
Die Prüfung auf Überdeckung ist eine 400 `VALIDATION_FAILED`, die der Katalog für `PUT` schon
nennt. Konsumenten: `apps/web` (dieses Feature), später ein echtes Backend über die Datei.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 36, changed lines: 0
  medium  apps/web/e2e/dashboard.spec.ts  (apps/**)
  medium  apps/web/src/api/http.test.ts  (apps/**)
  medium  apps/web/src/api/http.ts  (apps/**)
  medium  apps/web/src/features/dashboard/AddWidgetDialog.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/announcements.ts  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardGrid.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardIcon.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.module.css  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.test.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/grid.test.ts  (apps/**)
  medium  apps/web/src/features/dashboard/grid.ts  (apps/**)
  medium  apps/web/src/features/dashboard/messages/de.json  (apps/**)
  medium  apps/web/src/features/dashboard/messages/en.json  (apps/**)
  medium  apps/web/src/features/dashboard/route.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/styles.test.ts  (apps/**)
  medium  apps/web/src/features/dashboard/useBreakpoint.ts  (apps/**)
  medium  apps/web/src/features/dashboard/useDashboardLayout.ts  (apps/**)
  medium  apps/web/src/features/dashboard/WidgetBoundary.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/WidgetCard.module.css  (apps/**)
  medium  apps/web/src/features/dashboard/WidgetCard.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/widgetId.test.ts  (apps/**)
  medium  apps/web/src/features/dashboard/widgetId.ts  (apps/**)
  medium  apps/web/src/features/dashboard/widgetRegistry.test.ts  (apps/**)
  medium  apps/web/src/features/dashboard/widgetRegistry.ts  (apps/**)
  low     docs/adr/0011-widget-registry-im-dashboard.md  (docs/**)
  low     docs/adr/README.md  (docs/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/specs/0008-dashboard-raster.md  (docs/**)
  medium  packages/mock-api/src/layout/grid.test.ts  (packages/**)
  medium  packages/mock-api/src/layout/grid.ts  (packages/**)
  medium  packages/mock-api/src/layout/handlers.ts  (packages/**)
  medium  packages/mock-api/src/layout/initial-layouts.ts  (packages/**)
  medium  packages/mock-api/src/layout/layout.test.ts  (packages/**)
  medium  project-rules/frontend.md  (project-rules/**)
  medium  project-rules/testing.md  (project-rules/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, keine neue Version des IndexedDB-Schemas. Die
Einstufung mit `--files-from` prüft keine Schlüsselwörter; die geplanten Zeilen brauchen keines
aus `keywords` in `harness/risk-matrix.yml`. Achtung beim Bau: Zeilen in `project-rules/` und
im Code nennen die Datei der Design-Variablen nicht mit Namen (enthält „token“), CSS-Klassen
heißen nicht `truncate`, Playwright-Aufrufe nutzen `locator.evaluate` statt `$eval(`, Texte
sagen „entfernen“ statt „delete from“. Taucht doch ein Schlüsselwort auf, steigt die Stufe auf
high; `/implement` hält dann an. Die Handler lesen und schreiben nur den Store
`dashboardLayouts` in je einer Transaktion (A3.3); Eingaben prüft ein striktes Zod-Schema vor
der ersten Datenbankoperation (A3.1).
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: ja, 0011 „Widget-Registry im Feature Dashboard“ (Status `proposed`, nimmt die
Freigabe dieser Spec an). Bedingung 4: Der Ort der Registry hat Alternativen (Sammlung in
`apps/web/src/app/` mit einem Kontext, den ein Feature nicht importieren darf; gemeinsames Modul
außerhalb von `features/`; Registry im Dashboard) und wirkt auf das Dashboard und die Widgets
von 0009, 0010 und 0016. Bedingung 5: Die Regel „Ein Feature importiert kein anderes Feature.
`app` importiert Features nur über `import.meta.glob`“ aus `project-rules/frontend.md` bekommt
eine Ausnahme: `features/dashboard/widgetRegistry.ts` sammelt `features/widgets/*/widget.tsx`
über `import.meta.glob`; ein Widget importiert nichts aus `dashboard`. Keine Abweichung von
`harness/architecture.md` (A1.6: das Dashboard nutzt die Widgets nur über die Registry, ohne
Schreiben in ihren Zustand) oder `harness/testing.md`; kein Ersetzen einer Grundregel. ADR 0008
wird ausgeführt (dnd-kit, eigenes Raster auf CSS Grid, Größe ändern nicht in dieser Spec).

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit, keine Änderung an Schema, Vertrag und IndexedDB (Version 2): Handler nach Katalog 0002; Anfangslayout aus `src/layout/initial-layouts.ts`, `GET` schreibt nichts.
- Registry im Feature `dashboard` (ADR 0011): `widgetRegistry.ts` sammelt `features/widgets/*/widget.tsx` per `import.meta.glob`; ein Widget exportiert `widget` (`type`, `component` mit `React.lazy`) und importiert nichts aus `dashboard`; Titel je `WidgetType` in `messages/` des Dashboards.
- Raster: 12 Spalten in jeder Klasse, Reihenfolge in Leserichtung, nach jeder Änderung neu gepackt; Standardgröße 12/6/4/3 × 3; keine Größenänderung; Klasse aus der Fensterbreite (600, 1280, 1920 px).
- `sendJson` in `apps/web/src/api/http.ts` (ohne Rückgabewert, `ApiError`); Ids neuer Widgets als UUIDv7 aus eigener Funktion `createWidgetId` (Offene Frage 2).
- Route `/dashboard` mit Navigationseintrag, Startbildschirm bleibt auf `/` (Offene Frage 1); ohne registriertes Widget zeigt jede Karte einen Platzhalter.

Dateien:

- `packages/mock-api/src/layout/handlers.ts`: neu, `GET` und `PUT /api/dashboard-layouts/:breakpoint` mit `withProblemDetails`, `safeParse(..., { reportInput: true })`, `validationProblem`, je eine Transaktion auf `dashboardLayouts`
- `packages/mock-api/src/layout/initial-layouts.ts`: neu, `initialLayout(breakpoint, now)` mit festen UUIDv7-Ids je Klasse und Typ
- `packages/mock-api/src/layout/grid.ts`: neu, `findOverlap(widgets)` (Index des ersten Widgets, das ein früheres überdeckt)
- `packages/mock-api/src/layout/grid.test.ts`: neu
- `packages/mock-api/src/layout/layout.test.ts`: neu, Handler über `fetch` gegen `createServer()`
- `apps/web/src/api/http.ts`: ändern, `sendJson(path, { method, body, signal })`, gemeinsames Lesen des Problems mit `getJson`
- `apps/web/src/api/http.test.ts`: neu
- `apps/web/src/features/dashboard/route.tsx`: neu, `route` (`/dashboard`) und `navigation` (`order: 1`)
- `apps/web/src/features/dashboard/DashboardIcon.tsx`: neu, Inline-SVG mit `aria-hidden`
- `apps/web/src/features/dashboard/DashboardScreen.tsx`: neu, Überschrift, Knopf „Widget hinzufügen“, Lade-, Leer- und Fehlerzustand, `definitions` als Eigenschaft (Standard aus der Registry)
- `apps/web/src/features/dashboard/DashboardScreen.module.css`: neu, Raster mit 12 Spalten, Zeilenhöhe aus Abstandsvariablen
- `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: neu
- `apps/web/src/features/dashboard/DashboardGrid.tsx`: neu, `DndContext`, `SortableContext`, Sensoren, `accessibility` mit Ansagen und Anleitung
- `apps/web/src/features/dashboard/WidgetCard.tsx`: neu, `useSortable`, Kopfzeile mit Titel, Griff und „Entfernen“, Inhalt in `Suspense` und `WidgetBoundary` oder Platzhalter
- `apps/web/src/features/dashboard/WidgetCard.module.css`: neu, `container-type: inline-size`, `@container` für die Kopfzeile, `touch-action: none` am Griff, Übergang mit `var(--motion-duration)`
- `apps/web/src/features/dashboard/WidgetBoundary.tsx`: neu, Error Boundary je Karte mit `ErrorState`
- `apps/web/src/features/dashboard/AddWidgetDialog.tsx`: neu, `Dialog` aus `ui` mit den fehlenden Typen
- `apps/web/src/features/dashboard/widgetRegistry.ts`: neu, `import.meta.glob('../widgets/*/widget.tsx', { eager: true })`, `collectWidgetDefinitions(modules)`, `widgetDefinitions`
- `apps/web/src/features/dashboard/widgetRegistry.test.ts`: neu
- `apps/web/src/features/dashboard/grid.ts`: neu, `GRID_COLUMNS`, `DEFAULT_SIZE` je Klasse, `orderWidgets`, `packWidgets`, `moveWidget`, `appendWidget`, `withoutWidget`
- `apps/web/src/features/dashboard/grid.test.ts`: neu
- `apps/web/src/features/dashboard/widgetId.ts`: neu, `createWidgetId(now, random)` nach RFC 9562 (UUIDv7) mit `crypto.getRandomValues` als Standard
- `apps/web/src/features/dashboard/widgetId.test.ts`: neu
- `apps/web/src/features/dashboard/useBreakpoint.ts`: neu, Klasse aus `useMediaQuery` (`ui`)
- `apps/web/src/features/dashboard/useDashboardLayout.ts`: neu, Query `['dashboard-layouts', breakpoint]`, Mutation mit `scope`, Optimistic Update, Rückfall, Invalidierung, Meldungen
- `apps/web/src/features/dashboard/announcements.ts`: neu, Ansagen und Anleitung für dnd-kit aus i18n, Koordinaten-Funktion für die Tastatur
- `apps/web/src/features/dashboard/styles.test.ts`: neu, liest die CSS-Dateien des Features mit `?raw`
- `apps/web/src/features/dashboard/messages/de.json`: neu
- `apps/web/src/features/dashboard/messages/en.json`: neu
- `apps/web/e2e/dashboard.spec.ts`: neu
- `project-rules/frontend.md`: ändern, Abschnitte Structure (Registry, Ausnahme der Import-Richtung), State and data (`sendJson`), UI (Geräteklassen, Container Queries je Widget)
- `project-rules/testing.md`: ändern, Abschnitt End-to-End (Ziehen per Maus, Touch über CDP, Tastatur), Tabelle Areas um `apps/web/src/features/widgets/<widget>/`
- `docs/architecture/overview.md`: ändern, Tabelle Modulgrenzen (Dashboard mit Registry, Widgets), Satz zur Registrierung
- `docs/adr/0011-widget-registry-im-dashboard.md`: neu, Status `accepted` (mit der Freigabe der Spec)
- `docs/adr/README.md`: ändern, Zeile 0011
- `docs/specs/0008-dashboard-raster.md`: neu

Anfangslayout (A1), Höhe jeweils 3, Reihenfolge `UPCOMING_ORDERS`, `THIS_WEEK`, `NOTES`,
`NETWORK_SIMULATOR`:

| Klasse | Breite | Positionen (`column`, `row`) |
|---|---|---|
| `PHONE` | 12 | (0, 0), (0, 3), (0, 6), (0, 9) |
| `TABLET` | 6 | (0, 0), (6, 0), (0, 3), (6, 3) |
| `DESKTOP` | 4 | (0, 0), (4, 0), (8, 0), (0, 3) |
| `WIDE` | 3 | (0, 0), (3, 0), (6, 0), (9, 0) |

Testids (Präfix `dashboard-`, `<type>` ist der `WidgetType` in Kleinbuchstaben mit
Bindestrichen, z. B. `upcoming-orders`): `dashboard-screen`, `dashboard-grid`,
`dashboard-loading`, `dashboard-error`, `dashboard-retry`, `dashboard-empty`, `dashboard-add`,
`dashboard-add-option-<type>`, `dashboard-add-none`, `dashboard-widget-<type>`,
`dashboard-move-<type>`, `dashboard-remove-<type>`, `dashboard-widget-placeholder`,
`dashboard-widget-loading`, `dashboard-widget-error`.

Schritte:

1. `packages/mock-api/src/layout/`: `grid.ts` mit `findOverlap`, `initial-layouts.ts`,
   `handlers.ts`. `GET`: Pfad mit `z.object({ breakpoint: Breakpoint })` prüfen, sonst 404
   `NOT_FOUND`; `readonly`-Transaktion, ohne Datensatz `initialLayout(breakpoint, now)`. `PUT`:
   Pfad und Körper prüfen (ungültiges JSON zählt als fehlender Körper), dann `findOverlap`
   (`widgets.<i>`, `INVALID_VALUE`), dann eine `readwrite`-Transaktion: vorhandenes `createdAt`
   behalten, `updatedAt` neu, 204. Tests zu A1 bis A3.
2. `apps/web/src/api/http.ts`: `sendJson` und `http.test.ts` gegen die Handler aus Schritt 1
   (A4).
3. `grid.ts`, `widgetId.ts` mit Tabellen-Tests (A16); `widgetRegistry.ts` mit
   `collectWidgetDefinitions` und Test (A5). Ein Widget exportiert
   `widget = { type, component: lazy(() => import('./<Name>Widget.tsx')) }`; die Registry prüft
   `type` mit `WidgetType` und `component.$$typeof === Symbol.for('react.lazy')`.
4. `useBreakpoint.ts`, `useDashboardLayout.ts`: Query je Klasse; jede Änderung erzeugt die
   vollständige Liste (`packWidgets`), setzt sie optimistisch in den Cache und sendet `PUT` mit
   `sendJson`; Mutationen mit `scope: { id: 'dashboard-layouts' }` laufen nacheinander; bei
   Fehler Rückfall und `showToast`; danach `invalidateQueries` (A12).
5. `WidgetCard.tsx`, `WidgetBoundary.tsx`, `DashboardGrid.tsx`, `announcements.ts`,
   `AddWidgetDialog.tsx`, `DashboardScreen.tsx`, CSS, `messages/`, `route.tsx`,
   `DashboardIcon.tsx`. Sensoren: `PointerSensor` mit Aktivierung ab 4 px am Griff,
   `KeyboardSensor` mit der Koordinaten-Funktion aus `announcements.ts`. Übergang über CSS mit
   `var(--motion-duration)`, `useSortable` ohne eigene Übergangszeit. Entfernen mit
   `showToast({ undo })`, das die vorige Liste wieder speichert. Tests in
   `DashboardScreen.test.tsx` (A7 Leerzustand, A12, A13) und `styles.test.ts` (A14).
6. `apps/web/e2e/dashboard.spec.ts` (A6 bis A11, A14, A15). Ziehen per Maus mit `page.mouse`
   in Schritten; per Touch über `page.context().newCDPSession(page)` und
   `Input.dispatchTouchEvent` (`touchStart`, mehrere `touchMove`, `touchEnd`), Chromium macht
   daraus Pointer Events vom Typ `touch`. Der Fall „offline“ wartet wegen der drei
   Wiederholungen des `QueryClient` mit einem eigenen Timeout von 15 s (wie `demo.spec.ts`).
   Reihenfolge lesen über die Testids der Karten in DOM-Reihenfolge.
7. `project-rules/frontend.md`, `project-rules/testing.md`, `docs/architecture/overview.md`,
   ADR 0011 und `docs/adr/README.md` (A17); `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/layout/layout.test.ts`: answers the initial layout for every breakpoint; returns the same widget ids on every call; writes nothing when it answers the initial layout |
| A2 | `packages/mock-api/src/layout/layout.test.ts`: stores a valid layout per breakpoint; keeps the creation time on a second write; keeps the initial layout of the other breakpoints; answers the initial layout after a reset |
| A3 | `packages/mock-api/src/layout/layout.test.ts`: rejects invalid layouts with validation problems (eine Zeile je Fall); leaves the store unchanged after a rejected write; answers not found for an unknown breakpoint; `packages/mock-api/src/layout/grid.test.ts`: finds the first overlapping widget (Tabelle) |
| A4 | `apps/web/src/api/http.test.ts`: sends the body as json; resolves without a value on success; throws an api error with the error code of the problem |
| A5 | `apps/web/src/features/dashboard/widgetRegistry.test.ts`: collects the widget of every widget directory; rejects an unknown widget type; rejects a component that is not lazy; rejects a second widget of the same type; names no widget directory in the dashboard sources; `apps/web/src/app/router.test.tsx` unverändert grün |
| A6 | `apps/web/e2e/dashboard.spec.ts`: opens the dashboard from the navigation; shows the initial layout of the device class (alle fünf Projekte) |
| A7 | `apps/web/e2e/dashboard.spec.ts`: shows the loading state during the latency; shows the error state when the network is offline; shows the empty state after removing every widget; `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: shows the empty state for a layout without widgets |
| A8 | `apps/web/e2e/dashboard.spec.ts`: moves a widget with the pointer of the device |
| A9 | `apps/web/e2e/dashboard.spec.ts`: moves a widget with the keyboard and announces each step; keeps the order when the move is cancelled |
| A10 | `apps/web/e2e/dashboard.spec.ts`: removes a widget and restores it with undo; adds a missing widget at the end; shows no option when every widget is present |
| A11 | `apps/web/e2e/dashboard.spec.ts`: keeps a separate layout per device class |
| A12 | `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: restores the previous layout when saving fails; reads the layout again after saving; saves changes in their order |
| A13 | `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: shows the loading state until the widget is loaded; shows the error state only in the card of a failing widget (Test-Definitionen mit `lazy`, als Eigenschaft `definitions` übergeben) |
| A14 | `apps/web/e2e/dashboard.spec.ts`: makes every widget card a size container; `apps/web/src/features/dashboard/styles.test.ts`: uses container queries and no media queries |
| A15 | `apps/web/e2e/dashboard.spec.ts`: sizes the controls for the pointer of the device; turns off the transition for reduced motion |
| A16 | `apps/web/src/features/dashboard/grid.test.ts`: packs widgets in reading order without overlap; moves a widget to a new position (Tabelle); `apps/web/src/features/dashboard/widgetId.test.ts`: creates a uuidv7 that the id schema accepts; orders ids by time |
| A17 | Aufruf: `make lint` (`scripts/check-messages.ts`); `grep` nach `widgetRegistry`, `sendJson`, `dispatchTouchEvent`, `features/widgets` in `project-rules/frontend.md`, `project-rules/testing.md`, `docs/architecture/overview.md` |

Testdaten-Zustände: Vitest: `fresh` (neue `IDBFactory` je Test aus `apps/web/src/test/setup.ts`
und den Tests in `packages/mock-api`); ein gespeichertes Layout entsteht nur über `PUT` durch
den Handler, nie von Hand; `resetDemo` aus `src/seed/demo-state.ts` für A2; `now` und `random`
von `createWidgetId` und `initialLayout` sind feste Werte des Tests; der Fehler in A12 über
`server.use(...)` mit 503. End-to-End: neuer Browser-Kontext je Test, ohne Fixture-Option
`example-data` über den ersten Start, Store `dashboardLayouts` leer, also Anfangslayout;
`network: { latencyMs: 1500 }` und `network: { offline: true }` über `apps/web/e2e/fixtures.ts`
(unverändert). Kein neuer Testdaten-Zustand.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Route des Dashboards: `/` statt des Startbildschirms oder eigener Pfad `/dashboard` mit
  Startbildschirm auf `/`? Mit `/` müssten `apps/web/src/features/start/route.tsx`,
  `apps/web/src/app/router.test.tsx`, `apps/web/e2e/start.spec.ts`, `apps/web/e2e/demo.spec.ts`,
  `apps/web/e2e/shell.spec.ts` und `apps/web/e2e/unsupported-browser.spec.ts` angepasst werden
  (alle nutzen `start-*` auf `/`), außerhalb der Bereiche dieser Spec. Empfehlung: `/dashboard`
  in dieser Welle, Navigationseintrag mit `order: 1`; der Wechsel auf `/` folgt in einer kleinen
  eigenen Spec nach 0016, wenn der Demo-Status in der Karte „Netzwerk-Simulator“ steht. → `/dashboard`, Startbildschirm bleibt auf `/`. (Morten Möller, 2026-12-08)
- [x] Ids neuer Widgets: `apps/web` hat `uuid` nicht als Abhängigkeit, `Id` verlangt UUIDv7.
  Eigene Funktion `createWidgetId` (etwa 15 Zeilen nach RFC 9562, getestet, keine Änderung am
  Lockfile) oder `uuid` in `apps/web/package.json` (Lockfile, Spec läuft allein in ihrer
  Welle)? Empfehlung: eigene Funktion im Dashboard; braucht 0010 sie auch, zieht sie nach A1.3 in
  ein gemeinsames Modul. → Eigene Funktion `createWidgetId`. (Morten Möller, 2026-12-08)
- [x] Inhalt des Anfangslayouts: je Klasse alle vier `WidgetType` wie in der Tabelle unter
  `Umsetzung` (bis 0009, 0010, 0016 mit Platzhalter), oder nur `NETWORK_SIMULATOR`? Empfehlung:
  alle vier; dann ändert keine spätere Widget-Spec `packages/mock-api/src/layout/`. → Alle vier Widget-Typen. (Morten Möller, 2026-12-08)
- [x] Titel der Widgets: in `messages/` des Dashboards je `WidgetType` (Bezeichnung eines
  Enum-Werts aus dem Vertrag, Platzhalter und Dialog brauchen ihn schon jetzt) oder in der
  Widget-Definition? Empfehlung: im Dashboard; die Widget-Specs legen dann nur Dateien in ihrem
  Verzeichnis an. → Titel im Dashboard. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `dashboard.spec.ts` und die vorhandenen Specs auf allen fünf
  Geräteprojekten)
- betroffene Tests: `packages/mock-api/src/layout/layout.test.ts`,
  `packages/mock-api/src/layout/grid.test.ts`, `packages/mock-api/src/status/status.test.ts`
  (Registrierung der Handler), `apps/web/src/api/http.test.ts`,
  `apps/web/src/features/dashboard/*.test.ts(x)`, `apps/web/src/app/router.test.tsx`,
  `apps/web/src/shell/AppShell.test.tsx`
- Aufrufe: `make lint`, `grep` zu A17
- Browser: Dashboard (`/dashboard`) zu A6 bis A11, A14, A15 über `make e2e`; im Vorschau-Deploy
  auf Phone und Desktop je ein Widget per Zeiger und per Tastatur verschieben, eines entfernen
  und mit „Rückgängig“ zurückholen, neu laden

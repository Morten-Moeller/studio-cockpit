---
id: "0016"
title: Widget „Netzwerk-Simulator“
status: done
risk: medium
adrs: ["0012"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: "#13"
note: alle Kriterien erfüllt (A2: Optionstext nach formatNumber „1.500 ms“)
---

# Widget „Netzwerk-Simulator“

## Ziel

Wer die Demo ausprobiert, soll Latenz, Fehlerquote und Offline des Netzwerk-Simulators im
Dashboard einstellen und die Demo auf den Anfangszustand zurücksetzen können, ohne
Entwicklerwerkzeuge. Diese Spec baut die Karte `NETWORK_SIMULATOR` als Widget, reicht dafür das
Objekt `Demo` aus `startDemo()` von `apps/web/src/main.tsx` an das Widget weiter und sorgt dafür,
dass das Dashboard bei Offline oder hoher Fehlerquote nicht ohne diese Karte dasteht. Gelöst ist
es, wenn die Karte in jeder Geräteklasse erscheint, jede Einstellung sofort für die nächste
Anfrage unter `/api/` gilt, beim Wechsel der Ansicht und nach dem Neuladen erhalten bleibt,
Offline sich immer wieder abschalten lässt und „Demo zurücksetzen“ alle Ansichten ohne Neuladen
auf die Anfangsdaten bringt.

## Scope

### Enthalten

- Widget `apps/web/src/features/widgets/network-simulator/` nach ADR 0011: `widget.tsx` mit
  `widget = { type: 'NETWORK_SIMULATOR', component: lazy(...) }`, Inhalt der Karte, Dialog zum
  Zurücksetzen, `messages/` (Namespace `widgets/network-simulator`), Testids mit Präfix
  `widget-network-simulator-`, Tests. Der Name des Verzeichnisses folgt dem `WidgetType` und der
  Testid der Karte (`dashboard-widget-network-simulator`); die Roadmap nennt bisher
  `widgets/network/` und wird angepasst.
- Bedienelemente: Auswahl „Latenz“ (0, 250, 500, 1000, 2000, 5000 ms), Auswahl „Fehlerquote“
  (0, 5, 10, 25, 50, 100 %), Schalter „Offline“, Knopf „Demo zurücksetzen“ mit Bestätigung im
  `Dialog` aus `apps/web/src/ui/` (Offene Frage 1). Ein aktueller Wert außerhalb der Stufen (aus
  der E2E-Einstellung) erscheint als zusätzliche Option an seiner Stelle.
- Zugang zum Objekt `Demo`: `apps/web/src/api/demoContext.tsx` mit `DemoProvider` und
  `useDemo()`; `main.tsx` legt `DemoProvider` um den Router, nur wenn der Worker läuft.
- Einstellungen im Query-Cache unter `['network-settings']` (Lesen über
  `demo.readNetworkSettings()`, Schreiben über `demo.updateNetworkSettings()` als Mutation mit
  Optimistic Update, Rückfall und Meldung). Nach einer gespeicherten Änderung
  `queryClient.invalidateQueries()` ohne Filter: jede Ansicht liest mit den neuen Einstellungen
  neu, nach „Offline aus“ verschwinden die Fehlerzustände ohne „Erneut versuchen“. Gespeichert
  sind die Einstellungen schon durch die Mock-API im Store `meta` (Spec 0005).
- Zurücksetzen über `demo.reset()`, danach `queryClient.invalidateQueries()` ohne Filter: das
  Dashboard zeigt wieder das Anfangslayout, die Karte die Standardwerte. Der Knopf ist gesperrt,
  solange eine Mutation läuft (`useIsMutating()`), damit kein Schreibzugriff nach dem
  Zurücksetzen ankommt.
- Rückweg aus Offline im Dashboard (ADR 0012): `DashboardScreen` zeigt das Raster weiter, wenn
  ein erneutes Laden des Layouts scheitert und ein Layout im Cache ist (kein Skeleton, kein
  `dashboard-error`). Ohne Layout im Cache zeigt es unter `dashboard-error` die Karte
  `dashboard-fallback` mit dem Widget des Typs `NETWORK_SIMULATOR` aus der Registry, wenn eines
  registriert ist. Die Registry bleibt der einzige Weg zu Widgets; das Dashboard nennt nur den
  Typ, kein Verzeichnis (ADR 0011).
- `apps/web/e2e/dashboard.spec.ts`: „shows the initial layout of the device class“ prüft Titel
  und Reihenfolge und je Karte, dass weder `dashboard-widget-loading` noch
  `dashboard-widget-error` bleibt; den Platzhalter prüft nur noch der Komponententest mit leerer
  Registry. So bricht ein späteres Widget (0009, 0010) den Test nicht.
- `packages/mock-api/src/node.ts` exportiert zusätzlich `createNetworkSimulator` und `createDemo`
  für Komponententests gegen ein echtes `Demo`.
- Regeltexte: `project-rules/frontend.md` (Muster für Widgets: Testid-Präfix `widget-<widget>-`,
  Namespace `widgets/<widget>`; `apps/web/src/api/` mit `demoContext.tsx`; Einstellungen des
  Simulators im Query-Cache; Rückweg im Fehlerzustand des Dashboards), `project-rules/testing.md`
  (Areas für Widgets auf `apps/web/e2e/widget-<widget>.spec.ts`, `createDemo` und
  Speicherfehler im Komponententest), `project-rules/backend.md` (Exporte von `src/node.ts`),
  `docs/architecture/overview.md`, ADR 0012 mit Zeile in `docs/adr/README.md`.
- `docs/roadmap.md`: Neuplanung der Wellen 5 bis 8 (Schritt 9).

### Nicht enthalten

- Änderungen an `contracts/`, `packages/schema`, am IndexedDB-Schema, an Manifesten und
  Lockfile; an `packages/mock-api/` nur die zwei Exporte in `src/node.ts`.
- `apps/web/e2e/fixtures.ts` bleibt unverändert.
- Freie Eingabe beliebiger Werte für Latenz und Fehlerquote; die Auswahl hat feste Stufen
  innerhalb der Grenzen von `NetworkSettings`, also keine Prüfung von Eingaben.
- Sprache und Farbschema: „Demo zurücksetzen“ ändert sie nicht (sie liegen in `localStorage`).
- Abgleich zwischen Tabs (wie Spec 0005): ein anderer Tab übernimmt die Einstellungen beim
  nächsten Laden.
- Rückgängig für „Demo zurücksetzen“: `reset()` leert alle Stores; ein Rückgängig bräuchte eine
  Kopie der Datenbank.
- Ein Hinweis im Raster, dass das Layout gerade nicht neu geladen werden konnte; das Raster zeigt
  den letzten Stand, Speichern scheitert weiter mit der Meldung aus 0008.

## Begriffe

Netzwerk-Simulator, Latenz, Fehlerquote, Offline, Anfangszustand, Demo zurücksetzen, Beispieldaten
wie in Spec 0005; Dashboard-Layout, Geräteklasse und Widget wie in Spec 0002 und 0008. Das Glossar
ist noch leer; diese Begriffe stehen dort mit `/domain` an.

| Begriff | Bedeutung hier |
|---|---|
| Einstellungen des Simulators | `NetworkSettings` (`latencyMs`, `errorRatePercent`, `offline`), gelesen und geschrieben über das Objekt `Demo` |
| Objekt `Demo` | Rückgabe von `startDemo()` mit `readNetworkSettings`, `updateNetworkSettings`, `reset`; geht nicht über `/api/`, wirkt also auch bei Offline und Fehlerquote 100 % |
| Rückweg-Karte | Karte `dashboard-fallback` unter dem Fehlerzustand des Dashboards mit dem Widget `NETWORK_SIMULATOR`. Neu, mit /domain ins Glossar |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Bildschirm `/dashboard` in allen fünf Geräteprojekten (neuer Kontext, Anfangszustand; `phone` = `PHONE`, `tablet-*` = `TABLET`, `desktop` = `DESKTOP`, `wide` = `WIDE`): Die Karte `dashboard-widget-network-simulator` zeigt `widget-network-simulator-panel` statt `dashboard-widget-placeholder`, mit „Latenz“ auf „0 ms“, „Fehlerquote“ auf „0 %“, Schalter „Offline“ aus (`aria-checked="false"`) und dem Knopf „Demo zurücksetzen“. | Browser (End-to-End, `/verify`) |
| A2 | Mit `network: { latencyMs: 1500, errorRatePercent: 30 }` zeigt die Karte „1500 ms“ und „30 %“ als gewählte Werte; die Optionen sind aufsteigend und enthalten die festen Stufen und den aktuellen Wert je einmal. | Browser (End-to-End), Test |
| A3 | Wirkung in allen fünf Geräteprojekten: „Fehlerquote“ auf 100 % lässt `fetch('/api/status')` im Fenster mit 503 antworten; „Latenz“ auf 1000 ms bei Fehlerquote 0 % lässt dieselbe Anfrage frühestens nach 1000 ms mit 200 antworten. | Browser (End-to-End) |
| A4 | Offline in allen fünf Geräteprojekten, per Tap in `phone`, `tablet-portrait`, `tablet-landscape`, per Maus in `desktop`, `wide` und per Tastatur (Tab auf den Schalter, Leertaste) in allen: An lässt `fetch('/api/status')` mit `TypeError` enden; derselbe Schalter schaltet wieder ab, danach antwortet die Anfrage 200. | Browser (End-to-End, `/verify`) |
| A5 | Erhalt in allen fünf Geräteprojekten: Nach „Latenz“ 250 ms und „Fehlerquote“ 5 % zeigt die Karte nach dem Wechsel zu „Aufträge“ über die Navigation und zurück zu „Dashboard“ dieselben Werte, ebenso nach dem Neuladen. | Browser (End-to-End, `/verify`) |
| A6 | Rückweg mit Layout im Cache in allen fünf Geräteprojekten: Offline an in der Karte, Wechsel zu „Aufträge“ und zurück zu „Dashboard“: `dashboard-grid` mit den vier Karten bleibt sichtbar, kein `dashboard-error`, Offline steht auf an; Offline aus in derselben Karte, danach antwortet `fetch('/api/status')` mit 200 und die Karten bleiben. | Browser (End-to-End, `/verify`) |
| A7 | Rückweg ohne Layout in allen fünf Geräteprojekten: Mit `network: { offline: true }` zeigt `/dashboard` `dashboard-error` und darunter `dashboard-fallback` mit „Netzwerk-Simulator“ und Offline an; Offline aus dort lässt ohne Neuladen und ohne „Erneut versuchen“ `dashboard-grid` mit den vier Karten erscheinen, `dashboard-error` und `dashboard-fallback` verschwinden; nach dem Neuladen bleibt das Raster. | Browser (End-to-End, `/verify`) |
| A8 | `DashboardScreen` (Komponententest): Scheitert ein erneutes Laden des Layouts (503), bleibt das Raster mit dem Stand aus dem Cache. Scheitert das erste Laden, zeigt es `dashboard-error` und darunter `dashboard-fallback` mit der Definition des Typs `NETWORK_SIMULATOR`; ohne diese Definition gibt es kein `dashboard-fallback`. Mit leerer Registry zeigt jede Karte des Anfangslayouts den Platzhalter. Keine Datei in `features/dashboard/` außer Tests nennt ein Verzeichnis unter `features/widgets/` (`widgetRegistry.test.ts`). | Test |
| A9 | `apps/web/e2e/dashboard.spec.ts` prüft in „shows the initial layout of the device class“ Titel, Reihenfolge und je Karte kein bleibendes `dashboard-widget-loading` und kein `dashboard-widget-error`, aber nicht `dashboard-widget-placeholder`; die Spec ist mit dem neuen Widget in allen fünf Geräteprojekten grün. | Browser (End-to-End), Aufruf (`grep`) |
| A10 | Zurücksetzen in allen fünf Geräteprojekten: Nach „Entfernen“ an „Diese Woche“, „Latenz“ 500 ms und Offline an öffnet „Demo zurücksetzen“ einen Dialog mit Titel, Text und den Knöpfen „Zurücksetzen“ und „Abbrechen“. „Abbrechen“ und Escape schließen ihn ohne Änderung, der Fokus steht wieder auf „Demo zurücksetzen“. „Zurücksetzen“ schließt ihn und zeigt die Meldung „Die Demo wurde zurückgesetzt.“; ohne Neuladen stehen die vier Karten in der Reihenfolge des Anfangslayouts, die Karte zeigt 0 ms, 0 % und Offline aus, `fetch('/api/status')` antwortet 200; nach dem Neuladen gilt derselbe Stand. | Browser (End-to-End, `/verify`) |
| A11 | Fehlerpfade (Komponententest mit echtem `Demo` aus `createDemo` und einem `IDBFactory`, dessen `open` scheitert): Scheitert das Speichern einer Einstellung, zeigt die Auswahl wieder den alten Wert und eine Meldung „Die Einstellung wurde nicht gespeichert.“; scheitert das Zurücksetzen, bleibt der Dialog offen und eine Meldung „Die Demo wurde nicht zurückgesetzt.“ erscheint. Während einer laufenden Mutation ist „Zurücksetzen“ gesperrt. | Test |
| A12 | Bedienung in allen fünf Geräteprojekten: Tab erreicht nacheinander „Latenz“, „Fehlerquote“, „Offline“, „Demo zurücksetzen“; jedes Element hat einen zugänglichen Namen, der Schalter hat die Rolle `switch`. Die Elemente sind in `phone`, `tablet-portrait`, `tablet-landscape` mindestens 44 × 44 px und in `desktop`, `wide` mindestens 24 × 24 px groß (Auswahl: Höhe). | Browser (End-to-End, `/verify`) |
| A13 | Der Inhalt der Karte und von `dashboard-fallback` läuft in keinem der fünf Geräteprojekte waagerecht über (`scrollWidth` ≤ `clientWidth`). Die CSS-Datei des Widgets nutzt `@container`, enthält keine `@media`-Regel und keinen Farbwert; `dashboard-fallback` ist ein Größen-Container wie jede Karte. | Browser (End-to-End), Test |
| A14 | Mit Sprache Englisch (`studio-cockpit.language` = `en`) zeigt die Karte „Latency“, „Error rate“, „Offline“ und „Reset demo“; alle Texte stehen in `messages/de.json` und `en.json` des Widgets und des Dashboards (`make lint` ohne Befund). | Browser (End-to-End), Aufruf (`make lint`) |
| A15 | `useDemo()` außerhalb von `DemoProvider` wirft einen Fehler, der `DemoProvider` nennt. `main.tsx` legt `DemoProvider` nur um den Router, wenn `startDemo()` ein `Demo` geliefert hat; sonst bleibt `UnsupportedBrowserScreen` (`unsupported-browser.spec.ts` unverändert grün). Nur `main.tsx`, das Widget und Tests importieren `demoContext.tsx`; kein Modul hält `Demo` in einer Variablen auf Modulebene. | Test, Aufruf (`grep`), Browser (End-to-End, bestehend) |
| A16 | `project-rules/frontend.md` nennt Testid-Präfix `widget-<widget>-` und Namespace `widgets/<widget>` für Widgets, `demoContext.tsx` unter `apps/web/src/api/`, den Query-Schlüssel `['network-settings']` und die Rückweg-Karte; `project-rules/testing.md` nennt in Areas `apps/web/e2e/widget-<widget>.spec.ts` und `createDemo` mit Speicherfehler im Komponententest; `project-rules/backend.md` die Exporte von `src/node.ts`; `docs/architecture/overview.md` `demoContext.tsx` und die Rückweg-Karte; `docs/roadmap.md` die neuen Wellen; ADR 0012 steht in `docs/adr/README.md`. | Aufruf (`grep`) |

## Contracts

Keine. Das Widget nutzt keinen Endpunkt; Einstellungen und Zurücksetzen laufen über das Objekt
`Demo` von `@studio-cockpit/mock-api/browser` (Entscheidung in Spec 0005, ADR 0002: die Steuerung
der Demo gehört nicht in den Vertrag). `packages/schema` bleibt unverändert; `NETWORK_SIMULATOR`
ist schon ein `WidgetType`. Die neuen Exporte von `@studio-cockpit/mock-api/node` sind nur für
Tests.

## Risiko

```
risk: medium
files: 30, changed lines: 0
  medium  apps/web/e2e/dashboard.spec.ts  (apps/**)
  medium  apps/web/e2e/widget-network-simulator.spec.ts  (apps/**)
  medium  apps/web/src/api/demoContext.test.tsx  (apps/**)
  medium  apps/web/src/api/demoContext.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.test.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/FallbackWidget.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/WidgetBoundary.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/WidgetCard.tsx  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/messages/de.json  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/messages/en.json  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.module.css  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.test.tsx  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.tsx  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/ResetDemoDialog.tsx  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/settingOptions.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/settingOptions.ts  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/styles.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/useNetworkSettings.ts  (apps/**)
  medium  apps/web/src/features/widgets/network-simulator/widget.tsx  (apps/**)
  medium  apps/web/src/main.tsx  (apps/**)
  low     docs/adr/0012-demo-steuerung-und-rueckweg-aus-offline.md  (docs/**)
  low     docs/adr/README.md  (docs/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/roadmap.md  (docs/**)
  low     docs/specs/0016-netzwerk-simulator-widget.md  (docs/**)
  medium  packages/mock-api/src/node.ts  (packages/**)
  medium  project-rules/backend.md  (project-rules/**)
  medium  project-rules/frontend.md  (project-rules/**)
  medium  project-rules/testing.md  (project-rules/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, kein neues IndexedDB-Schema; in `packages/` nur
zwei Exporte für Tests. `--files-from` prüft keine Schlüsselwörter; die geplanten Zeilen brauchen
keines aus `keywords` in `harness/risk-matrix.yml`. Achtung beim Bau: Zeilen in `project-rules/`
und im Code nennen die Datei der Design-Variablen nicht mit Namen, Playwright-Aufrufe nutzen
`page.evaluate` und `locator.evaluate`, nie die Kurzform mit Dollarzeichen; Texte sagen
„zurücksetzen“ und „entfernen“. Taucht doch ein Schlüsselwort auf, steigt die Stufe auf high;
`/implement` hält dann an. Das Widget schreibt nur über `Demo` (A1.4: der Zustand des Simulators
gehört der Mock-API); das Dashboard schreibt nichts im Widget.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: ja, 0012 „Steuerung der Demo im Frontend und Rückweg aus Offline“ (Status `proposed`,
nimmt die Freigabe dieser Spec an). Bedingung 5: ADR 0011 hält in seinen Folgen fest, dass 0016
keine Datei des Dashboards ändert; diese Spec ändert `DashboardScreen.tsx`, `WidgetCard.tsx` und
`WidgetBoundary.tsx`, und das Dashboard kennt mit `NETWORK_SIMULATOR` einen Widget-Typ beim
Namen. ADR 0012 hält diese Ausnahme fest (ADR 0011 bleibt `accepted`, Registry und
Import-Richtung bleiben). Bedingung 4: Der Rückweg hat Alternativen (Rückweg-Karte im Dashboard;
Offline übersteht das Neuladen nicht; Sackgasse mit Hinweis) und wirkt auf Dashboard, Widget und
Mock-API; ebenso der Zugang zu `Demo` (Kontext in `api/`; neues Modul `apps/web/src/demo/` mit
neuer Import-Richtung; Getter auf Modulebene, verletzt A6.3). Keine Abweichung von
`harness/architecture.md` oder `harness/testing.md`: Einstellungen im Query-Cache (A7.1, ADR
0006), der Kontext trägt nur das unveränderliche Objekt `Demo` und ist kein globaler Store; der
Komponententest ersetzt nur den Speicher des Browsers (`IDBFactory`), kein eigenes Modul (T1.4).
`Ersetzt Grundregeln: keine`. Bedingungen 1 bis 3 und 7 treffen nicht zu.

## Umsetzung

Entscheidungen:

- `Demo` erreicht das Widget über einen React-Kontext in `apps/web/src/api/demoContext.tsx` (`DemoProvider` in `main.tsx`, `useDemo()` im Widget); Einstellungen im Query-Cache `['network-settings']`, jede gespeicherte Änderung und das Zurücksetzen invalidieren alle Query-Schlüssel; kein globaler Store (ADR 0006, ADR 0012).
- Rückweg aus Offline (ADR 0012, Ausnahme zu den Folgen von ADR 0011): `DashboardScreen` behält das Raster bei einem gescheiterten erneuten Laden mit Cache und zeigt ohne Cache unter dem Fehlerzustand die Karte `NETWORK_SIMULATOR` aus der Registry, nach Typ.
- „Demo zurücksetzen“ mit Bestätigungsdialog, gesperrt während jeder Mutation (Offene Frage 1); feste Stufen statt freier Eingabe (Latenz 0/250/500/1000/2000/5000 ms, Fehlerquote 0/5/10/25/50/100 %).
- Muster für Widgets in `project-rules/`: Testid-Präfix `widget-<widget>-`, Namespace `widgets/<widget>`, End-to-End in `apps/web/e2e/widget-<widget>.spec.ts`; `@studio-cockpit/mock-api/node` exportiert `createNetworkSimulator` und `createDemo` für Tests.
- Keine neue Abhängigkeit, keine Änderung an `contracts/`, Schema und IndexedDB; Roadmap neu geplant (Welle 5 nur 0016).

Dateien:

- `packages/mock-api/src/node.ts`: ändern, Export `createNetworkSimulator` aus `src/platform/network-simulator.ts` und `createDemo` mit Typ `Demo` aus `src/seed/demo-state.ts`
- `apps/web/src/api/demoContext.tsx`: neu, `DemoProvider({ demo, children })`, `useDemo(): Demo` (wirft ohne Provider), Typ `Demo` aus `@studio-cockpit/mock-api/browser` (nur `import type`)
- `apps/web/src/api/demoContext.test.tsx`: neu
- `apps/web/src/main.tsx`: ändern, `<DemoProvider demo={demo}>` um `RouterProvider` im Zweig mit laufendem Worker
- `apps/web/src/features/dashboard/DashboardScreen.tsx`: ändern, Raster bei Fehler mit Daten im Cache; Ladezustand nur ohne Daten; `FallbackWidget` unter `dashboard-error`
- `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: ändern, Fälle zu A8
- `apps/web/src/features/dashboard/FallbackWidget.tsx`: neu, `FALLBACK_WIDGET_TYPE = 'NETWORK_SIMULATOR'`, Karte `dashboard-fallback` mit Titel aus `useWidgetTitle` und `WidgetContent`, Klassen aus `WidgetCard.module.css`; ohne Definition nichts
- `apps/web/src/features/dashboard/WidgetBoundary.tsx`: ändern, `WidgetContent({ title, children })` (Boundary mit `Suspense`) aus `WidgetCard.tsx` hierher, exportiert
- `apps/web/src/features/dashboard/WidgetCard.tsx`: ändern, nutzt `WidgetContent` aus `WidgetBoundary.tsx`
- `apps/web/src/features/widgets/network-simulator/widget.tsx`: neu, `widget = { type: 'NETWORK_SIMULATOR', component: lazy(() => import('./NetworkSimulatorWidget.tsx')) }`
- `apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.tsx`: neu, zwei Auswahlen, Schalter, `ResetDemoDialog`, Testids mit Präfix `widget-network-simulator-`
- `apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.module.css`: neu, Raster mit Abstandsvariablen, `@container` ab 24rem zweispaltig, Mindestgröße `var(--size-target)`
- `apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.test.tsx`: neu, echtes `Demo` aus `createDemo`, Speicherfehler über ein `IDBFactory`, dessen `open` scheitert
- `apps/web/src/features/widgets/network-simulator/ResetDemoDialog.tsx`: neu, `Dialog` aus `ui` mit „Zurücksetzen“ und „Abbrechen“, Mutation `demo.reset()`, `invalidateQueries()`, `showToast`
- `apps/web/src/features/widgets/network-simulator/useNetworkSettings.ts`: neu, Query `['network-settings']` mit `demo.readNetworkSettings()`, Mutation mit `scope: { id: 'network-settings' }`
- `apps/web/src/features/widgets/network-simulator/settingOptions.ts`: neu, `LATENCY_STEPS_MS`, `ERROR_RATE_STEPS_PERCENT`, `settingOptions(steps, current)`
- `apps/web/src/features/widgets/network-simulator/settingOptions.test.ts`: neu
- `apps/web/src/features/widgets/network-simulator/styles.test.ts`: neu, liest die CSS-Datei des Widgets mit `?raw`
- `apps/web/src/features/widgets/network-simulator/messages/de.json`: neu
- `apps/web/src/features/widgets/network-simulator/messages/en.json`: neu
- `apps/web/e2e/widget-network-simulator.spec.ts`: neu
- `apps/web/e2e/dashboard.spec.ts`: ändern, „shows the initial layout of the device class“ ohne Prüfung des Platzhalters, dafür kein bleibendes `dashboard-widget-loading` und `dashboard-widget-error`
- `project-rules/frontend.md`: ändern, Structure (`apps/web/src/api/` mit `demoContext.tsx`; Rückweg-Karte als zweite Stelle, die einen `WidgetType` nennt), State and data (`['network-settings']`, Invalidierung aller Schlüssel nach Änderung und Zurücksetzen), UI (Namespace `widgets/<widget>`, Testid-Präfix `widget-<widget>-`)
- `project-rules/testing.md`: ändern, Additions (End-to-End eines Widgets in `apps/web/e2e/widget-<widget>.spec.ts`; Komponententest gegen echtes `Demo` aus `createDemo`, Speicherfehler über ein scheiterndes `IDBFactory` als Double des Browsers), Tabelle Areas für `apps/web/src/features/widgets/<widget>/`
- `project-rules/backend.md`: ändern, Stack (`src/node.ts` exportiert `createNetworkSimulator` und `createDemo` für Tests)
- `docs/architecture/overview.md`: ändern, Modulgrenzen (`apps/web/src/api/` mit `demoContext.tsx`, Dashboard mit Rückweg-Karte), Satz zur Steuerung der Demo ohne `fetch`
- `docs/roadmap.md`: ändern, Wellen, Bereiche, Absatz zur Neuplanung (Schritt 9)
- `docs/adr/0012-demo-steuerung-und-rueckweg-aus-offline.md`: neu, Status `accepted` mit der Freigabe
- `docs/adr/README.md`: ändern, Zeile 0012
- `docs/specs/0016-netzwerk-simulator-widget.md`: neu

Testids: Widget (Präfix `widget-network-simulator-`): `widget-network-simulator-panel`,
`widget-network-simulator-latency`, `widget-network-simulator-error-rate`,
`widget-network-simulator-offline`, `widget-network-simulator-reset` (Auslöser des Dialogs über
`triggerTestId`), `widget-network-simulator-reset-confirm`,
`widget-network-simulator-reset-cancel`. Dashboard: `dashboard-fallback`. Die Karte selbst behält
`dashboard-widget-network-simulator`. Das Muster passt zu 0009 (`widget-upcoming-orders-`,
`widget-this-week-`) und 0010 (`widget-notes-`).

Schritte:

1. `node.ts`: zwei Exporte; `project-rules/backend.md`.
2. `demoContext.tsx` mit `createContext<Demo | undefined>(undefined)`, `DemoProvider` und
   `useDemo()`, der ohne Provider `Error('useDemo needs a DemoProvider.')` wirft; Test (A15).
   `main.tsx`: `DemoProvider` im Zweig `isMockApiRunning` innerhalb von `QueryClientProvider`.
3. Dashboard (A8, A9): `WidgetContent` nach `WidgetBoundary.tsx`; `FallbackWidget.tsx`;
   `DashboardScreen.tsx`: `hasLayout = query.data !== undefined`, Ladezustand
   `query.isPending || (query.isError && query.isFetching && !hasLayout)`, Fehlerzustand nur
   `query.isError && !hasLayout`, darunter `<FallbackWidget definitions={definitions} />`.
   Tests in `DashboardScreen.test.tsx` (Fehler über `server.use(...)` mit 503 erst beim zweiten
   Laden bzw. von Anfang an; Definitionen als Eigenschaft `definitions`). `dashboard.spec.ts`
   Zeile 148 wie unter Dateien.
4. `settingOptions.ts` mit Tabellen-Test (A2).
5. `useNetworkSettings.ts`: Query mit `demo.readNetworkSettings()`; `update(partial)` baut die
   vollständigen `NetworkSettings`, setzt sie optimistisch, ruft `demo.updateNetworkSettings`,
   bei Fehler Rückfall und `showToast({ title: t('saveFailed') })`, bei Erfolg
   `invalidateQueries()` ohne Filter.
6. `NetworkSimulatorWidget.tsx` und CSS: `<label htmlFor>` je Auswahl, Schalter als
   `<input type="checkbox" role="switch">` mit Label, Werte über `useFormat().formatNumber`,
   Änderung wirkt sofort (`onChange`). `ResetDemoDialog.tsx`: Knopf gesperrt bei
   `useIsMutating() > 0`; „Zurücksetzen“ ruft `demo.reset()`, bei Erfolg `invalidateQueries()`,
   Dialog zu, `showToast({ title: t('reset.done') })`; bei Fehler
   `showToast({ title: t('reset.failed') })`, Dialog bleibt offen. `widget.tsx`, `messages/`,
   `styles.test.ts` (A13), `NetworkSimulatorWidget.test.tsx` (A11).
7. `apps/web/e2e/widget-network-simulator.spec.ts` (A1 bis A7, A10, A12 bis A14): `test` und
   `expect` aus `fixtures.ts`, `network` per `test.use`; Wirkung über
   `page.evaluate(() => fetch(...))`; Tap mit `locator.tap()` in Projekten mit `hasTouch`, sonst
   `click()`; Sprache Englisch über `context.addInitScript` mit `localStorage`; der Fall A7
   wartet wegen der drei Wiederholungen des `QueryClient` mit einem Timeout von 15 s auf
   `dashboard-error` (wie `dashboard.spec.ts`).
8. `project-rules/frontend.md`, `project-rules/testing.md`, `docs/architecture/overview.md`,
   ADR 0012 und `docs/adr/README.md` (A16).
9. `docs/roadmap.md`: Welle 5 = 0016 (Hängt ab von 0005, 0008; Bereiche
   `apps/web/src/features/widgets/network-simulator/`, `apps/web/src/api/` (`demoContext.tsx`),
   `apps/web/src/features/dashboard/` (Rückweg-Karte), `apps/web/e2e/dashboard.spec.ts`,
   `project-rules/`); Welle 6 = 0009, 0010, 0011; Welle 7 = 0007, 0012, 0013; Welle 8 = 0014,
   0015. Bereiche von 0009: `apps/web/src/features/widgets/upcoming-orders/`,
   `apps/web/src/features/widgets/this-week/`. Satz „Nach Welle 6 ist die Demo vorzeigbar“ auf
   Welle 7 und „Feinschliff“ auf Welle 8 anpassen (0007 liegt jetzt in Welle 7). Absatz „Am
   2026-12-08 umgeplant: 0016 läuft allein in Welle 5, weil 0009, 0010 und 0016 alle die Prüfung
   des Platzhalters in `apps/web/e2e/dashboard.spec.ts` brechen würden und der Rückweg aus
   Offline eine Änderung in `apps/web/src/features/dashboard/` braucht; 0016 legt dafür die
   Muster für Widgets in `project-rules/` fest. 0009, 0010 und 0011 folgen in Welle 6, 0007 in
   Welle 7.“ Danach `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/e2e/widget-network-simulator.spec.ts`: shows the simulator card with the default settings (alle fünf Projekte) |
| A2 | `apps/web/e2e/widget-network-simulator.spec.ts`: shows settings from the start of the demo; `apps/web/src/features/widgets/network-simulator/settingOptions.test.ts`: lists the steps and the current value in order (Tabelle) |
| A3 | `apps/web/e2e/widget-network-simulator.spec.ts`: applies the error rate to the next request; applies the latency to the next request |
| A4 | `apps/web/e2e/widget-network-simulator.spec.ts`: switches offline on and off again with the pointer of the device; switches offline with the keyboard |
| A5 | `apps/web/e2e/widget-network-simulator.spec.ts`: keeps the settings after a change of view and after a reload |
| A6 | `apps/web/e2e/widget-network-simulator.spec.ts`: keeps the dashboard when offline after a change of view |
| A7 | `apps/web/e2e/widget-network-simulator.spec.ts`: switches offline off from the error state of the dashboard |
| A8 | `apps/web/src/features/dashboard/DashboardScreen.test.tsx`: keeps the grid when reading the layout again fails; shows the simulator below the error state; shows no fallback without a simulator widget; shows the initial layout with a placeholder in every card (bestehend); `widgetRegistry.test.ts`: names no widget directory in the dashboard sources (bestehend) |
| A9 | `apps/web/e2e/dashboard.spec.ts`: shows the initial layout of the device class (geändert); Aufruf `grep -n "dashboard-widget-placeholder" apps/web/e2e/dashboard.spec.ts` ohne Treffer |
| A10 | `apps/web/e2e/widget-network-simulator.spec.ts`: keeps everything when the reset is cancelled; resets the demo after the confirmation |
| A11 | `apps/web/src/features/widgets/network-simulator/NetworkSimulatorWidget.test.tsx`: restores the previous value when saving fails; keeps the dialog open when the reset fails; disables the reset while a mutation runs |
| A12 | `apps/web/e2e/widget-network-simulator.spec.ts`: reaches every control with the tab key; sizes the controls for the pointer of the device |
| A13 | `apps/web/e2e/widget-network-simulator.spec.ts`: fits the content into the card; `apps/web/src/features/widgets/network-simulator/styles.test.ts`: uses container queries and no media queries; `apps/web/src/features/dashboard/styles.test.ts` (bestehend) |
| A14 | `apps/web/e2e/widget-network-simulator.spec.ts`: shows english texts; Aufruf `make lint` |
| A15 | `apps/web/src/api/demoContext.test.tsx`: throws outside the provider; returns the demo inside the provider; Aufruf `grep -rn "demoContext" apps/web/src`; `apps/web/e2e/unsupported-browser.spec.ts` unverändert |
| A16 | Aufruf: `grep` nach `widget-<widget>-`, `widgets/<widget>`, `demoContext`, `network-settings`, `dashboard-fallback` in `project-rules/frontend.md`; nach `widget-<widget>.spec.ts` und `createDemo` in `project-rules/testing.md`; nach `createDemo` in `project-rules/backend.md`; nach `demoContext` in `docs/architecture/overview.md`; nach `0012` in `docs/adr/README.md`; nach `| 0016 |` mit Welle 5 in `docs/roadmap.md` |

Testdaten-Zustände: End-to-End: neuer Kontext je Test, ohne Option `example-data` über den
ersten Start (Anfangslayout, Standardwerte des Simulators); A2 mit `network: { latencyMs: 1500,
errorRatePercent: 30 }`; A7 mit `network: { offline: true }`. Zufall: A5 nutzt Fehlerquote 5 %;
beim Neuladen scheitert das Laden des Layouts trotz der drei Wiederholungen mit 0,05⁴ ≈ 6 · 10⁻⁶,
und seit A6 bleibt das Raster nach dem ersten Laden auch dann; A3 nutzt nur 0 % und 100 %.
Vitest: `fresh` (neue `IDBFactory` je Test); `Demo` aus `createNetworkSimulator({ random,
wait })` und `createDemo({ simulator, now })` mit festen Werten; der Speicherfehler in A11
über ein `IDBFactory`, dessen `open` mit einem Fehler endet (Double des Browsers, T1.4); der
Fehler in A8 über `server.use(...)` mit 503.

Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Bestätigung vor „Demo zurücksetzen“: Dialog, keine Bestätigung, oder Rückgängig wie in
  0010? Rückgängig geht nicht, weil `reset()` alle Stores leert. Empfehlung: Dialog mit
  „Zurücksetzen“ und „Abbrechen“ (so geplant); er ist die einzige nicht umkehrbare Aktion der
  Demo. → Dialog. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `widget-network-simulator.spec.ts` und die geänderte `dashboard.spec.ts`
  auf allen fünf Geräteprojekten, die übrigen Specs unverändert)
- betroffene Tests: `apps/web/src/api/demoContext.test.tsx`,
  `apps/web/src/features/widgets/network-simulator/*.test.ts*`,
  `apps/web/src/features/dashboard/DashboardScreen.test.tsx`,
  `apps/web/src/features/dashboard/widgetRegistry.test.ts`,
  `apps/web/src/features/dashboard/styles.test.ts`, `packages/mock-api/src/**/*.test.ts`
  (Exporte von `src/node.ts`)
- Browser: `/dashboard`, Karte „Netzwerk-Simulator“ in allen fünf Geräteprojekten (Einstellen,
  Offline an, Wechsel zu `/auftraege` und zurück, Offline aus, Start mit Offline und Rückweg-Karte,
  Neuladen, Zurücksetzen mit Dialog), Englisch

---
id: "0009"
title: Widgets „Nächste Aufträge“ und „Diese Woche“
status: approved
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Widgets „Nächste Aufträge“ und „Diese Woche“

## Ziel

Die Fotografin sieht im Dashboard ohne Wechsel in die Auftragsliste, welche Shootings als
Nächstes anstehen und was in der laufenden Woche ansteht, und öffnet von dort ein
Auftragsdetail. Diese Spec füllt die Karten `UPCOMING_ORDERS` und `THIS_WEEK` aus Spec 0008 mit
Inhalt; jedes Widget liegt in einem eigenen Verzeichnis unter `apps/web/src/features/widgets/`
und nutzt nur `GET /api/orders`. Gelöst ist es, wenn `/dashboard` auf allen fünf
Geräteprojekten in beiden Karten Aufträge statt des Platzhalters zeigt, ein Eintrag per Zeiger,
Touch und Tastatur das Auftragsdetail öffnet und Lade-, Leer- und Fehlerzustand in der Karte
erscheinen.

## Scope

Stand: `main` bei 57b69fd (nach Spec 0016). Das Muster für Widgets steht in
`project-rules/frontend.md` und `project-rules/testing.md` (Testid-Präfix `widget-<widget>-`,
Namespace `widgets/<widget>`, End-to-End in `apps/web/e2e/widget-<widget>.spec.ts`); die Bereiche
von 0009 in `docs/roadmap.md` sind schon die zwei Widget-Verzeichnisse.

### Enthalten

- Widget `UPCOMING_ORDERS` in `apps/web/src/features/widgets/upcoming-orders/`: die nächsten
  fünf anstehenden Aufträge (Status `REQUESTED` oder `CONFIRMED`, Shooting-Termin ab jetzt),
  aufsteigend nach Shooting-Termin; je Eintrag Datum und Uhrzeit, Titel, Kunde und Status; jeder
  Eintrag ist ein Link auf `/auftraege/<orderId>`; Link „Alle Aufträge“ auf
  `/auftraege?from=<heute>&sort=SHOOT_AT&direction=ASC`.
- Widget `THIS_WEEK` in `apps/web/src/features/widgets/this-week/`: die Aufträge der laufenden
  Woche (Montag bis Sonntag) ohne Status `CANCELLED`, nach Tagen gruppiert; alle sieben Tage
  erscheinen (Wochentag aus `messages/`, Datum mit `formatDate`), ein Tag ohne Auftrag mit
  „Keine Aufträge“; der heutige Tag mit `aria-current="date"`; je Eintrag Uhrzeit
  (`formatTime`) und Titel als Link auf `/auftraege/<orderId>`; Zeitraum der Woche als Text;
  Link „In der Liste öffnen“ auf `/auftraege?from=<Montag>&to=<Sonntag>&sort=SHOOT_AT&direction=ASC`.
- Neue Format-Funktion `formatTime(value, language)` in `apps/web/src/i18n/format.ts`
  (`Intl.DateTimeFormat` mit `timeStyle: 'short'`, also „10:00“ bzw. „10:00 AM“) und in
  `Format`/`useFormat()`. 0009 ist die einzige Spec der Welle, die `apps/web/src/i18n/` ändert.
- Abfragen nur über die vorhandene API `GET /api/orders` mit `shootFrom`, `shootTo`, `status`,
  `sort=SHOOT_AT`, `direction=ASC`, `pageSize`; was die Abfrage nicht ausdrückt, erledigt das
  Widget im Browser (Zusammenführen zweier Status, Ausschluss von `CANCELLED`, Gruppieren nach
  Tag).
- Woche und Kalendertag in der Zeitzone des Browsers; Wochenbeginn Montag 00:00:00,000,
  Wochenende Sonntag 23:59:59,999 (Ortszeit, auch in Wochen mit Zeitumstellung).
- „Jetzt“ über eine Eigenschaft `now: () => Date` der Widget-Komponente (Standard
  `() => new Date()`), einmal beim Mounten gelesen und auf die volle Minute abgerundet; in
  Vitest ein fester Wert, in Playwright `page.clock.setFixedTime`.
- Lade-, Leer- und Fehlerzustand in der Karte (`Skeleton`, `EmptyState`, `ErrorState` mit
  „Erneut versuchen“ aus `apps/web/src/ui/`). Wie das Dashboard nach ADR 0012: Der Fehlerzustand
  erscheint nur ohne Daten im Cache; scheitert ein erneutes Laden mit Daten im Cache, bleibt die
  Liste. Nach einer Änderung im Netzwerk-Simulator (0016 invalidiert alle Query-Schlüssel) laden
  die Widgets ohne „Erneut versuchen“ neu.
- Container Queries: schmale Karte (unter 30rem) mit gestapelten Einträgen bzw. Tagen
  untereinander, breite Karte (ab 30rem) mit Spalten je Eintrag bzw. sieben Tagesspalten; keine
  `@media`-Regel in den Widget-Verzeichnissen.
- Touch-Ziele: jeder Link mindestens `var(--size-target)` hoch (44 px bei `pointer: coarse`,
  sonst 24 px); Bedienung per Tastatur (Tab-Reihenfolge = Lesereihenfolge, Enter öffnet).
- Texte Deutsch und Englisch in `messages/` je Widget (Namespaces `widgets/upcoming-orders` und
  `widgets/this-week`), Testids mit Präfix `widget-upcoming-orders-` bzw. `widget-this-week-`.

### Nicht enthalten

- Änderungen an `apps/web/src/features/dashboard/` (Titel der Widgets stehen dort schon, ADR
  0011), `apps/web/src/features/orders/`, `apps/web/src/api/`, `apps/web/src/main.tsx`,
  `packages/`, `contracts/`, `project-rules/`, `docs/roadmap.md`,
  `docs/architecture/overview.md`, `apps/web/e2e/dashboard.spec.ts` (seit 0016 unabhängig von
  registrierten Widgets), `apps/web/e2e/fixtures.ts`, `package.json`, `pnpm-lock.yaml`.
- Dateien der parallelen Specs 0010 (`packages/mock-api/src/notes/`,
  `apps/web/src/features/widgets/notes/`, `apps/web/src/api/id.ts`,
  `apps/web/src/features/dashboard/`, `project-rules/frontend.md`,
  `docs/architecture/overview.md`) und 0011 (`packages/mock-api/src/uploads/`,
  `apps/web/src/features/uploads/`, `apps/web/src/features/orders/`).
- Neue Filter in `OrderListQuery` (mehrere Status, Ausschluss eines Status): keine Änderung an
  Schema und Vertrag.
- Aktualisierung von „jetzt“, während die Karte offen bleibt (Mitternacht, Wochenwechsel): „jetzt“
  gilt ab dem Mounten; Neuladen oder erneutes Öffnen des Dashboards liest es neu.
- Einstellungen je Widget (Anzahl, Status-Auswahl), Kalenderwoche als Nummer, Wochenbeginn aus
  der Sprache, weitere Format-Funktionen (Wochentag kommt aus `messages/`).
- axe-Prüfung (0014), Tastenkürzel (0012).

## Begriffe

Das Glossar ist noch leer. Auftrag, Auftragsstatus, Kunde wie in Spec 0002; Auftragsliste,
Auftragsdetail und Shooting-Termin wie in Spec 0006; Widget, Dashboard-Layout und Geräteklasse
wie in Spec 0008; Netzwerk-Simulator wie in Spec 0005 und 0016. Neu, mit /domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Anstehender Auftrag | Auftrag mit Status `REQUESTED` oder `CONFIRMED` und Shooting-Termin ab jetzt. Neu, mit /domain ins Glossar |
| Woche | Montag 00:00:00,000 bis Sonntag 23:59:59,999 in der Zeitzone des Browsers, die „jetzt“ enthält (`weekOf(now)`). Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Uhr des Widgets | Eigenschaft `now: () => Date` der Widget-Komponente; die Registry rendert ohne Eigenschaft, also gilt `new Date()` |
| Schmale / breite Karte | Inhaltsbreite der Widget-Karte unter bzw. ab 30rem (Container Query) |

## Akzeptanzkriterien

Zeitpunkt der End-to-End-Fälle (außer A12): `page.clock.setFixedTime` auf Mittwoch,
2026-06-17T10:00:00+02:00 vor `page.goto`; Browser-Zeitzone `Europe/Berlin`
(Playwright-Konfiguration), also Woche 2026-06-15 bis 2026-06-21. Neuer Kontext, Beispieldaten
(`example-data`), erzeugt zum festen Zeitpunkt.

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `apps/web/src/features/widgets/upcoming-orders/widget.tsx` und `.../this-week/widget.tsx` exportieren `widget` mit `type` `UPCOMING_ORDERS` bzw. `THIS_WEEK` und `component` aus `React.lazy`; die Registry des Dashboards nimmt beide an, und kein Widget importiert aus `features/dashboard/` oder `features/orders/`. | Test (vorhandener `widgetRegistry.test.ts`), Aufruf (`grep`) |
| A2 | `selectUpcomingOrders(pages, limit)` führt die Seiten der Abfragen `status=CONFIRMED` und `status=REQUESTED` (je `shootFrom=<jetzt>`, `sort=SHOOT_AT`, `direction=ASC`, `pageSize=5`) zusammen und liefert höchstens `limit` Einträge aufsteigend nach Shooting-Termin, bei gleichem Termin nach Id. Tabelle: beide leer, nur ein Status, gleiche Termine, mehr als fünf je Status. | Test |
| A3 | `weekOf(now)` liefert Montag 00:00:00,000 und Sonntag 23:59:59,999 Ortszeit als Zeitpunkte mit Offset; `dayKey(timestamp)` liefert den Kalendertag `YYYY-MM-DD` in Ortszeit; `groupByDay(items, week)` liefert sieben Tage ab Montag, Einträge je Tag aufsteigend, ohne `CANCELLED`. Tabelle in `Europe/Berlin`: Mittwoch, Montag 00:00, Sonntag 23:59:59,999, Woche mit Beginn der Sommerzeit (2026-03-29), Woche mit Ende der Sommerzeit (2026-10-25), Termin 23:30 Ortszeit (UTC am Folgetag). | Test |
| A4 | Bildschirm `/dashboard`, Karte „Nächste Aufträge“, alle fünf Geräteprojekte: `widget-upcoming-orders-list` mit genau den Einträgen, die dieselbe Abfrage im Browser (`fetch` auf `/api/orders` je Status, zusammengeführt) liefert, höchstens fünf; jeder Eintrag `widget-upcoming-orders-item` hat `data-shoot-at` nicht vor dem festen Zeitpunkt, `data-status` `REQUESTED` oder `CONFIRMED`, aufsteigende Termine, und zeigt Titel, Kunde, Status („Angefragt“, „Bestätigt“), Datum und Uhrzeit ohne Sekunden. Kein `dashboard-widget-placeholder` in dieser Karte. | Browser (End-to-End, `/verify`) |
| A5 | Bildschirm `/dashboard`, Karte „Diese Woche“, alle fünf Geräteprojekte: `widget-this-week-range` zeigt „15.06.2026 – 21.06.2026“; sieben `widget-this-week-day` mit `data-day` 2026-06-15 bis 2026-06-21 in dieser Reihenfolge und den Wochentagen „Mo“ bis „So“, der Tag 2026-06-17 mit `aria-current="date"`; die Summe der `widget-this-week-item` gleich der Zahl der Aufträge ohne `CANCELLED`, die `fetch` auf `/api/orders?shootFrom=…&shootTo=…&pageSize=100` liefert; jeder Eintrag liegt mit `data-shoot-at` im Tag seines `data-day` und zeigt die Uhrzeit im Format „HH:MM“; ein Tag ohne Eintrag zeigt `widget-this-week-day-empty`. Kein `dashboard-widget-placeholder` in dieser Karte. | Browser (End-to-End, `/verify`) |
| A6 | Auftragsdetail aus beiden Widgets, alle fünf Geräteprojekte: Klick (Maus in `desktop`, `wide`) bzw. Tap (`phone`, `tablet-portrait`, `tablet-landscape`) auf den ersten Eintrag öffnet `/auftraege/<data-order-id>` und zeigt `orders-detail`; per Tastatur erreicht Tab den ersten Eintrag nach den Bedienelementen der Kopfzeile, Enter öffnet dasselbe Detail. „Zurück“ des Browsers führt auf `/dashboard`. | Browser (End-to-End, `/verify`) |
| A7 | Ladezustand, alle fünf Geräteprojekte: mit `network: { latencyMs: 1500 }` zeigt jede der beiden Karten nach `dashboard-grid` zuerst `widget-upcoming-orders-loading` bzw. `widget-this-week-loading` und danach die Liste. Leerzustand mit `demoState: 'empty'`: `widget-upcoming-orders-empty` mit Link `widget-upcoming-orders-all`; „Diese Woche“ zeigt sieben Tage mit `widget-this-week-day-empty` und `widget-this-week-empty`. | Browser (End-to-End, `/verify`) |
| A8 | Fehlerzustand im Browser, alle fünf Geräteprojekte: Nach dem ersten Laden der Widgets wählt der Test in `widget-network-simulator-error-rate` 100 %, stellt die Uhr mit `page.clock.setFixedTime` eine Woche weiter (2026-06-24T10:00:00+02:00, neue Query-Schlüssel beider Widgets), wechselt über die Navigation zu „Aufträge“ und zurück zu „Dashboard“: `dashboard-grid` bleibt (ADR 0012), beide Karten zeigen `widget-upcoming-orders-error` bzw. `widget-this-week-error` mit `…-retry` (Timeout 20 s wegen der Wiederholungen des `QueryClient`), keine Liste. Danach 0 % in derselben Auswahl: ohne „Erneut versuchen“ und ohne Neuladen verschwinden beide Fehlerzustände und die Listen der Woche 2026-06-22 bis 2026-06-28 erscheinen. | Browser (End-to-End, `/verify`) |
| A9 | Fehlerzustand im Komponententest: Antwortet `GET /api/orders` mit 503 (`server.use`), zeigt das Widget den Fehlerzustand; „Erneut versuchen“ lädt neu und zeigt nach einer erfolgreichen Antwort die Liste. Scheitert nur eine der beiden Status-Abfragen von „Nächste Aufträge“, zeigt das Widget den Fehlerzustand, keine halbe Liste. Scheitert ein erneutes Laden mit Daten im Cache, bleibt die Liste ohne Fehlerzustand. | Test |
| A10 | Container Queries und Touch-Ziele, alle fünf Geräteprojekte: Die End-to-End-Spec misst die Inhaltsbreite der Karte; unter 30rem stehen die Tage von „Diese Woche“ untereinander und Termin, Titel und Status eines Eintrags von „Nächste Aufträge“ untereinander, ab 30rem stehen die sieben Tage nebeneinander (gleiche `top`) und Termin, Titel, Status in einer Zeile. Jeder Eintrag-Link sowie „Alle Aufträge“ und „In der Liste öffnen“ sind in `phone`, `tablet-portrait`, `tablet-landscape` mindestens 44 px hoch und in `desktop`, `wide` mindestens 24 px; „In der Liste öffnen“ führt auf `/auftraege` mit `from=2026-06-15` und `to=2026-06-21`. Die CSS-Dateien der beiden Widget-Verzeichnisse enthalten `@container`, keine `@media`-Regel und keinen Farbwert. | Browser (End-to-End, `/verify`), Test |
| A11 | Texte: Mit Sprache Englisch (`createI18n('en')`) zeigen die Widgets „Requested“, „Confirmed“, „No upcoming orders“ bzw. „No orders“, englische Wochentage und Uhrzeiten wie „10:00 AM“; jede Liste hat einen zugänglichen Namen. `make lint` (`scripts/check-messages.ts`) meldet keinen fehlenden und keinen unbenutzten Schlüssel; jedes `data-testid` beginnt mit `widget-upcoming-orders-` bzw. `widget-this-week-`; jeder Query-Schlüssel beginnt mit `orders`. | Test, Aufruf (`make lint`, `grep`) |
| A12 | Wochengrenze im Browser, alle fünf Geräteprojekte: mit festem Zeitpunkt Sonntag 2026-06-21T23:30:00+02:00 zeigt „Diese Woche“ 15.06. bis 21.06. mit `aria-current` am 2026-06-21; mit Montag 2026-06-22T00:30:00+02:00 zeigt sie 22.06. bis 28.06. | Browser (End-to-End, `/verify`) |
| A13 | `formatTime(value, language)` liefert Stunde und Minute ohne Sekunden: `'2026-06-17T08:05:00Z'` in `Europe/Berlin` ergibt „10:05“ für `de` und „10:05 AM“ für `en`; `useFormat()` bietet `formatTime`; der vorhandene Fall „keeps Intl out of the features“ bleibt grün. | Test |

## Contracts

Keine. `GET /api/orders` mit `status`, `shootFrom`, `shootTo` (beide eingeschlossen), `sort`,
`direction`, `pageSize` (höchstens 100) steht im Katalog aus Spec 0002 und ist mit Spec 0006
umgesetzt. Mehrere Status und der Ausschluss von `CANCELLED` laufen im Browser. Konsument:
`apps/web`.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 23, changed lines: 0
  medium  apps/web/e2e/widget-this-week.spec.ts  (apps/**)
  medium  apps/web/e2e/widget-upcoming-orders.spec.ts  (apps/**)
  medium  apps/web/src/features/widgets/this-week/messages/de.json  (apps/**)
  medium  apps/web/src/features/widgets/this-week/messages/en.json  (apps/**)
  medium  apps/web/src/features/widgets/this-week/styles.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/this-week/ThisWeekWidget.module.css  (apps/**)
  medium  apps/web/src/features/widgets/this-week/ThisWeekWidget.test.tsx  (apps/**)
  medium  apps/web/src/features/widgets/this-week/ThisWeekWidget.tsx  (apps/**)
  medium  apps/web/src/features/widgets/this-week/week.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/this-week/week.ts  (apps/**)
  medium  apps/web/src/features/widgets/this-week/widget.tsx  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/messages/de.json  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/messages/en.json  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/styles.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/upcomingOrders.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/upcomingOrders.ts  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.module.css  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.test.tsx  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.tsx  (apps/**)
  medium  apps/web/src/features/widgets/upcoming-orders/widget.tsx  (apps/**)
  medium  apps/web/src/i18n/format.test.ts  (apps/**)
  medium  apps/web/src/i18n/format.ts  (apps/**)
  low     docs/specs/0009-auftrags-widgets.md  (docs/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `packages/`, `project-rules/` oder `harness/`, kein
Schreibzugriff (die Widgets lesen nur). Die Einstufung mit `--files-from` prüft keine
Schlüsselwörter; die geplanten Zeilen brauchen keines aus `keywords` in
`harness/risk-matrix.yml`. Achtung beim Bau: Zeilen nennen die Datei der Design-Variablen nicht
mit Namen, CSS-Klassen heißen nicht `truncate` (Kürzen von Titeln mit `ellipsis` unter anderem
Klassennamen), Playwright nutzt `locator.evaluate` statt `$eval(`. Taucht doch ein Schlüsselwort
auf, steigt die Stufe auf high; `/implement` hält dann an.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil keine Bedingung aus `harness/policies/adr.md` zutrifft: Risiko medium
(1); keine neue Abhängigkeit (2); kein Vertrag geändert (3); die Entscheidungen (Woche ab Montag
in Browser-Zeitzone, Filtern im Browser) gelten nur in den beiden Widget-Verzeichnissen, und
`formatTime` folgt dem vorhandenen Muster von `format.ts` (4); keine Abweichung von
`harness/architecture.md`, `harness/testing.md`, `project-rules/` oder einer ADR (5): die
Widgets folgen ADR 0011 (eigenes Verzeichnis, `widget.tsx`, kein Import aus `dashboard`) und
dem Rückweg aus ADR 0012 (Daten im Cache bleiben bei einem Fehler), A1.3 (zwei kleine Abfragen
bleiben je Widget lokal), A1.6 (kein Import aus `features/orders/`), A7.1 (Daten im
Query-Cache), T4.1 (Uhr und Zeitzone in der Hand des Tests).

## Umsetzung

Entscheidungen:

- Keine Änderung an Schema, Vertrag, Mock-API, Dashboard, Auftragsliste oder `project-rules/`: „Nächste Aufträge“ = zwei Abfragen (`CONFIRMED`, `REQUESTED`, je `pageSize=5`) im Browser zusammengeführt, „Diese Woche“ = eine Abfrage (`pageSize=100`), `CANCELLED` im Browser entfernt; Query-Schlüssel `['orders', 'list', query]` wie in der Auftragsliste (A7.2).
- Woche Montag 00:00 bis Sonntag 23:59:59,999 in der Zeitzone des Browsers (wie `toOrderListQuery` aus 0006 A15; der Widerspruch zu „Europe/Berlin“ in 0006 A12 bleibt dort, in End-to-End gilt `Europe/Berlin` für beide); „jetzt“ über `now: () => Date` der Komponente, beim Mounten gelesen, auf die Minute abgerundet.
- Neue Format-Funktion `formatTime` (`timeStyle: 'short'`) in `apps/web/src/i18n/format.ts` und `useFormat()`; Wochentage aus `messages/` (Reihenfolge Montag bis Sonntag fest).
- Je Widget eigene Abfragen und Texte (Statusbezeichnungen doppelt zu `orders`, weil kein Feature ein anderes importiert); Muster aus `project-rules/` (Testid `widget-<widget>-`, Namespace `widgets/<widget>`, End-to-End `apps/web/e2e/widget-<widget>.spec.ts`).
- Fehlerzustand nur ohne Daten im Cache (wie Dashboard, ADR 0012); End-to-End über die Karte „Netzwerk-Simulator“ (Fehlerquote 100 %) und eine weitergestellte Uhr für neue Query-Schlüssel.

Dateien:

- `apps/web/src/features/widgets/upcoming-orders/widget.tsx`: neu, `widget = { type: 'UPCOMING_ORDERS', component: lazy(() => import('./UpcomingOrdersWidget.tsx')) }`
- `apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.tsx`: neu, Standard-Export, Eigenschaft `now`, `useQueries` für zwei Status, Liste mit `Link`, „Alle Aufträge“, Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.module.css`: neu, Einträge gestapelt, ab `@container (width >= 30rem)` in einer Zeile, Mindesthöhe `var(--size-target)`
- `apps/web/src/features/widgets/upcoming-orders/UpcomingOrdersWidget.test.tsx`: neu
- `apps/web/src/features/widgets/upcoming-orders/upcomingOrders.ts`: neu, `UPCOMING_LIMIT = 5`, `UPCOMING_STATUSES`, `upcomingOrdersQuery(status, shootFrom)` über `getJson` und `Page(OrderListItem)`, `selectUpcomingOrders(pages, limit)`, `startOfMinute(date)`
- `apps/web/src/features/widgets/upcoming-orders/upcomingOrders.test.ts`: neu
- `apps/web/src/features/widgets/upcoming-orders/styles.test.ts`: neu, liest die CSS-Dateien des Verzeichnisses mit `readFileSync`
- `apps/web/src/features/widgets/upcoming-orders/messages/de.json`: neu
- `apps/web/src/features/widgets/upcoming-orders/messages/en.json`: neu
- `apps/web/src/features/widgets/this-week/widget.tsx`: neu, `widget = { type: 'THIS_WEEK', component: lazy(() => import('./ThisWeekWidget.tsx')) }`
- `apps/web/src/features/widgets/this-week/ThisWeekWidget.tsx`: neu, Standard-Export, Eigenschaft `now`, Abfrage der Woche, sieben Tage, Links, „In der Liste öffnen“, Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/widgets/this-week/ThisWeekWidget.module.css`: neu, Tage untereinander, ab `@container (width >= 30rem)` sieben Spalten, Mindesthöhe `var(--size-target)`
- `apps/web/src/features/widgets/this-week/ThisWeekWidget.test.tsx`: neu
- `apps/web/src/features/widgets/this-week/week.ts`: neu, `weekOf(now)`, `dayKey(timestamp)`, `groupByDay(items, week)`, `WEEKDAY_KEYS`, `weekOrdersQuery(week)` über `getJson`, Zeitpunkte mit Offset der Ortszeit
- `apps/web/src/features/widgets/this-week/week.test.ts`: neu, setzt `process.env.TZ = 'Europe/Berlin'` in `beforeAll` und stellt den alten Wert in `afterAll` wieder her (T3.3)
- `apps/web/src/features/widgets/this-week/styles.test.ts`: neu
- `apps/web/src/features/widgets/this-week/messages/de.json`: neu
- `apps/web/src/features/widgets/this-week/messages/en.json`: neu
- `apps/web/src/i18n/format.ts`: ändern, `formatTime(value, language)` und `formatTime` in `Format` und `useFormat()`
- `apps/web/src/i18n/format.test.ts`: ändern, Fälle für `formatTime` in `de` und `en`
- `apps/web/e2e/widget-upcoming-orders.spec.ts`: neu
- `apps/web/e2e/widget-this-week.spec.ts`: neu
- `docs/specs/0009-auftrags-widgets.md`: neu
- `docs/roadmap.md`: ändern, Bereiche von 0011 auf `apps/web/src/features/orders/photos/` und `apps/web/src/api/http.ts` (Freigabe der Welle 6)

Testids: `widget-upcoming-orders-` + `list`, `item`, `loading`, `empty`, `error`, `retry`,
`all`; `widget-this-week-` + `range`, `days`, `day`, `day-empty`, `item`, `loading`, `empty`,
`error`, `retry`, `all`. Einträge tragen `data-order-id`, `data-shoot-at`, `data-status`; Tage
`data-day` (`YYYY-MM-DD`).

Schritte:

1. `format.ts`: `formatTime` mit `timeStyle: 'short'`, Test mit `timeZone` aus dem Wert (A13).
2. `week.ts` mit `weekOf`, `dayKey`, `groupByDay` und Tabellen-Test in `Europe/Berlin` (A3).
   Montag aus `getDay()` und `setDate`/`setHours` der Ortszeit, nicht aus `+ 7 * 24 h`;
   Zeitpunkte mit Offset wie `toLocalTimestamp` in 0006 (eigene Kopie, kein Import aus `orders`).
3. `upcomingOrders.ts` mit `selectUpcomingOrders` und Tabellen-Test (A2).
4. `UpcomingOrdersWidget.tsx` und `ThisWeekWidget.tsx` mit CSS und `messages/`; Datum mit
   `formatDate`, Uhrzeit mit `formatTime` aus `useFormat()`, Wochentag aus `messages/` über
   `WEEKDAY_KEYS`; Links mit `Link` aus `react-router`; Liste mit `aria-label` aus `messages/`.
   Zustände wie `DashboardScreen`: Laden bei `isPending`, Fehler nur bei `isError` ohne Daten;
   „Erneut versuchen“ ruft `refetch` aller Abfragen des Widgets.
5. `widget.tsx` je Verzeichnis; `widgetRegistry.test.ts` des Dashboards läuft unverändert (A1).
6. Komponenten-Tests mit eigenem `QueryClient` (`retry: false`), `createI18n('de'|'en')`,
   `MemoryRouter`, Daten über `applyTestState('example-data', { now })` bzw. `buildOrder` über
   die Mock-API, festem `now` als Eigenschaft; Fehler über `server.use(...)` mit 503 (A9, A11);
   `styles.test.ts` je Verzeichnis (A10).
7. End-to-End-Specs (A4 bis A8, A10, A12): `page.clock.setFixedTime` vor `page.goto`; erwartete
   Einträge über `page.evaluate` mit `fetch` auf `/api/orders` (läuft durch MSW); Tap über
   `locator.tap()` in den Touch-Projekten; Tastatur über `page.keyboard.press('Tab')` bis der
   erste Eintrag den Fokus hat. A8: `widget-network-simulator-error-rate` mit `selectOption`
   wie in `widget-network-simulator.spec.ts`, dann `page.clock.setFixedTime` eine Woche weiter,
   Navigation über `shell-nav-link`, Fehlerzustand mit Timeout 20 s; danach `selectOption('0')`.
8. `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/src/features/dashboard/widgetRegistry.test.ts`: collects the widget of every widget directory (unverändert); Aufruf: `grep -rE "from '(\.\./)+(dashboard|orders)/" apps/web/src/features/widgets/upcoming-orders apps/web/src/features/widgets/this-week` ohne Treffer |
| A2 | `apps/web/src/features/widgets/upcoming-orders/upcomingOrders.test.ts`: merges both statuses in the order of the shoot time (Tabelle); limits the result to five orders |
| A3 | `apps/web/src/features/widgets/this-week/week.test.ts`: starts the week on monday in the local time zone (Tabelle mit Zeitumstellung); assigns an order to the local calendar day; groups the orders of the week into seven days without cancelled orders |
| A4 | `apps/web/e2e/widget-upcoming-orders.spec.ts`: shows the next upcoming orders from now; `UpcomingOrdersWidget.test.tsx`: shows the next five upcoming orders with title, customer and status |
| A5 | `apps/web/e2e/widget-this-week.spec.ts`: shows the orders of the current week per day; `ThisWeekWidget.test.tsx`: shows seven days and marks today |
| A6 | `apps/web/e2e/widget-upcoming-orders.spec.ts` und `apps/web/e2e/widget-this-week.spec.ts`: opens the order detail with the pointer of the device; opens the order detail with the keyboard |
| A7 | beide End-to-End-Specs: shows the loading state during the latency; shows the empty state without orders; `UpcomingOrdersWidget.test.tsx`, `ThisWeekWidget.test.tsx`: shows the empty state without orders |
| A8 | beide End-to-End-Specs: shows the error state when every request fails and recovers when the error rate is zero |
| A9 | `UpcomingOrdersWidget.test.tsx`: shows the error state and retries; shows the error state when one status query fails; keeps the list when a later read fails; `ThisWeekWidget.test.tsx`: shows the error state and retries; keeps the list when a later read fails |
| A10 | beide End-to-End-Specs: arranges the content for the width of the card; sizes the links for the pointer of the device; `widget-this-week.spec.ts`: opens the orders list filtered to the week; `styles.test.ts` je Verzeichnis: uses container queries and no media queries |
| A11 | `UpcomingOrdersWidget.test.tsx`, `ThisWeekWidget.test.tsx`: shows english texts; Aufruf: `make lint`, `grep -rhoE 'data-testid="[^"]+"' …` je Verzeichnis mit dem Präfix, `grep "queryKey"` |
| A12 | `apps/web/e2e/widget-this-week.spec.ts`: keeps sunday evening in the current week; starts a new week on monday morning |
| A13 | `apps/web/src/i18n/format.test.ts`: formats a time without seconds (Tabelle `de`, `en`); keeps Intl out of the features (unverändert) |

Testdaten-Zustände: End-to-End: `example-data` (Standard eines neuen Kontexts, erzeugt mit dem
festen Zeitpunkt aus `page.clock.setFixedTime`, also deterministisch), `empty` über
`test.use({ demoState: 'empty' })`, `network: { latencyMs: 1500 }`; alles über
`apps/web/e2e/fixtures.ts` (unverändert); Fehlerquote zur Laufzeit über die Karte
„Netzwerk-Simulator“ (0016). Vitest: `fresh` je Test, `applyTestState` bzw. `buildOrder` mit
festem `now`, 503 über `server.use(...)`. Kein neuer Testdaten-Zustand.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Statusauswahl: „Nächste Aufträge“ mit `REQUESTED` und `CONFIRMED`, „Diese Woche“ mit allen
  Status außer `CANCELLED` (auch vergangene Aufträge der Woche, `IN_PROGRESS`, `DELIVERED`).
  Empfehlung: so lassen. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Platz in der Karte: Anfangslayout aus 0008 hat Höhe 3 (3 × 3rem plus Abstände, etwa
  176 px); nach der Kopfzeile bleibt wenig Raum, der Inhalt scrollt in der Karte (`overflow:
  auto` aus `WidgetCard.module.css`). Empfehlung: so lassen; Größe ändern ist nach ADR 0008 eine
  eigene Entscheidung. → Wie empfohlen. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Specs `widget-upcoming-orders.spec.ts`, `widget-this-week.spec.ts` und die
  vorhandenen Specs, insbesondere `dashboard.spec.ts` und `widget-network-simulator.spec.ts`, auf
  allen fünf Geräteprojekten)
- betroffene Tests: `apps/web/src/features/widgets/upcoming-orders/*.test.ts(x)`,
  `apps/web/src/features/widgets/this-week/*.test.ts(x)`, `apps/web/src/i18n/format.test.ts`,
  `apps/web/src/features/dashboard/widgetRegistry.test.ts`,
  `apps/web/src/features/dashboard/DashboardScreen.test.tsx`
- Aufrufe: `make lint`, `grep` zu A1, A11
- Browser: Dashboard (`/dashboard`) zu A4 bis A8, A10, A12 über `make e2e`; im Vorschau-Deploy
  auf Phone und Desktop je einen Eintrag beider Widgets öffnen, auf Englisch umschalten,
  „In der Liste öffnen“ prüfen, Fehlerquote 100 % und zurück auf 0 % in der Simulator-Karte

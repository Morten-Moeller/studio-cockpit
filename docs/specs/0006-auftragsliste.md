---
id: "0006"
title: Auftragsliste
status: Review
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Auftragsliste

## Ziel

Die Fotografin braucht einen Überblick über ihre Aufträge: suchen, filtern, sortieren und
blättern, ohne dass eine Ansicht beim Neuladen oder beim Teilen eines Links verloren geht. Diese
Spec legt die Handler für Aufträge und Kunden in der Mock-API an und baut den Bildschirm
„Aufträge“ mit Tabelle ab Tablet, Karten auf dem Phone, eigener Detailansicht und Master-Detail
auf Wide. Gelöst ist es, wenn die 500 Aufträge der Beispieldaten über die API seitenweise,
sortiert und gefiltert ankommen, jeder Zustand der Liste in der URL steht und der Bildschirm auf
allen fünf Geräteprojekten mit Maus, Finger und Tastatur bedienbar ist.

## Scope

### Enthalten

- Mock-API `packages/mock-api/src/orders/`: `GET /api/orders` (`listOrders` mit `OrderListQuery`,
  alle sechs Sortierschlüssel, `q`, `status`, `customerId`, `shootFrom`, `shootTo`, Antwort
  `Page<OrderListItem>`), `GET /api/orders/{orderId}` (`Order`), `PATCH /api/orders/{orderId}`
  (`OrderPatch`, nur Handler, keine Oberfläche).
- Mock-API `packages/mock-api/src/customers/`: `GET /api/customers` (`CustomerListQuery`,
  `Page<Customer>`) und `GET /api/customers/{customerId}` (`Customer`) für den Kundenfilter und
  die Detailansicht.
- Bildschirm „Aufträge“ unter `/auftraege` mit Navigationseintrag und Icon: Suche mit Debounce,
  Filter (Auftragsstatus, Kunde, Zeitraum des Shootings) in einem Drawer, Sortierung,
  Paginierung über die API, Virtualisierung der Zeilen einer Seite mit `@tanstack/react-virtual`.
- Form nach Breite: Karten unter 600 px, Tabelle ab 600 px (ab 1280 px mit den Spalten
  Shooting-Art und Ort), Master-Detail ab 1920 px.
- Detailansicht unter `/auftraege/:orderId`: unter 1920 px als eigene Ansicht mit „Zurück“, ab
  1920 px rechts neben der Liste.
- Lade-, Leer- und Fehlerzustand mit `Skeleton`, `EmptyState`, `ErrorState` aus
  `apps/web/src/ui/`.
- Texte in `apps/web/src/features/orders/messages/de.json` und `en.json`, Formate über
  `useFormat`.

### Nicht enthalten

- Oberfläche für Statuswechsel und andere Änderungen am Auftrag (0012, Wisch-Aktionen und
  Menüs); `PATCH` hat in dieser Spec nur den Handler und seine Tests.
- `POST /api/customers` (0007 ergänzt ihn in `packages/mock-api/src/customers/handlers.ts`).
- Fotos in der Detailansicht (0011), Widgets „Nächste Aufträge“ und „Diese Woche“ (0009).
- Filter nach Shooting-Art und nach mehreren Auftragsstatus zugleich: `OrderListQuery` hat dafür
  kein Feld (siehe `Offene Fragen`).
- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Version bleibt 2), an
  `package.json` und Lockfile, an `apps/web/src/api/http.ts` (Spec 0008 derselben Welle),
  `apps/web/src/app/`, `apps/web/src/shell/`, `apps/web/src/ui/`, `apps/web/src/styles/`,
  `apps/web/e2e/fixtures.ts`, `project-rules/`, `docs/architecture/overview.md`.
- Markierung des Navigationseintrags auf `/auftraege/<id>`: `NavLink` der Shell hat `end`, der
  Eintrag trägt `aria-current` nur auf `/auftraege`.

## Begriffe

Das Glossar ist noch leer. Kunde, Auftrag, Auftragsstatus, Shooting-Art und Honorar wie in Spec
0002, Beispieldaten wie in Spec 0005. Neu, mit /domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Auftragsliste | Der Bildschirm „Aufträge“ mit Suche, Filtern, Sortierung und Seiten (`OrdersScreen`). Neu, mit /domain ins Glossar |
| Auftragsdetail | Die Ansicht eines Auftrags mit allen Feldern und dem Kunden (`OrderDetail`). Neu, mit /domain ins Glossar |
| Shooting-Termin | Beginn des Shootings (`shootAt`); der Zeitraumfilter bezieht sich darauf. Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Listenzustand | Suche, Filter, Sortierung, Seite und Seitengröße der Auftragsliste; steht nur in den URL-Parametern (`ListState` in `listState.ts`) |
| Master-Detail | Ab 1920 px Breite stehen Liste und Auftragsdetail nebeneinander |
| Virtualisierung | Nur die sichtbaren Zeilen einer Seite und ein Überhang sind im DOM (`useVirtualizer`) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Auf dem Zustand `example-data` antwortet `GET /api/orders` ohne Parameter 200 mit `page` 1, `pageSize` 25, `totalItems` 500, `totalPages` 20; die Antwort wird von `Page(OrderListItem)` angenommen, die Einträge sind nach `shootAt` aufsteigend sortiert, und `customerName` jedes Eintrags ist der `name` seines Kunden. | Test |
| A2 | Jeder Sortierschlüssel (`SHOOT_AT`, `CREATED_AT`, `TITLE`, `CUSTOMER_NAME`, `FEE`, `STATUS`) sortiert mit `ASC` und `DESC` alle Treffer, nicht nur eine Seite: Die Seiten 1 bis `totalPages` mit `pageSize` 100 ergeben aneinandergereiht 500 verschiedene Ids in der Reihenfolge des Schlüssels. `TITLE` und `CUSTOMER_NAME` vergleichen mit `localeCompare(…, 'de')`, `FEE` nach `amountMinor`, `STATUS` in der Reihenfolge des Enums `OrderStatus`; bei Gleichstand entscheidet die Id aufsteigend. | Test |
| A3 | Filter wirken zusammen (UND) und `totalItems` zählt nur Treffer: `status` liefert nur Aufträge mit diesem Status; `customerId` nur Aufträge dieses Kunden, ein Kunde ohne Aufträge oder eine unbekannte Id ergibt `items` leer, `totalItems` 0, `totalPages` 0; `shootFrom` und `shootTo` schließen ihre Grenzen ein und werden als Zeitpunkte verglichen (`2026-06-01T00:00:00+02:00` gleich `2026-05-31T22:00:00Z`); `shootFrom` nach `shootTo` ergibt eine leere Seite; `q` wird getrimmt und findet ohne Unterschied von Groß- und Kleinschreibung Teiltexte in `title`, `customerName` und `location`, `q` leer filtert nicht. Eine Seite hinter `totalPages` antwortet 200 mit `items` leer und dem richtigen `totalItems`. | Test |
| A4 | Ungültige Query-Parameter antworten 400 `VALIDATION_FAILED` mit `application/problem+json`, angenommen von `Problem`, mit `invalidParams`: `page=0` (`page`, `TOO_SMALL`), `pageSize=101` (`pageSize`, `TOO_LARGE`), `sort=PRICE` (`sort`, `INVALID_VALUE`), `status=OPEN` (`status`, `INVALID_VALUE`), `customerId=abc` (`customerId`, `INVALID_FORMAT`), `shootFrom=2026-06-01T10:00:00` ohne Offset (`shootFrom`, `INVALID_FORMAT`), `q` mit 101 Zeichen (`q`, `TOO_LONG`), `status` doppelt (`status`, `INVALID_VALUE`). Für `GET /api/customers` gilt dasselbe für `page`, `pageSize`, `sort`, `q`. | Test |
| A5 | `GET /api/orders/{orderId}` antwortet 200 mit dem Auftrag, angenommen von `Order` und gleich dem Datensatz aus `createExampleData` (mit den Feldern seiner Shooting-Art). Eine unbekannte UUIDv7 und eine Id, die keine UUIDv7 ist, antworten 404 `NOT_FOUND` als Problem Details. | Test |
| A6 | `PATCH /api/orders/{orderId}` mit gültigem `OrderPatch` (z. B. `status` und `fee`) antwortet 204 ohne Körper; ein folgendes `GET` zeigt die neuen Werte, alle anderen Felder unverändert, `createdAt` gleich und `updatedAt` später als vorher und nicht vor dem Beginn der Anfrage; `GET /api/orders` zeigt die Änderung. `{}` antwortet 204 und ändert nichts, auch nicht `updatedAt`. Ein unbekanntes Feld, `status` `OPEN`, `title` leer, `amountMinor` mit Nachkommastellen und ein Körper, der kein JSON ist, antworten 400 `VALIDATION_FAILED` mit dem Namen des Feldes (`$` und `REQUIRED` ohne JSON); eine unbekannte oder ungültige Id antwortet 404. Nach jeder Fehlerantwort ist der Datensatz unverändert. | Test |
| A7 | `GET /api/customers` antwortet auf `example-data` 200 mit `totalItems` 60, angenommen von `Page(Customer)`, Standard `sort` `NAME` aufsteigend (`localeCompare(…, 'de')`, Gleichstand nach Id), `CREATED_AT` nach `createdAt`; `q` findet Teiltexte in `name` und `email` ohne Unterschied von Groß- und Kleinschreibung. `GET /api/customers/{customerId}` antwortet 200 mit dem Kunden, eine unbekannte oder ungültige Id 404 `NOT_FOUND`. | Test |
| A8 | Jeder Resolver in `packages/mock-api/src/orders/handlers.ts` und `packages/mock-api/src/customers/handlers.ts` ist mit `withProblemDetails` umhüllt und prüft die Eingabe mit `safeParse(…, { reportInput: true })` vor dem ersten Datenbankzugriff; die Handler sind über `import.meta.glob` registriert (vorhandener Test der Registrierung). | Aufruf (`grep`), Test |
| A9 | Die Navigation hat in jeder Form (Leiste, Rail, Seitenleiste) den Eintrag „Aufträge“ (Englisch „Orders“) mit Icon direkt nach „Start“; er führt nach `/auftraege` und trägt dort `aria-current="page"`. Mit `example-data` zeigt der Bildschirm `orders-screen`, die Überschrift „Aufträge“ und `orders-total` mit „500 Aufträge“. | Browser (End-to-End, alle fünf Projekte) |
| A10 | Form nach Breite: `phone` zeigt `orders-cards` und kein `orders-table`; `tablet-portrait`, `tablet-landscape`, `desktop`, `wide` zeigen `orders-table` mit den Spalten Termin, Titel, Kunde, Status, Honorar; `desktop` und `wide` zusätzlich Shooting-Art und Ort. Termin und Honorar stehen im Format von `useFormat` (z. B. „1.250,00 €“ auf Deutsch). Die Seite scrollt in keinem Projekt waagerecht (`scrollWidth` ≤ `innerWidth`). | Browser (End-to-End, alle fünf Projekte), Test |
| A11 | Suche: Während der Eingabe in `orders-search` geht keine Anfrage mit neuem `q`; 300 ms nach dem letzten Zeichen genau eine. Danach steht `q` in der URL (ersetzt, kein neuer Eintrag im Verlauf), `page` ist 1, und jede gezeigte Zeile enthält den Suchtext in Titel, Kunde oder Ort. Nach Neuladen sind Suchfeld und Liste gleich. | Test (Zeit-Attrappe), Browser (End-to-End, alle fünf Projekte) |
| A12 | Filter: `orders-filter-open` öffnet einen Drawer mit `orders-filter-status` (alle fünf Status mit Text), `orders-filter-customer` (Kunden aus `GET /api/customers` nach Name), `orders-filter-from` und `orders-filter-to` (Datum). Jede Änderung schreibt `status`, `customerId`, `from` oder `to` in die URL (neuer Eintrag im Verlauf) und setzt `page` auf 1; jede Zeile hat danach den gewählten Status bzw. Kunden bzw. einen Termin im Zeitraum (Kalendertage in `Europe/Berlin`, beide eingeschlossen). Jeder aktive Filter erscheint als Chip `orders-chip-<status|customer|from|to>` mit Knopf zum Entfernen; `orders-filter-reset` entfernt alle. „Zurück“ des Browsers stellt den vorigen Filter her. | Browser (End-to-End, alle fünf Projekte), Test |
| A13 | Sortierung: `orders-sort` (sechs Schlüssel mit Text) und `orders-direction` (aufsteigend/absteigend) gibt es in jedem Projekt; in der Tabelle sind die Spaltenköpfe von Termin, Titel, Kunde, Status und Honorar Knöpfe, die den Schlüssel setzen oder bei gleichem Schlüssel die Richtung wechseln, und der aktive Kopf trägt `aria-sort`. `sort` und `direction` stehen in der URL, `page` geht auf 1. Ohne Parameter sortiert die Liste nach Termin absteigend. Nach „Honorar aufsteigend“ sind die Honorare der gezeigten Zeilen nicht fallend. | Browser (End-to-End, alle fünf Projekte), Test |
| A14 | Paginierung: `orders-pagination` zeigt „Seite x von y“, `orders-page-prev`, `orders-page-next` (am Rand deaktiviert) und `orders-page-size` mit 25, 50, 100 (Standard 50). Mit `example-data` und 50 je Seite ist y 10; `orders-page-next` setzt `page=2` in die URL und zeigt andere Aufträge; eine Änderung der Seitengröße setzt `page` auf 1. Eine URL mit `page` hinter der letzten Seite wird durch die letzte Seite ersetzt. Die Liste fragt je Seite genau eine Seite der API ab (`page`, `pageSize` als Query). | Browser (End-to-End, alle fünf Projekte), Test |
| A15 | URL-Zustand: `readListState` liest `q`, `status`, `customerId`, `from`, `to`, `sort`, `direction`, `page`, `pageSize`; ein ungültiger Wert (z. B. `status=OPEN`, `page=abc`, `pageSize=30`, `from=2026-13-01`) wird durch den Standard ersetzt und nicht an die API geschickt. `toOrderListQuery` macht aus `from` den Beginn und aus `to` das Ende des Kalendertags in der Zeitzone des Browsers als Zeitpunkt mit Offset. Eine kopierte URL mit allen Parametern zeigt in einem neuen Browser-Kontext dieselben Werte in den Bedienelementen und dieselbe erste Zeile. | Test (tabellarisch), Browser (End-to-End) |
| A16 | Virtualisierung: Mit `pageSize=100` sind in jedem Projekt weniger als 60 Elemente `orders-row` (Tabelle) bzw. `orders-card` (Karten) im DOM; nach dem Scrollen von `orders-scroll` an das Ende ist die Zeile mit `aria-rowindex` bzw. `data-index` der letzten Position sichtbar. | Browser (End-to-End, alle fünf Projekte) |
| A17 | Auftragsdetail unter 1920 px (`phone`, `tablet-portrait`, `tablet-landscape`, `desktop`): Klick oder `Enter` auf `orders-row-link` öffnet `/auftraege/<orderId>` mit den Listenparametern der URL; `orders-detail` zeigt Titel, Status, Shooting-Art, Termin, Dauer, Ort, Honorar, das Feld der Shooting-Art (z. B. Gästezahl), Notizen falls vorhanden, Name und E-Mail des Kunden (`GET /api/customers/{customerId}`); die Überschrift hat den Fokus, die Liste ist nicht sichtbar. `orders-back` führt zur Liste mit denselben Parametern, und `orders-row-link` dieses Auftrags hat den Fokus. | Browser (End-to-End, vier Projekte), Test |
| A18 | Master-Detail ab 1920 px (`wide`): `/auftraege` zeigt Liste und `orders-detail-placeholder` nebeneinander; die Auswahl einer Zeile öffnet `/auftraege/<orderId>`, zeigt `orders-detail` rechts, die Liste bleibt sichtbar mit derselben Scroll-Position, und die Zeile trägt `aria-current="true"`. `orders-back` gibt es dort nicht. In den anderen Projekten gibt es `orders-detail-placeholder` nicht. | Browser (End-to-End, `wide`; Gegenprobe in den anderen Projekten) |
| A19 | `/auftraege/<unbekannte UUIDv7>` und `/auftraege/abc` zeigen `orders-detail-not-found` mit einem Link zur Liste; eine 503 beim Laden des Auftrags zeigt `orders-detail-error` mit `orders-detail-retry`. | Browser (End-to-End, alle fünf Projekte), Test |
| A20 | Zustände der Liste: mit `network: { latencyMs: 1500 }` zuerst `orders-loading` (Skeleton mit `role="status"`), danach Zeilen; mit `demoState: 'empty'` `orders-empty` mit „Noch keine Aufträge“ und ohne Zurücksetzen-Knopf; mit einer Suche ohne Treffer `orders-empty` mit „Keine Treffer“ und `orders-empty-reset`, der Suche und Filter entfernt; mit `network: { errorRatePercent: 100 }` `orders-error` mit `orders-retry`. Ein Wechsel von Seite, Filter oder Sortierung zeigt die vorigen Zeilen bis zur Antwort weiter (`aria-busy="true"` an `orders-scroll`) statt des Skeletons. | Browser (End-to-End, alle fünf Projekte), Test |
| A21 | Bedienung: Bei `pointer: coarse` sind `orders-search`, `orders-filter-open`, `orders-sort`, `orders-direction`, `orders-page-prev`, `orders-page-next`, `orders-page-size`, jede sichtbare `orders-row-link`, die Chips und `orders-back` mindestens 44 × 44 px groß, bei `pointer: fine` mindestens 24 × 24 px. Per `Tab` sind Suche, Filterknopf, Sortierung, Richtung, die Zeilen-Links und die Paginierung erreichbar, jedes mit sichtbarem Fokus; `Escape` schließt den Filter-Drawer. Keine Funktion ist nur über Hover erreichbar. | Browser (End-to-End, alle fünf Projekte) |
| A22 | Jeder Text des Features steht in `apps/web/src/features/orders/messages/de.json` und `en.json` (Namespace `orders`; Status, Shooting-Arten, Sortierschlüssel, Spalten, Zustände); mit Sprache Englisch zeigt der Bildschirm „Orders“ und englische Status. `make lint` (`scripts/check-messages.ts`) meldet keinen fehlenden und keinen unbenutzten Schlüssel. Jedes `data-testid` des Features beginnt mit `orders-`; jeder Query-Schlüssel beginnt mit `orders` oder `customers`. | Aufruf (`make lint`, `grep`), Browser (End-to-End) |

## Contracts

Keine. Die fünf Operationen `listOrders`, `getOrder`, `patchOrder`, `listCustomers` und
`getCustomer` stehen schon im Endpunkt-Katalog (`packages/schema/src/openapi.ts`, Spec 0002) mit
ihren Schemas; diese Spec legt nur die Handler an. `contracts/api/openapi.yaml` bleibt
unverändert. Konsumenten: die Anwendung (diese Spec), später 0009 (`listOrders`) und 0011
(`getOrder`). Die Antwort 404 bei einer ungültigen Id im Pfad folgt dem Katalog, der für
`getOrder` und `getCustomer` keine 400 nennt (siehe `Offene Fragen`).

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 32, changed lines: 0
  medium  apps/web/e2e/orders.spec.ts  (apps/**)
  medium  apps/web/src/features/orders/listState.test.ts  (apps/**)
  medium  apps/web/src/features/orders/listState.ts  (apps/**)
  medium  apps/web/src/features/orders/messages/de.json  (apps/**)
  medium  apps/web/src/features/orders/messages/en.json  (apps/**)
  medium  apps/web/src/features/orders/OrderCards.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderCards.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderDetail.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderDetail.test.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderDetail.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderFilters.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderPagination.tsx  (apps/**)
  medium  apps/web/src/features/orders/orderQueries.ts  (apps/**)
  medium  apps/web/src/features/orders/OrdersIcon.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrdersScreen.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrdersScreen.test.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrdersScreen.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderTable.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderTable.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderToolbar.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderToolbar.tsx  (apps/**)
  medium  apps/web/src/features/orders/route.tsx  (apps/**)
  medium  apps/web/src/features/orders/useDebouncedValue.ts  (apps/**)
  low     docs/specs/0006-auftragsliste.md  (docs/**)
  medium  packages/mock-api/src/customers/customer-store.ts  (packages/**)
  medium  packages/mock-api/src/customers/customers.test.ts  (packages/**)
  medium  packages/mock-api/src/customers/handlers.ts  (packages/**)
  medium  packages/mock-api/src/orders/handlers.ts  (packages/**)
  medium  packages/mock-api/src/orders/order-page.test.ts  (packages/**)
  medium  packages/mock-api/src/orders/order-page.ts  (packages/**)
  medium  packages/mock-api/src/orders/order-store.ts  (packages/**)
  medium  packages/mock-api/src/orders/orders.test.ts  (packages/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium, die Spec low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, keine Änderung am IndexedDB-Schema. Alle Pfade
liegen in den Bereichen der Roadmap-Zeile (`packages/mock-api/src/orders/`,
`apps/web/src/features/orders/`) und zusätzlich in `packages/mock-api/src/customers/` (Kundenfilter
und Kunde im Auftragsdetail brauchen `listCustomers` und `getCustomer`) und
`apps/web/e2e/orders.spec.ts` (End-to-End-Spec des Features nach `project-rules/testing.md`).
Die Einstufung mit `--files-from` prüft keine Schlüsselwörter; die geplanten Zeilen brauchen
keines aus `keywords` in `harness/risk-matrix.yml` (kein „token“, „secret“, „password“,
„truncate“, „delete from“, kein Aufruf von `eval`; CSS-Klassen für abgeschnittenen Text heißen
`ellipsis`, nicht `truncate`). Taucht beim Bau doch ein Schlüsselwort auf, steigt die Stufe auf
high und braucht ein ADR (Bedingung 1); `/implement` hält dann an.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Stufe medium ist (Bedingung 1), keine Abhängigkeit hinzukommt
(`@tanstack/react-virtual` ist installiert, ADR 0006 nennt es für diese Spec; Bedingung 2), sich
kein Contract ändert (Bedingung 3), die Entscheidungen lokal zum Feature sind (Bedingung 4) und
keine Regel verletzt wird (Bedingung 5): Ansichtszustand in der URL und Serverdaten in TanStack
Query nach ADR 0006, Bausteine aus `apps/web/src/ui/` und native `select` und `input` im Feature
nach ADR 0007 (kein Import von `@ui-sdk/react` im Feature). Jede Anfrage öffnet höchstens eine
Transaktion (A3.3): die Liste liest `orders` und `customers` in einer `readonly`-Transaktion,
`PATCH` liest und schreibt in einer `readwrite`-Transaktion (A4.4). Filtern, Sortieren und
Schneiden der Seite laufen im Speicher über alle Datensätze; bei 500 Aufträgen ist das kein
Leistungsproblem, und A4.5 hat bei IndexedDB keinen Gegenstand (ganze Datensätze). Das Schneiden
einer Seite (`items`, `totalItems`, `totalPages`) steht in `orders` und `customers` je einmal
(wenige Zeilen); ein gemeinsames Modul in `packages/mock-api/src/platform/` läge außerhalb der
Bereiche dieser Welle und folgt, wenn 0010 eine dritte Liste bringt (A1.3).

## Umsetzung

Entscheidungen:

- Keine Abhängigkeit, keine Änderung an `packages/schema`, `contracts/`, IndexedDB-Schema oder `apps/web/src/api/http.ts`: Handler für fünf Operationen des Katalogs, neue Module `packages/mock-api/src/orders/`, `packages/mock-api/src/customers/`, `apps/web/src/features/orders/`.
- Route `/auftraege/:orderId?` mit einem Element: unter 1920 px Liste oder Auftragsdetail (Liste bleibt mit `hidden` gemountet), ab 1920 px Master-Detail; Navigationseintrag „Aufträge“ mit `order` 2 (nach Start 0 und Dashboard 1 aus 0008).
- URL-Parameter `q`, `status`, `customerId`, `from`, `to` (Kalendertag), `sort`, `direction`, `page`, `pageSize`; Standard der UI `SHOOT_AT` `DESC`, 50 je Seite (25, 50, 100); Suche mit 300 ms Debounce und `replace`, alles andere als neuer Eintrag im Verlauf.
- Seiten über die API (`useQuery` mit `placeholderData: keepPreviousData`), Virtualisierung der bis zu 100 Zeilen einer Seite in einem eigenen Scroll-Container `orders-scroll`; Filter in `Drawer` aus `apps/web/src/ui/`.
- Ungültige Id im Pfad antwortet 404 (Katalog ohne 400 für `getOrder`, `getCustomer`); `PATCH` ohne Regeln für Statusübergänge, `{}` antwortet 204 ohne Schreiben.

Dateien:

- `packages/mock-api/src/orders/handlers.ts`: neu, `GET /api/orders`, `GET /api/orders/:orderId`, `PATCH /api/orders/:orderId`, jeder Resolver mit `withProblemDetails`, Prüfung mit `safeParse(…, { reportInput: true })` und `validationProblem`
- `packages/mock-api/src/orders/order-store.ts`: neu, `readOrderPage(database, query)`, `readOrder(database, id)`, `patchOrder(database, id, patch, now)` mit typisiertem Ergebnis `OrderNotFound`; je Aufruf eine Transaktion
- `packages/mock-api/src/orders/order-page.ts`: neu, reine Funktion `selectOrderPage(orders, customers, query)`: Verknüpfen mit `customerName`, Filtern, Sortieren mit Gleichstand nach Id, Schneiden der Seite
- `packages/mock-api/src/orders/order-page.test.ts`: neu
- `packages/mock-api/src/orders/orders.test.ts`: neu
- `packages/mock-api/src/customers/handlers.ts`: neu, `GET /api/customers`, `GET /api/customers/:customerId`
- `packages/mock-api/src/customers/customer-store.ts`: neu, `readCustomerPage(database, query)`, `readCustomer(database, id)`
- `packages/mock-api/src/customers/customers.test.ts`: neu
- `apps/web/src/features/orders/route.tsx`: neu, `route` (`/auftraege/:orderId?`) und `navigation` (`/auftraege`, Namespace `orders`, `order` 2)
- `apps/web/src/features/orders/OrdersIcon.tsx`: neu, Inline-SVG mit `aria-hidden`
- `apps/web/src/features/orders/OrdersScreen.tsx`: neu, Überschrift, Anzahl, Werkzeugleiste, Liste, Paginierung, Detail je Breite (`useMediaQuery('(width >= 1920px)')`, `useMediaQuery('(width >= 600px)')` aus `apps/web/src/ui/useMediaQuery.ts`), Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/orders/OrdersScreen.module.css`: neu
- `apps/web/src/features/orders/OrdersScreen.test.tsx`: neu
- `apps/web/src/features/orders/OrderToolbar.tsx`: neu, Suche, Filterknopf, Chips, Sortierung, Richtung
- `apps/web/src/features/orders/OrderToolbar.module.css`: neu
- `apps/web/src/features/orders/OrderFilters.tsx`: neu, Inhalt des Drawers: Status, Kunde, Zeitraum, Zurücksetzen
- `apps/web/src/features/orders/OrderTable.tsx`: neu, virtualisierte Tabelle mit `role="table"`, `aria-rowcount`, `aria-rowindex`, sortierbaren Spaltenköpfen mit `aria-sort`
- `apps/web/src/features/orders/OrderTable.module.css`: neu
- `apps/web/src/features/orders/OrderCards.tsx`: neu, virtualisierte Kartenliste
- `apps/web/src/features/orders/OrderCards.module.css`: neu
- `apps/web/src/features/orders/OrderPagination.tsx`: neu, Seite x von y, vor, zurück, Seitengröße
- `apps/web/src/features/orders/OrderDetail.tsx`: neu, Auftrag (`GET /api/orders/{orderId}`) und Kunde (`GET /api/customers/{customerId}`), Platzhalter, nicht gefunden, Fehler
- `apps/web/src/features/orders/OrderDetail.module.css`: neu
- `apps/web/src/features/orders/OrderDetail.test.tsx`: neu
- `apps/web/src/features/orders/listState.ts`: neu, `ListState` (Zod), `readListState(searchParams)`, `writeListState(state)`, `toOrderListQuery(state)`, Standardwerte
- `apps/web/src/features/orders/listState.test.ts`: neu
- `apps/web/src/features/orders/orderQueries.ts`: neu, Query-Schlüssel `['orders', 'list', query]`, `['orders', 'detail', orderId]`, `['customers', 'list', query]`, `['customers', 'detail', customerId]` und Abfragen über `getJson`
- `apps/web/src/features/orders/useDebouncedValue.ts`: neu, Wert nach 300 ms ohne Änderung
- `apps/web/src/features/orders/messages/de.json`: neu
- `apps/web/src/features/orders/messages/en.json`: neu
- `apps/web/e2e/orders.spec.ts`: neu
- `eslint.config.js`: ändern, `react-hooks/incompatible-library` nur für `apps/web/src/features/orders/useOrderVirtualizer.ts` aus (Antwort in `Offene Fragen`)
- `docs/specs/0006-auftragsliste.md`: neu
- `docs/roadmap.md`: ändern, Wellen ab 4 neu geplant (Freigabe dieser Welle)

Schritte:

1. `order-page.ts` mit `selectOrderPage`: `q` getrimmt und klein geschrieben gegen `title`,
   `customerName`, `location`; `status`, `customerId`; `shootFrom`/`shootTo` über `Date.parse`
   eingeschlossen; Vergleich je Sortierschlüssel (Reihenfolge von `OrderStatus.options` für
   `STATUS`), bei Gleichstand Id; `totalPages = ceil(totalItems / pageSize)`. Ein Auftrag ohne
   vorhandenen Kunden ist ein Datenfehler und wirft (500). Tests zu A2, A3.
2. `order-store.ts` und `orders/handlers.ts`: Query aus `URLSearchParams`, ein doppelter
   Schlüssel wird ein Array und damit `INVALID_VALUE`; Pfad-Id mit `Id.safeParse`, ungültig 404;
   `PATCH` liest den Körper mit `request.json()` (Fehler ergibt `undefined`, also `$`
   `REQUIRED`), prüft mit `OrderPatch`, liest und schreibt in einer `readwrite`-Transaktion,
   prüft den neuen Datensatz mit `Order` und setzt `updatedAt` auf `new Date().toISOString()`;
   bei `{}` kein Schreiben. Tests zu A1, A4, A5, A6, A8.
3. `customer-store.ts` und `customers/handlers.ts` nach demselben Muster; Tests zu A4, A7.
4. `listState.ts` mit Tests zu A15 (eine Zeile je Parameter und ungültigem Wert);
   `orderQueries.ts`; `useDebouncedValue.ts`.
5. `route.tsx`, `OrdersIcon.tsx`, `OrdersScreen.tsx` mit Lade-, Leer- und Fehlerzustand,
   `OrderToolbar.tsx`, `OrderFilters.tsx` (native `select`, `Field` mit `type="date"`),
   `OrderPagination.tsx`; eine Seite hinter `totalPages` ersetzt `page` durch `totalPages`
   (`replace`). Texte in `messages/`. Tests zu A11 bis A14, A20.
6. `OrderTable.tsx` und `OrderCards.tsx` mit `useVirtualizer` auf `orders-scroll` (geschätzte
   Zeilenhöhe, `overscan` 8, `initialRect` für jsdom); Zeilen-Link mit Mindesthöhe
   `var(--size-target)`; Spalten Shooting-Art und Ort ab 1280 px über CSS. Tests zu A10, A16.
7. `OrderDetail.tsx`: Fokus auf die Überschrift beim Öffnen; unter 1920 px Liste mit `hidden`,
   `orders-back` mit denselben Suchparametern und Fokus zurück auf den Zeilen-Link; ab 1920 px
   zwei Spalten. Fehler `NOT_FOUND` aus `ApiError.errorCode` ergibt `orders-detail-not-found`.
   Tests zu A17 bis A19.
8. `apps/web/e2e/orders.spec.ts` mit der Fixture aus `apps/web/e2e/fixtures.ts` (A9 bis A22);
   Fehlerfälle warten wie `demo.spec.ts` bis 15 s (drei Wiederholungen des `QueryClient`).
   `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/orders/orders.test.ts`: lists the first page of orders with the defaults; joins the customer name to every order |
| A2 | `packages/mock-api/src/orders/order-page.test.ts`: sorts by every key in both directions (eine Zeile je Schlüssel und Richtung); breaks ties by id; `packages/mock-api/src/orders/orders.test.ts`: returns every order once across all pages |
| A3 | `packages/mock-api/src/orders/order-page.test.ts`: filters by status; filters by customer; filters by shoot time with both bounds included; compares shoot times with different offsets; returns an empty page when the start is after the end; searches title, customer name and location ignoring case; combines all filters; `packages/mock-api/src/orders/orders.test.ts`: returns an empty page for a customer without orders; returns no items behind the last page |
| A4 | `packages/mock-api/src/orders/orders.test.ts`: rejects invalid list parameters with invalid params (eine Zeile je Parameter); rejects a repeated status; `packages/mock-api/src/customers/customers.test.ts`: rejects invalid list parameters with invalid params |
| A5 | `packages/mock-api/src/orders/orders.test.ts`: returns an order with the fields of its shoot type; answers not found for an unknown order; answers not found for a malformed order id |
| A6 | `packages/mock-api/src/orders/orders.test.ts`: changes the given fields of an order; keeps the order unchanged for an empty patch; rejects an invalid patch and keeps the order; rejects a body that is not json; answers not found when patching an unknown order |
| A7 | `packages/mock-api/src/customers/customers.test.ts`: lists the customers sorted by name; sorts the customers by creation time; searches name and email ignoring case; returns a customer; answers not found for an unknown customer |
| A8 | Aufruf: `grep -c "withProblemDetails" packages/mock-api/src/orders/handlers.ts packages/mock-api/src/customers/handlers.ts` gleich der Zahl der Handler, `grep "reportInput: true"` in beiden Dateien; `packages/mock-api/src/status/status.test.ts`: registers the handlers of every feature directory (unverändert) |
| A9 | `apps/web/e2e/orders.spec.ts`: opens the order list from the navigation; `apps/web/src/app/router.test.tsx` (unverändert grün) |
| A10 | `apps/web/e2e/orders.spec.ts`: shows cards on the phone and a table from the tablet (Erwartung je Projektname, `scrollWidth` ≤ `innerWidth`); `apps/web/src/features/orders/OrdersScreen.test.tsx`: formats shoot time and fee with the language |
| A11 | `apps/web/src/features/orders/OrdersScreen.test.tsx`: sends one search request after the typing pause (Zeit-Attrappe von Vitest, Zählen der Anfragen am MSW-Server); `apps/web/e2e/orders.spec.ts`: searches orders and keeps the search after a reload |
| A12 | `apps/web/e2e/orders.spec.ts`: filters orders by status, customer and shoot date; removes a filter with its chip; restores the previous filter with the browser back button; `apps/web/src/features/orders/OrdersScreen.test.tsx`: lists the customers in the customer filter |
| A13 | `apps/web/e2e/orders.spec.ts`: sorts orders by fee ascending; sorts with the column header in the table; `apps/web/src/features/orders/OrdersScreen.test.tsx`: sorts by shoot time descending without parameters |
| A14 | `apps/web/e2e/orders.spec.ts`: pages through the orders; changes the page size; `apps/web/src/features/orders/OrdersScreen.test.tsx`: replaces a page behind the last page with the last page |
| A15 | `apps/web/src/features/orders/listState.test.ts`: reads every list parameter; replaces invalid values with defaults (eine Zeile je Fall); converts the dates to the bounds of the day; `apps/web/e2e/orders.spec.ts`: restores the list state from a shared link |
| A16 | `apps/web/e2e/orders.spec.ts`: renders only the visible rows of a page of one hundred orders |
| A17 | `apps/web/e2e/orders.spec.ts`: opens the order detail and returns to the list with the focus on the order (Projekte außer `wide`); `apps/web/src/features/orders/OrderDetail.test.tsx`: shows every field of the order and its customer; shows the field of every shoot type |
| A18 | `apps/web/e2e/orders.spec.ts`: shows list and detail side by side on wide screens (`wide`); shows no detail placeholder below the wide width (andere Projekte) |
| A19 | `apps/web/e2e/orders.spec.ts`: shows not found for an unknown order; `apps/web/src/features/orders/OrderDetail.test.tsx`: shows not found for an unknown order; shows the error state and retries |
| A20 | `apps/web/e2e/orders.spec.ts`: shows the loading state during the latency; shows the empty state without orders; shows no results and resets the search; shows the error state when every request fails; `apps/web/src/features/orders/OrdersScreen.test.tsx`: keeps the previous rows while the next page loads |
| A21 | `apps/web/e2e/orders.spec.ts`: makes every control large enough for the pointer; reaches every control of the list with the keyboard; closes the filter drawer with escape |
| A22 | Aufruf: `make lint`; `grep -rho 'data-testid="[^"]*"' apps/web/src/features/orders/` nur mit Präfix `orders-`; `apps/web/e2e/orders.spec.ts`: shows the order list in english |

Testdaten-Zustände: Vitest über `applyTestState` aus `@studio-cockpit/mock-api/node`:
`example-data` mit festem `now` (z. B. `2026-06-15T10:00:00Z`), erwartete Werte aus
`createExampleData({ now })` desselben `now`; `fresh` aus `apps/web/src/test/setup.ts` und den
Tests in `packages/mock-api` (neue `IDBFactory` je Test); `empty` für den Leerzustand. Fehler
über `server.use(...)` nur für Fehlerantworten (503, 404). Kein Datensatz von Hand in IndexedDB.
End-to-End: ohne Fixture-Option `example-data` beim ersten Start (500 Aufträge, 60 Kunden);
`demoState: 'empty'` für A20; `network: { latencyMs: 1500 }` und `network: { errorRatePercent:
100 }` für A20 und A19. Prüfungen in End-to-End-Tests hängen nicht von einzelnen Titeln ab: Sie
lesen Werte aus der ersten Zeile (z. B. den Kundennamen für die Suche) oder aus den Attributen
`data-status` und `data-fee` der Zeilen.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Ungültige Id im Pfad (`/api/orders/abc`, `/api/customers/abc`): Der Katalog nennt für
  `getOrder` und `getCustomer` nur 404, `project-rules/backend.md` verlangt für ungültige
  Eingaben 400. Empfehlung: 404 `NOT_FOUND` für alle drei Operationen mit Pfad-Id (eine
  ungültige Id benennt keine Ressource, der Vertrag bleibt unverändert); 400 nur für Query und
  Körper. → 404 für Pfad-Ids, 400 nur für Query und Körper. (Morten Möller, 2026-12-08)
- [x] Kundenfilter bei mehr als 100 Kunden: `pageSize` ist höchstens 100, die Beispieldaten haben
  60 Kunden, ab 0007 können weitere dazukommen. Empfehlung: in dieser Spec ein `select` mit den
  ersten 100 Kunden nach Name, der gewählte Kunde aus der URL kommt über `getCustomer` dazu, wenn
  er fehlt; eine Auswahl mit Suche, wenn eine spätere Spec mehr Kunden braucht. → `select` mit den ersten 100 Kunden nach Name. (Morten Möller, 2026-12-08)
- [x] Filter nach Shooting-Art und nach mehreren Auftragsstatus: `OrderListQuery` hat kein Feld
  `shootType` und `status` nur einzeln. Empfehlung: nicht in dieser Spec; wird es gewünscht,
  eine eigene Spec mit Änderung an `packages/schema` und `contracts/` (high, mit ADR, allein in
  ihrer Welle). → Nicht in dieser Spec. (Morten Möller, 2026-12-08)
- [x] Statusübergänge bei `PATCH`: Es gibt keine Regeln im Glossar und keine 409 für
  `patchOrder` im Katalog. Empfehlung: jeder Status ist erlaubt; Regeln mit 0012, wenn die
  Oberfläche für den Statuswechsel kommt, dann mit Änderung des Vertrags. → Jeder Status erlaubt, Regeln mit 0012. (Morten Möller, 2026-12-08)
- [x] Seiten oder endlose Liste: Paginierung mit `page` und `pageSize` in der URL und
  Virtualisierung innerhalb einer Seite (bis 100 Zeilen) oder `useInfiniteQuery` mit Nachladen
  beim Scrollen (Seite nicht in der URL). Empfehlung: Seiten; die Roadmap verlangt die Seite in
  der URL, und ein geteilter Link zeigt genau dieselben Aufträge. → Seiten. (Morten Möller, 2026-12-08)

- [x] Lint-Warnung `react-hooks/incompatible-library` für `useVirtualizer`
  (`eslint-plugin-react-hooks` 7.1.1, `make lint` mit `--max-warnings 0`): Optionen (a) Regel nur
  für `apps/web/src/features/orders/useOrderVirtualizer.ts` in `eslint.config.js` abschalten, mit
  `Gate-Änderung` im PR, (b) eigener Hook um die Klasse `Virtualizer`, (c) keine Virtualisierung.
  → (a), Regel nur für `useOrderVirtualizer.ts` auf `off`, PR mit `Gate-Änderung`. (Morten Möller,
  2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `orders.spec.ts` auf allen fünf Geräteprojekten; vorhandene Specs `start`,
  `shell`, `demo`, `gallery`, `unsupported-browser` unverändert grün)
- betroffene Tests: `packages/mock-api/src/orders/orders.test.ts`,
  `packages/mock-api/src/orders/order-page.test.ts`,
  `packages/mock-api/src/customers/customers.test.ts`,
  `packages/mock-api/src/status/status.test.ts`,
  `apps/web/src/features/orders/listState.test.ts`,
  `apps/web/src/features/orders/OrdersScreen.test.tsx`,
  `apps/web/src/features/orders/OrderDetail.test.tsx`, `apps/web/src/app/router.test.tsx`
- Aufrufe: `grep` zu A8 und A22
- Browser: Auftragsliste `/auftraege` auf Phone (Karten), Tablet (Tabelle), Desktop (Tabelle mit
  allen Spalten) und Wide (Master-Detail) über `make e2e`; im Vorschau-Deploy einen Link mit
  Suche, Filter, Sortierung und Seite in einem neuen privaten Fenster öffnen und denselben
  Zustand sehen

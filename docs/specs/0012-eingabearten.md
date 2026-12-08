---
id: "0012"
title: Eingabearten
status: approved
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Eingabearten

## Ziel

Die Fotografin bedient das Cockpit mit dem Gerät, das sie gerade in der Hand hat: am Desktop mit
Tastenkürzeln und einer Befehlspalette, auf Phone und Tablet mit einer Wisch-Aktion in der
Auftragsliste, überall mit Menüs, die sich per Klick, Tap oder Tastatur öffnen und nie nur über
Hover. Diese Spec baut die erste Oberfläche für den Statuswechsel eines Auftrags
(`PATCH /api/orders/{orderId}`, Spec 0006) mit Optimistic Update und „Rückgängig“. Gelöst ist
es, wenn jede Funktion auf allen fünf Geräteprojekten ohne Hover erreichbar ist, die
Befehlspalette jeden Navigationseintrag ohne Liste im Code anbietet und ein Statuswechsel per
Wischen und per Menü denselben Stand nach dem Neuladen ergibt.

## Scope

### Enthalten

- Befehlspalette in der Shell: Knopf `shell-command-open` in der Kopfzeile („Suchen“ mit dem
  Hinweis `⌘K` bzw. `Strg+K`) und Tastenkürzel `mod+k`. Einträge: je Navigationseintrag aus
  `entries` von `AppShell` „Gehe zu <Bezeichnung>“ (Reihenfolge nach `order`), für Einträge mit
  `searchParam` „<Bezeichnung> durchsuchen: „<Text>““ mit dem eingegebenen Text, und
  „Tastenkürzel anzeigen“. Kein Eintrag nennt ein Feature im Code der Shell.
- `NavigationEntry` bekommt das optionale Feld `searchParam`; `features/orders/route.tsx` setzt
  `searchParam: 'q'` („Gehe zu Auftrag“ über die Suche der Auftragsliste).
- Hilfe der Tastenkürzel: Dialog `ui-shortcut-help` mit allen Tastenkürzeln, die gerade gelten
  (`shortcuts.list()` des UI SDK), Öffnen mit `?` und über den Eintrag der Palette.
- Tastenkürzel `/` im Bildschirm „Aufträge“: Fokus in `orders-search`.
- Statuswechsel in der Auftragsliste (Karten und Tabelle): je Auftrag ein Knopf
  `orders-status-menu` („Status ändern: <Titel>“), der per Klick, Tap, `Enter` oder `Space` ein
  Menü mit den erlaubten nächsten Status öffnet (Tabelle unter Entscheidungen).
- Wisch-Aktion auf Touch (`pointer: coarse`, Ereignisse mit `pointerType` `touch`): Wischen nach
  links über eine Karte oder Zeile setzt den Hauptfolgestatus (Angefragt → Bestätigt → In Arbeit
  → Geliefert). Hinter dem Inhalt erscheint die Aktion als Text. Senkrechtes Scrollen bleibt
  frei (`touch-action: pan-y`).
- Optimistic Update, Rückfall mit Meldung bei Fehlern, Meldung mit „Rückgängig“ nach jedem
  Statuswechsel, Invalidierung von `['orders']`.
- Audit „keine Funktion nur über Hover“: Ergebnis unten; eine Prüfung (`apps/web/src/ui/hover.test.ts`)
  hält es fest.
- Neue gemeinsame UI-Teile in `apps/web/src/ui/`: `Menu`, `CommandDialog`, `ShortcutHelp`,
  `shortcuts.ts` (Hüllen um `@ui-sdk/react/menu`, `/command`, `/dialog`, `/shortcuts`; ADR 0007:
  nur `ui/` importiert das UI SDK).
- `OrdersScreen.test.tsx`: Fall „replaces a page behind the last page with the last page“ ohne
  Wettlauf.
- `project-rules/frontend.md`: fehlende Regeln aus Welle 6 (`formatTime`, `sendForm`,
  Unterverzeichnis eines Features, Zeitzone) und die Regeln dieser Spec.

### Nicht enthalten

- Änderungen an `packages/schema`, `contracts/`, `packages/mock-api/` (der Handler `PATCH`
  bleibt: jeder Status erlaubt, keine 409), `package.json`, `pnpm-lock.yaml`,
  `apps/web/vite.config.ts`, `apps/web/scripts/`, `.github/`, `apps/web/e2e/fixtures.ts`,
  `project-rules/testing.md`, `docs/roadmap.md`, `apps/web/src/app/`.
- Dateien der parallelen Specs: 0007 (`apps/web/src/features/briefing/`,
  `packages/mock-api/src/customers/`, `packages/mock-api/src/briefing/`) und 0013. Der
  Navigationseintrag von 0007 erscheint ohne Änderung dieser Spec in der Palette (A3).
- Statuswechsel in der Detailansicht und in den Widgets; Ändern anderer Felder (`fee`, `title`
  usw.).
- Weitere Wisch-Aktionen (nach rechts), Wischen mit der Maus, Mehrfachauswahl.
- Eigene Tastenkürzel je Navigationseintrag (z. B. `g a`); Navigation per Tastatur läuft über die
  Palette.
- Korrekturen außerhalb von `shell/`, `ui/` und `features/orders/`: Das Audit fand dort keine
  Funktion nur über Hover.

## Begriffe

Das Glossar ist noch leer. Auftrag und Auftragsstatus wie in Spec 0006. Neu, mit /domain ins
Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Statuswechsel | Änderung des Auftragsstatus eines Auftrags über `PATCH /api/orders/{orderId}` mit `{ "status": … }`. Neu, mit /domain ins Glossar |
| Hauptfolgestatus | Der nächste Status im Ablauf: Angefragt → Bestätigt → In Arbeit → Geliefert. Geliefert und Storniert haben keinen. Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Befehlspalette | Dialog mit Suchfeld und Liste von Befehlen (`CommandDialog`), geöffnet mit `mod+k` oder `shell-command-open` |
| Tastenkürzel | Taste oder Tastenkombination, registriert mit `useShortcut`; `mod` ist `⌘` auf Apple-Geräten, sonst `Strg` |
| Wisch-Aktion | Waagerechte Touch-Geste über einer Karte oder Zeile, die ab einer Schwelle den Hauptfolgestatus setzt |
| Rückgängig | Knopf `ui-toast-undo` in der Meldung nach dem Statuswechsel; sendet `PATCH` mit dem vorigen Status |
| Rückfall | Nach einem gescheiterten `PATCH` setzt die Liste genau diesen Statuswechsel im Cache zurück und zeigt eine Meldung (wie Spec 0010) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Befehlspalette öffnen in allen fünf Geräteprojekten: `shell-command-open` steht in der Kopfzeile, Name „Suchen“, ohne Hover sichtbar; Klick bzw. Tippen öffnet `ui-command` mit Fokus in `ui-command-input` (Beschriftung „Befehl oder Seite suchen“). `Escape` bzw. `ui-dialog-close` schließt sie, der Fokus steht danach auf `shell-command-open`. In `desktop` und `wide` öffnet zusätzlich `ControlOrMeta+k` die Palette von jeder Seite, auch mit Fokus in `orders-search`. | Browser (End-to-End, alle fünf Projekte; Tastenkürzel in `desktop`, `wide`) |
| A2 | Navigation über die Palette in allen fünf Geräteprojekten: Die Palette zeigt je Navigationseintrag ein `ui-command-item` „Gehe zu <Bezeichnung>“ in der Reihenfolge von `order` (heute „Start“, „Dashboard“, „Aufträge“ in dieser Reihenfolge, in der Sprache der Oberfläche; der Test prüft die Reihenfolge an den Einträgen der Navigation, nicht an einer festen Zahl, weil Spec 0007 einen Eintrag hinzufügt). Die Eingabe „Auftr“ lässt „Gehe zu Aufträge“ übrig; `Enter` (Touch: Tippen) führt nach `/auftraege`, schließt die Palette, und der Navigationseintrag trägt `aria-current="page"`. Pfeiltasten bewegen die Markierung (`desktop`, `wide`). | Browser (End-to-End, alle fünf Projekte) |
| A3 | Keine Liste im Code: `CommandPalette` baut die Einträge nur aus `entries` (Prop von `AppShell`, gesammelt von `router.tsx`); kein Modul in `apps/web/src/shell/` enthält einen Pfad, Namespace oder Namen eines Features. Ein Test mit zwei erfundenen Einträgen zeigt genau diese zwei, sortiert nach `order`. | Test, Aufruf (`grep`) |
| A4 | „Gehe zu Auftrag“: Für Einträge mit `searchParam` zeigt die Palette bei nicht leerer Eingabe „<Bezeichnung> durchsuchen: „<Text>““; die Auswahl führt nach `<path>?<searchParam>=<Text>` (getrimmt, kodiert). Mit „Hochzeit“ führt sie nach `/auftraege?q=Hochzeit`, `orders-search` enthält „Hochzeit“ und jede Zeile enthält den Text in Titel, Kunde oder Ort. Ohne Eingabe gibt es den Eintrag nicht. | Browser (End-to-End, alle fünf Projekte), Test |
| A5 | Hilfe der Tastenkürzel: In `desktop` und `wide` öffnet `?` außerhalb eines Textfelds `ui-shortcut-help` mit je einer Zeile `ui-shortcut-item` für „Befehlspalette öffnen“ (`⌘K`/`Strg+K`), „Tastenkürzel anzeigen“ (`?`) und, nur auf `/auftraege`, „Aufträge durchsuchen“ (`/`). In allen fünf Projekten öffnet der Eintrag „Tastenkürzel anzeigen“ der Palette denselben Dialog. `?` in `orders-search` schreibt das Zeichen in das Feld und öffnet nichts. | Browser (End-to-End, alle fünf Projekte; Taste `?` in `desktop`, `wide`), Test |
| A6 | Auf `/auftraege` setzt `/` außerhalb eines Textfelds den Fokus in `orders-search`, ohne das Zeichen einzutragen (`desktop`, `wide`). In den Touch-Projekten prüft der Test stattdessen, dass Tippen auf `orders-search` die Tastatur-Eingabe annimmt (Fokus im Feld). | Browser (End-to-End, alle fünf Projekte) |
| A7 | Erlaubte Status: `nextStatuses(status)` liefert für `REQUESTED` `CONFIRMED`, `CANCELLED`; `CONFIRMED` `IN_PROGRESS`, `CANCELLED`; `IN_PROGRESS` `DELIVERED`, `CANCELLED`; `DELIVERED` `IN_PROGRESS`; `CANCELLED` `REQUESTED`. `primaryNextStatus(status)` liefert `CONFIRMED`, `IN_PROGRESS`, `DELIVERED` bzw. `undefined` für `DELIVERED` und `CANCELLED`. | Test (tabellarisch) |
| A8 | Statusmenü in allen fünf Geräteprojekten: Jede Karte und jede Zeile hat `orders-status-menu` mit dem Namen „Status ändern: <Titel>“; Klick bzw. Tippen öffnet `ui-menu` mit je einem `ui-menu-item` je erlaubtem Status aus A7 (Text des Status, `data-value` = Status), sonst keinem. Auswahl von „Bestätigt“ für einen Auftrag mit „Angefragt“ zeigt in dieser Zeile `orders-row-status` „Bestätigt“ innerhalb von 500 ms bei `network: { latencyMs: 1500 }`, also vor der Antwort, und die Meldung „„<Titel>“: Bestätigt“ mit `ui-toast-undo`. Nach dem Neuladen zeigt `/auftraege/<orderId>` den Status „Bestätigt“. Das Menü öffnet nie durch Hover: Mauszeiger über dem Knopf ohne Klick zeigt nach 500 ms kein `ui-menu` (`desktop`, `wide`). | Browser (End-to-End, alle fünf Projekte) |
| A9 | Menü mit der Tastatur (`desktop`, `wide`): `Tab` erreicht `orders-status-menu` nach `orders-row-link` derselben Zeile mit sichtbarem Fokus; `Enter` öffnet das Menü mit Fokus auf dem ersten `ui-menu-item`, Pfeiltasten wechseln, `Enter` wählt, `Escape` schließt ohne Änderung; danach liegt der Fokus wieder auf `orders-status-menu`. | Browser (End-to-End, `desktop`, `wide`) |
| A10 | Wisch-Aktion in `phone`, `tablet-portrait`, `tablet-landscape`: Eine Touch-Geste nach links über mindestens 40 % der Breite von `orders-card` bzw. `orders-row` eines Auftrags mit „Angefragt“ setzt „Bestätigt“ (wie A8, auch Meldung und Neuladen). Während der Geste verschiebt sich der Inhalt mit dem Finger und `orders-swipe-label` zeigt „Bestätigt“. Eine Geste unter der Schwelle setzt den Inhalt zurück, ohne Anfrage. Eine überwiegend senkrechte Geste scrollt `orders-scroll` und ändert nichts. Nach einer Wisch-Aktion öffnet sich die Detailansicht nicht. Aufträge mit „Geliefert“ oder „Storniert“ verschieben sich nicht. In `desktop` und `wide` prüft der Test stattdessen, dass Ziehen mit der Maus nach links keine Anfrage `PATCH` sendet und den Status nicht ändert; der Statuswechsel läuft dort über A8. | Browser (End-to-End, alle fünf Projekte) |
| A11 | Rückgängig in allen fünf Geräteprojekten: `ui-toast-undo` nach einem Statuswechsel zeigt sofort wieder den vorigen Status in der Zeile und sendet `PATCH` mit dem vorigen Status; nach dem Neuladen gilt der vorige Status. Rückgängig gilt auch für Statuswechsel, die A7 nicht anbietet (z. B. Geliefert → Bestätigt). | Browser (End-to-End, alle fünf Projekte), Test |
| A12 | Rückfall: Antwortet `PATCH` mit 503 `SERVICE_UNAVAILABLE` oder scheitert mit einem Netzwerkfehler, zeigt die Zeile wieder den vorigen Status und die Meldung „Der Status von „<Titel>“ wurde nicht geändert.“ ohne „Rückgängig“; ein früherer, erfolgreicher Statuswechsel eines anderen Auftrags bleibt sichtbar. Antwortet `PATCH` mit 404 `NOT_FOUND`, gilt dasselbe und die Liste liest neu. Statuswechsel laufen nacheinander (`scope: { id: 'orders' }`); nach dem letzten invalidiert die Liste `['orders']` (Liste, Detail und Widgets lesen neu). | Test |
| A13 | Gefilterte Liste: Mit `?status=REQUESTED` bleibt eine Zeile nach dem Wechsel auf „Bestätigt“ bis zur Antwort sichtbar und fehlt nach dem erneuten Lesen; `orders-total` zählt einen Auftrag weniger. | Browser (End-to-End, alle fünf Projekte), Test |
| A14 | Kein Hover: Kein Bedienelement ist nur über Hover erreichbar. Jede Regel mit `:hover` in einer CSS-Datei unter `apps/web/src/` setzt nur `color`, `background-color`, `border-color` oder `text-decoration`; keine Datei unter `apps/web/src/` außer Tests nutzt `onMouseEnter`, `onMouseOver`, `onPointerEnter` oder `onPointerOver`; `Menu` hat keine Untermenüs. | Test (`apps/web/src/ui/hover.test.ts`) |
| A15 | Bedienung: Bei `pointer: coarse` sind `shell-command-open`, `orders-status-menu`, jedes `ui-menu-item` und jedes `ui-command-item` mindestens 44 × 44 px, bei `pointer: fine` mindestens 24 × 24 px. `shell-command-open` ist mit `Tab` nach den Auswahlfeldern der Kopfzeile erreichbar, mit sichtbarem Fokus. Die Seite scrollt in keinem Projekt waagerecht, auch nicht mit offener Palette oder offenem Menü und nicht während einer Wisch-Geste. | Browser (End-to-End, alle fünf Projekte) |
| A16 | Texte: alle neuen Texte in `messages/de.json` und `en.json` von `shell`, `ui` und `orders`; mit Sprache Englisch zeigt die Palette „Go to Orders“ und das Menü „Confirmed“. `make lint` meldet keinen fehlenden und keinen unbenutzten Schlüssel. Neue `data-testid` beginnen mit `shell-`, `ui-` bzw. `orders-`. | Aufruf (`make lint`, `grep`), Browser (End-to-End) |
| A17 | Der Fall „replaces a page behind the last page with the last page“ in `OrdersScreen.test.tsx` wartet auf den Text in `orders-page-position` statt auf `router.state`; 50 Läufe hintereinander (`vitest --run --repeat 50` bzw. Schleife) sind grün. | Test, Aufruf |
| A18 | `project-rules/frontend.md` nennt: `formatTime` unter den Formatfunktionen; `sendForm` (`POST` mit `FormData`) unter den Schreibzugriffen; Unterverzeichnis eines Features mit Namespace `<feature>/<teil>` und Testid-Präfix `<feature>-<teil>-` (`orders/photos`, `orders-photos-`); Kalendertage und Wochen in der Zeitzone des Browsers, End-to-End in `Europe/Berlin`; die neuen UI-Teile, `searchParam`, Tastenkürzel nur über `apps/web/src/ui/shortcuts.ts`, keine Funktion nur über Hover, jede Wisch-Aktion auch über ein Menü. `docs/architecture/overview.md` nennt Befehlspalette und neue UI-Teile. | Aufruf (`grep`) |

## Contracts

Keine. `patchOrder` mit `OrderPatch` steht im Katalog aus Spec 0002; der Handler aus Spec 0006
bleibt unverändert und nimmt jeden Status an. Die Regeln aus A7 gelten nur in der Oberfläche.
Konsumenten: `apps/web` (diese Spec).

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 45, changed lines: 0
  medium  apps/web/e2e/command-palette.spec.ts  (apps/**)
  medium  apps/web/e2e/orders.spec.ts  (apps/**)
  medium  apps/web/e2e/shell.spec.ts  (apps/**)
  medium  apps/web/src/features/orders/messages/de.json  (apps/**)
  medium  apps/web/src/features/orders/messages/en.json  (apps/**)
  medium  apps/web/src/features/orders/OrderCards.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderCards.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrdersScreen.test.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrdersScreen.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderStatusMenu.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderStatusMenu.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderTable.module.css  (apps/**)
  medium  apps/web/src/features/orders/OrderTable.tsx  (apps/**)
  medium  apps/web/src/features/orders/OrderToolbar.tsx  (apps/**)
  medium  apps/web/src/features/orders/route.tsx  (apps/**)
  medium  apps/web/src/features/orders/statusTransitions.test.ts  (apps/**)
  medium  apps/web/src/features/orders/statusTransitions.ts  (apps/**)
  medium  apps/web/src/features/orders/swipeGesture.test.ts  (apps/**)
  medium  apps/web/src/features/orders/swipeGesture.ts  (apps/**)
  medium  apps/web/src/features/orders/useOrderStatus.ts  (apps/**)
  medium  apps/web/src/features/orders/useSwipeAction.ts  (apps/**)
  medium  apps/web/src/shell/AppShell.module.css  (apps/**)
  medium  apps/web/src/shell/AppShell.test.tsx  (apps/**)
  medium  apps/web/src/shell/AppShell.tsx  (apps/**)
  medium  apps/web/src/shell/CommandPalette.test.tsx  (apps/**)
  medium  apps/web/src/shell/CommandPalette.tsx  (apps/**)
  medium  apps/web/src/shell/messages/de.json  (apps/**)
  medium  apps/web/src/shell/messages/en.json  (apps/**)
  medium  apps/web/src/shell/navigation.ts  (apps/**)
  medium  apps/web/src/ui/CommandDialog.module.css  (apps/**)
  medium  apps/web/src/ui/CommandDialog.test.tsx  (apps/**)
  medium  apps/web/src/ui/CommandDialog.tsx  (apps/**)
  medium  apps/web/src/ui/hover.test.ts  (apps/**)
  medium  apps/web/src/ui/Menu.module.css  (apps/**)
  medium  apps/web/src/ui/Menu.test.tsx  (apps/**)
  medium  apps/web/src/ui/Menu.tsx  (apps/**)
  medium  apps/web/src/ui/messages/de.json  (apps/**)
  medium  apps/web/src/ui/messages/en.json  (apps/**)
  medium  apps/web/src/ui/ShortcutHelp.module.css  (apps/**)
  medium  apps/web/src/ui/ShortcutHelp.test.tsx  (apps/**)
  medium  apps/web/src/ui/ShortcutHelp.tsx  (apps/**)
  medium  apps/web/src/ui/shortcuts.ts  (apps/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/specs/0012-eingabearten.md  (docs/**)
  medium  project-rules/frontend.md  (project-rules/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein `contracts/**`,
keine Datei unter `harness/`, keine Änderung an Mock-API oder Schema. Die Einstufung mit
`--files-from` prüft keine Schlüsselwörter; die geplanten Zeilen brauchen keines aus `keywords` in
`harness/risk-matrix.yml`. Achtung beim Bau: `project-rules/frontend.md` und
`docs/architecture/overview.md` nennen die Datei der Design-Variablen nicht neu mit Namen und
schreiben „Design-Variablen“ statt des englischen Worts; lange Titel im Menü und in der Palette
nutzen `overflow-wrap: anywhere` bzw. `text-overflow: ellipsis`, keine Klasse mit dem Namen des
Schlüsselworts zum Kürzen; Playwright-Aufrufe nutzen `locator.evaluate` statt der Kurzform mit Dollarzeichen. Taucht
doch ein Schlüsselwort auf, steigt die Stufe auf high; `/implement` hält dann an. Der Text der
Suche aus der Palette geht nur über `URLSearchParams` in die URL; Titel erscheinen nur als
Textknoten in React.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Spec bestehenden Entscheidungen folgt. Bedingung 1 (high) nicht
erfüllt. Bedingung 2: keine neue Abhängigkeit; `@ui-sdk/react/menu`, `/command`, `/shortcuts`
gehören zum installierten UI SDK (ADR 0007), die Wisch-Geste ist eigener Code mit Pointer
Events, keine Gesten-Bibliothek (A1.7 bleibt). Bedingung 3: kein Vertrag. Bedingung 4: Die
Befehlspalette liest wie die Navigation die Einträge aus `route.tsx` (bestehendes Muster aus
Spec 0001, `project-rules/frontend.md`); `searchParam` ist ein optionales Feld derselben
Schnittstelle, die Import-Richtung (`features` → nur Typ `NavigationEntry` aus `shell`) bleibt.
Statusregeln nur im Client, API unverändert: entspricht der beantworteten Frage aus Spec 0006
(„Regeln mit 0012“), siehe Offene Frage 1. Bedingung 5: keine Abweichung; Optimistic Update,
Rückfall je Änderung und Invalidierung nach ADR 0006 und `project-rules/frontend.md`; neue
UI-Teile in `apps/web/src/ui/` nach ADR 0007; `useSwipeAction` und `swipeGesture` bleiben im
Feature, weil nur die Auftragsliste sie nutzt (A1.3). Die neue Prüfung `hover.test.ts` macht die
Regel „keine Funktion nur über Hover“ aus `docs/roadmap.md` prüfbar (`project-rules/README.md`,
Entscheidung 0014).

## Umsetzung

Entscheidungen:

- Statusregeln nur im Client (A7), API und Vertrag unverändert: jeder Status bleibt über `PATCH` erlaubt, keine 409; „Rückgängig“ setzt den vorigen Status auch außerhalb der Regeln.
- Befehlspalette ohne Liste der Features: Einträge aus `entries` von `AppShell`; „Gehe zu Auftrag“ über das neue optionale Feld `searchParam` von `NavigationEntry` (Orders: `q`), keine Anfrage an die API aus der Shell.
- Neue UI-Teile in `apps/web/src/ui/`: `Menu` (ohne Untermenüs), `CommandDialog`, `ShortcutHelp`, `shortcuts.ts` als Hüllen um das installierte UI SDK; keine neue Abhängigkeit.
- Wisch-Aktion als eigener Code mit Pointer Events im Feature (`swipeGesture.ts`, `useSwipeAction.ts`), nur bei `pointer: coarse` und `pointerType` `touch`; nur nach links, Schwelle 40 % der Breite, nur Hauptfolgestatus; jede Aktion auch im Menü.
- Wettlauf in `OrdersScreen.test.tsx` liegt im Test (siehe Schritt 7); Code von `OrdersScreen` bleibt.

Dateien:

- `apps/web/src/ui/Menu.tsx`: neu, `Menu({ triggerLabel, triggerContent, triggerTestId, items, onSelect })` um `@ui-sdk/react/menu`; Items mit `value`, `label`; `data-testid` `ui-menu`, `ui-menu-item`; kein Öffnen über Hover, keine Untermenüs
- `apps/web/src/ui/Menu.module.css`: neu, Größen aus `var(--size-target)`, Farben aus Variablen
- `apps/web/src/ui/Menu.test.tsx`: neu, öffnet per Klick und Tastatur, wählt, schließt mit `Escape`, Fokus zurück
- `apps/web/src/ui/CommandDialog.tsx`: neu, Dialog mit `Command` des UI SDK: `trigger`, `triggerTestId`, `shortcut`, `inputLabel`, `emptyText`, `items` (`value`, `label`, `keywords`, `onSelect`), `open`, `onOpenChange`, `onQueryChange`; `data-testid` `ui-command`, `ui-command-input`, `ui-command-item`, Schließen `ui-dialog-close`
- `apps/web/src/ui/CommandDialog.module.css`: neu
- `apps/web/src/ui/CommandDialog.test.tsx`: neu
- `apps/web/src/ui/ShortcutHelp.tsx`: neu, Dialog ohne Auslöser mit den Zeilen aus `shortcuts.list()` (`hint`, `description`); `data-testid` `ui-shortcut-help`, `ui-shortcut-item`
- `apps/web/src/ui/ShortcutHelp.module.css`: neu
- `apps/web/src/ui/ShortcutHelp.test.tsx`: neu
- `apps/web/src/ui/shortcuts.ts`: neu, gibt `useShortcut` und `useShortcutHint` aus `@ui-sdk/react/shortcuts` weiter
- `apps/web/src/ui/hover.test.ts`: neu, prüft A14 über alle CSS- und TSX-Dateien unter `apps/web/src/`
- `apps/web/src/ui/messages/de.json`: ändern, Titel und Leertext von `ShortcutHelp`
- `apps/web/src/ui/messages/en.json`: ändern, dasselbe auf Englisch
- `apps/web/src/shell/navigation.ts`: ändern, optionales Feld `searchParam?: string`
- `apps/web/src/shell/AppShell.tsx`: ändern, `CommandPalette` in der Kopfzeile, `ShortcutHelp` mit Zustand `open`, Tastenkürzel `?`
- `apps/web/src/shell/AppShell.module.css`: ändern, Anordnung des Knopfs in der Kopfzeile ohne waagerechtes Scrollen
- `apps/web/src/shell/AppShell.test.tsx`: ändern, öffnet die Hilfe mit `?`, nicht in einem Textfeld
- `apps/web/src/shell/CommandPalette.tsx`: neu, Einträge aus `entries` (sortiert nach `order`), Suche über `searchParam`, „Tastenkürzel anzeigen“; `navigate` aus React Router
- `apps/web/src/shell/CommandPalette.test.tsx`: neu, mit erfundenen Einträgen
- `apps/web/src/shell/messages/de.json`: ändern, Palette und Tastenkürzel
- `apps/web/src/shell/messages/en.json`: ändern, dasselbe auf Englisch
- `apps/web/src/features/orders/route.tsx`: ändern, `searchParam: 'q'`
- `apps/web/src/features/orders/statusTransitions.ts`: neu, `nextStatuses`, `primaryNextStatus`
- `apps/web/src/features/orders/statusTransitions.test.ts`: neu, Tabelle je Status
- `apps/web/src/features/orders/swipeGesture.ts`: neu, reine Funktionen: Richtung nach 10 px festlegen (waagerecht nur bei `|dx| > |dy|`), Versatz begrenzen (nur nach links, höchstens Breite), Ergebnis `commit` ab 40 % der Breite, sonst `cancel`
- `apps/web/src/features/orders/swipeGesture.test.ts`: neu, Tabelle
- `apps/web/src/features/orders/useSwipeAction.ts`: neu, Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `setPointerCapture`), Versatz als CSS-Variable `--orders-swipe-offset`, unterdrückt den folgenden `click` nach einer Geste
- `apps/web/src/features/orders/useOrderStatus.ts`: neu, Mutation `changeStatus({ order, status, previous })` mit `sendJson(..., { method: 'PATCH', body: { status } })`, `mutationKey: ['orders']`, `scope: { id: 'orders' }`, Optimistic Update in allen `['orders', 'list']` und `['orders', 'detail', id]`, Rückfall je Änderung, Meldungen, Invalidierung nach der letzten Mutation
- `apps/web/src/features/orders/OrderStatusMenu.tsx`: neu, Knopf `orders-status-menu` mit `Menu` aus `ui/`, Items aus `nextStatuses`
- `apps/web/src/features/orders/OrderStatusMenu.module.css`: neu
- `apps/web/src/features/orders/OrderCards.tsx`: ändern, `OrderStatusMenu` je Karte, Wisch-Aktion, `orders-swipe-label`
- `apps/web/src/features/orders/OrderCards.module.css`: ändern, Versatz, `touch-action: pan-y`, Fläche der Aktion
- `apps/web/src/features/orders/OrderTable.tsx`: ändern, `OrderStatusMenu` in der Zelle Status, Wisch-Aktion je Zeile (Zellen verschieben sich über die CSS-Variable, `role="row"` behält nur Zellen als Kinder; die Fläche der Aktion ist `aria-hidden`)
- `apps/web/src/features/orders/OrderTable.module.css`: ändern
- `apps/web/src/features/orders/OrdersScreen.tsx`: ändern, `useOrderStatus` einmal je Bildschirm, `onStatusChange` und `isTouch` (`useMediaQuery('(pointer: coarse)')`) an Karten und Tabelle
- `apps/web/src/features/orders/OrdersScreen.test.tsx`: ändern, Fall aus A17 und neue Fälle zu A8, A11 bis A13
- `apps/web/src/features/orders/OrderToolbar.tsx`: ändern, Tastenkürzel `/` mit Fokus auf `orders-search`
- `apps/web/src/features/orders/messages/de.json`: ändern, Menü, Meldungen, Wisch-Aktion, Beschreibung des Tastenkürzels
- `apps/web/src/features/orders/messages/en.json`: ändern, dasselbe auf Englisch
- `apps/web/e2e/orders.spec.ts`: ändern, A6, A8 bis A11, A13, A15 (Teil Aufträge), A16
- `apps/web/e2e/shell.spec.ts`: ändern, `shell-command-open` in den Fällen „minimum target size“ und „reaches every control of the shell with the keyboard“
- `apps/web/e2e/command-palette.spec.ts`: neu, A1, A2, A4, A5, A15 (Teil Palette)
- `project-rules/frontend.md`: ändern, A18
- `docs/architecture/overview.md`: ändern, Zeilen `shell` und `ui` der Tabelle Modulgrenzen
- `docs/specs/0012-eingabearten.md`: neu

Testids: `shell-command-open`; `ui-command`, `ui-command-input`, `ui-command-item`,
`ui-shortcut-help`, `ui-shortcut-item`, `ui-menu`, `ui-menu-item`; `orders-status-menu`,
`orders-swipe-label`. Ein `ui-command-item` trägt `data-value`, ein `ui-menu-item` trägt
`data-value` (Status). Eine Zeile mit offener Änderung trägt `aria-busy="true"`.

Schritte:

1. `statusTransitions.ts` und `swipeGesture.ts` mit Tabellen-Tests (A7, Teile von A10).
2. UI-Teile: `shortcuts.ts`, `Menu`, `CommandDialog`, `ShortcutHelp` mit Tests; `Menu` setzt
   kein `openOnHover` und bietet keine Untermenüs an. `hover.test.ts` (A14) zuerst rot gegen
   eine Test-Fixture im Test selbst, dann grün gegen `apps/web/src/`.
3. Shell: `searchParam` in `navigation.ts`; `CommandPalette` mit `CommandDialog`
   (`shortcut="mod+k"`, `allowInInput`), Einträge: je Eintrag `go:<path>`, bei Eingabe und
   `searchParam` `search:<path>` (beim Filtern immer sichtbar, Text aus `onQueryChange`),
   `shortcuts`; Auswahl schließt die Palette und ruft `navigate`. `AppShell`: `useShortcut('?')`
   öffnet `ShortcutHelp`; der Palette-Eintrag öffnet denselben Zustand nach dem Schließen der
   Palette. Tests mit zwei erfundenen Einträgen (A3, A4), `grep` ohne Feature-Namen.
4. `route.tsx` der Aufträge: `searchParam: 'q'`. `OrderToolbar`: `useShortcut('/', …)` mit
   Beschreibung aus `orders`, nur solange der Bildschirm gezeigt ist.
5. `useOrderStatus.ts`: `onMutate` mit `cancelQueries({ queryKey: ['orders'] })`, Status im
   Cache setzen (alle Listen über `setQueriesData`, Detail), vorigen Status als Kontext;
   `onSuccess`: `showToast({ title, undo })`, `undo` ruft dieselbe Mutation mit dem vorigen
   Status ohne neue Meldung mit „Rückgängig“; `onError`: nur diese Änderung zurück, Meldung;
   `onSettled`: `invalidateQueries({ queryKey: ['orders'] })`, wenn keine weitere Mutation mit
   `mutationKey: ['orders']` läuft (wie `useNotes.ts`).
6. `OrderStatusMenu`, Karten und Tabelle: Menü je Auftrag; Wisch-Aktion nur mit
   `primaryNextStatus` und `isTouch`; nach `commit` springt der Inhalt zurück
   (`var(--motion-duration)`), der Status kommt aus dem Cache. Tests in `OrdersScreen.test.tsx`.
7. Wettlauf A17: Der Test liest `router.state.location` sofort nach `setSearchParams`; React
   Router 8 rendert die neue Location in `startTransition`, das DOM zeigt also noch
   „Seite 99 von 10“, und `findByTestId` gibt das vorhandene Element sofort zurück. Neu:
   `await waitFor(() => expect(screen.getByTestId('orders-page-position').textContent).toBe('Seite 10 von 10'))`,
   danach Prüfung von `page` und `historyAction`. Lauf 50 mal.
8. End-to-End: `command-palette.spec.ts`, `orders.spec.ts`, `shell.spec.ts` (A1, A2, A4 bis
   A6, A8 bis A11, A13, A15, A16). Touch über `locator.tap()`; Wischen über
   `page.context().newCDPSession(page)` und `Input.dispatchTouchEvent` (`touchStart`, mehrere
   `touchMove`, `touchEnd`) wie in `dashboard.spec.ts`; Tastenkürzel mit `ControlOrMeta+k`;
   „vor der Antwort“ mit `toBeVisible({ timeout: 500 })` bei `latencyMs: 1500`; Anfragen über
   `page.waitForRequest` bzw. Zählen von `PATCH` mit `page.on('request')`.
9. `project-rules/frontend.md` und `docs/architecture/overview.md` (A18); `make check`,
   `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/e2e/command-palette.spec.ts`: opens the command palette with the button and closes it with escape; opens the command palette with the keyboard shortcut (`desktop`, `wide`) |
| A2 | `apps/web/e2e/command-palette.spec.ts`: lists every navigation entry and goes to the orders; `apps/web/src/ui/CommandDialog.test.tsx`: filters the items by the input and runs the chosen item |
| A3 | `apps/web/src/shell/CommandPalette.test.tsx`: lists exactly the navigation entries it receives in their order; Aufruf: `grep -rE "auftraege\|orders\|dashboard\|briefing\|gallery" apps/web/src/shell --include=*.tsx --include=*.ts` ohne Treffer außerhalb von Tests |
| A4 | `apps/web/e2e/command-palette.spec.ts`: searches the orders from the command palette; `apps/web/src/shell/CommandPalette.test.tsx`: offers a search only for entries with a search parameter and a text |
| A5 | `apps/web/e2e/command-palette.spec.ts`: shows the shortcut help with the question mark key; opens the shortcut help from the command palette; types a question mark into a text field; `apps/web/src/ui/ShortcutHelp.test.tsx`: lists the registered shortcuts; `apps/web/src/shell/AppShell.test.tsx`: opens the shortcut help with the question mark key |
| A6 | `apps/web/e2e/orders.spec.ts`: focuses the search with the slash key (Touch: focuses the search with a tap) |
| A7 | `apps/web/src/features/orders/statusTransitions.test.ts`: offers the next statuses of each status (Tabelle); names the main next status of each status (Tabelle) |
| A8 | `apps/web/e2e/orders.spec.ts`: changes the status with the menu before the server answers; does not open the status menu on hover (`desktop`, `wide`); `apps/web/src/features/orders/OrdersScreen.test.tsx`: offers only the next statuses in the status menu; `apps/web/src/ui/Menu.test.tsx`: opens with a click and runs the chosen item |
| A9 | `apps/web/e2e/orders.spec.ts`: changes the status with the keyboard; `apps/web/src/ui/Menu.test.tsx`: moves through the items with the arrow keys and closes with escape |
| A10 | `apps/web/e2e/orders.spec.ts`: changes the status with a swipe (Touch); cancels a short swipe; scrolls the list with a vertical swipe; ignores a drag with the mouse (`desktop`, `wide`); `apps/web/src/features/orders/swipeGesture.test.ts`: locks the direction and commits beyond the threshold (Tabelle) |
| A11 | `apps/web/e2e/orders.spec.ts`: restores the previous status with undo; `apps/web/src/features/orders/OrdersScreen.test.tsx`: sends the previous status on undo |
| A12 | `apps/web/src/features/orders/OrdersScreen.test.tsx`: restores the status when the change fails (503 und Netzwerkfehler, Tabelle); keeps an earlier successful change of another order; reads the list again after a not found answer; sends status changes in order and reads the list again after the last |
| A13 | `apps/web/e2e/orders.spec.ts`: removes a changed order from a list filtered by status; `apps/web/src/features/orders/OrdersScreen.test.tsx`: keeps the changed row until the list is read again |
| A14 | `apps/web/src/ui/hover.test.ts`: uses hover only for colour and decoration; uses no pointer enter handlers |
| A15 | `apps/web/e2e/command-palette.spec.ts`: sizes the palette controls for the pointer of the device; `apps/web/e2e/orders.spec.ts`: sizes the status menu for the pointer of the device; does not scroll the page horizontally during a swipe; `apps/web/e2e/shell.spec.ts`: gives every control of the shell the minimum target size; reaches every control of the shell with the keyboard (beide mit `shell-command-open`) |
| A16 | Aufruf: `make lint`; `grep` der `data-testid` in `shell/`, `ui/`, `features/orders/`; `apps/web/e2e/command-palette.spec.ts`: shows the command palette in english; `apps/web/e2e/orders.spec.ts`: shows the status menu in english |
| A17 | `apps/web/src/features/orders/OrdersScreen.test.tsx`: replaces a page behind the last page with the last page; Aufruf: `pnpm --filter @studio-cockpit/web exec vitest run src/features/orders/OrdersScreen.test.tsx -t "behind the last page"` 50 mal in einer Schleife |
| A18 | Aufruf: `grep -E "formatTime\|sendForm\|orders/photos\|orders-photos-\|Europe/Berlin\|searchParam\|shortcuts.ts\|Hover" project-rules/frontend.md`; `grep -E "CommandDialog\|Menu" docs/architecture/overview.md` |

Testdaten-Zustände: Vitest: `fresh` aus `apps/web/src/test/setup.ts`, Beispieldaten mit
`applyTestState('example-data', { now })` und festem `NOW` wie im vorhandenen
`OrdersScreen.test.tsx`; Fehler in A12 über `server.use(...)` mit 503 `SERVICE_UNAVAILABLE`,
404 `NOT_FOUND` bzw. `HttpResponse.error()`; Aufträge mit bestimmtem Status über den Filter
`?status=…` der Beispieldaten, nie von Hand. End-to-End: neuer Browser-Kontext je Test mit
`example-data` (Standard der Fixture); Auftrag mit „Angefragt“ über `/auftraege?status=REQUESTED`
(erste Zeile, Id aus `data-order-link`), mit „Geliefert“ über `?status=DELIVERED`;
`network: { latencyMs: 1500 }` für A8 über `apps/web/e2e/fixtures.ts` (unverändert). Kein neuer
Testdaten-Zustand.
Contracts zu erzeugen: keine.

Audit „keine Funktion nur über Hover“ (Stand `69989d8`): Regeln mit `:hover` gibt es in
`ui/Button.module.css`, `ui/Dialog.module.css`, `ui/Drawer.module.css`,
`shell/Navigation.module.css`, `features/orders/OrderToolbar.module.css`,
`features/orders/OrderTable.module.css`, `features/widgets/upcoming-orders/…`,
`features/widgets/this-week/…`; alle ändern nur Farbe, Rahmenfarbe oder Unterstreichung. Kein
Element wird über Hover sichtbar, kein Handler für Pointer-Eintritt, kein `title` als einziger
Text. Es gibt nichts zu korrigieren; `hover.test.ts` hält den Stand fest.

## Offene Fragen

- [x] Statusübergänge: Spec 0006 hat die Regeln an 0012 verwiesen („dann mit Änderung des
  Vertrags“). Optionen: (a) Regeln nur im Client wie A7, API nimmt jeden Status an; (b) Regeln
  auch in der Mock-API mit 409 `CONFLICT`, dann Änderung an `packages/schema`, `contracts/` und
  `packages/mock-api/src/orders/` (in dieser Welle gesperrt, „Rückgängig“ bräuchte eine
  Ausnahme). Empfehlung: (a); die Tabelle in A7 ist die Regel der Oberfläche; (b) als eigene Spec,
  wenn ein echtes Backend kommt. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Tabelle A7: Geliefert → In Arbeit und Storniert → Angefragt als Korrekturen im Menü, ohne
  Wisch-Aktion. Empfehlung: so lassen; ohne sie hätte ein Auftrag mit Geliefert ein leeres Menü. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] „Gehe zu Auftrag“: über die Suche der Liste (`searchParam`, A4) statt einer Liste von
  Aufträgen in der Palette. Eine Trefferliste in der Palette bräuchte Anfragen an
  `/api/orders` aus der Shell, also Wissen über ein Feature (gegen die Import-Richtung) oder ein
  neues Feld mit einer Suchfunktion je Navigationseintrag. Empfehlung: `searchParam`. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Der Knopf `shell-command-open` steht auch auf Phone und Tablet (Tippen statt Tastenkürzel),
  damit keine Funktion nur über die Tastatur erreichbar ist. Empfehlung: so lassen. → Wie empfohlen. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `command-palette.spec.ts`, geänderte `orders.spec.ts` und `shell.spec.ts`
  und alle übrigen Specs auf allen fünf Geräteprojekten, besonders `gallery.spec.ts`
  (Meldung und Kopfzeile) und die Specs mit `Tab`-Folgen)
- betroffene Tests: `apps/web/src/ui/*.test.ts(x)`, `apps/web/src/shell/*.test.ts(x)`,
  `apps/web/src/features/orders/*.test.ts(x)`, `apps/web/src/app/router.test.tsx`
  (unverändert grün)
- Aufrufe: `make lint`, `grep` zu A3, A16, A18; Schleife zu A17
- Browser: Kopfzeile und Befehlspalette auf jeder Seite, Bildschirm „Aufträge“ (`/auftraege`)
  mit Menü, Wisch-Aktion und „Rückgängig“ über `make e2e`; im Vorschau-Deploy auf Phone einen
  Status per Wischen ändern und zurücknehmen, am Desktop `⌘K`/`Strg+K`, `?` und `/` ausprobieren

---
id: "0010"
title: Widget „Notizen“
status: done
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: "#15"
note: A19 nicht prüfbar (Größe von widget-notes-retry im Browser), Issue #16
---

# Widget „Notizen“

## Ziel

Die Fotografin hält kurze Notizen direkt im Dashboard fest: anlegen, an Ort und Stelle ändern und
entfernen, ohne Wartezeit und ohne Bestätigungsdialog. Diese Spec legt die Handler für Notizen in
der Mock-API an und baut das Widget „Notizen“ mit Optimistic Updates, Rückfall bei Fehlern aus dem
Netzwerk-Simulator und „Rückgängig“ in der Meldung nach dem Entfernen. Gelöst ist es, wenn die
Karte „Notizen“ im Dashboard auf allen fünf Geräteprojekten die Notizen zeigt, jede Änderung
sofort sichtbar ist und ein Neuladen übersteht, und eine Änderung, die an einer über die Karte
„Netzwerk-Simulator“ eingestellten Fehlerquote oder an „offline“ scheitert, den vorigen Stand mit
Meldung wiederherstellt.

## Scope

### Enthalten

- Mock-API `packages/mock-api/src/notes/`: `GET /api/notes` (`listNotes`, `NoteListQuery` mit
  `sort` `CREATED_AT` oder `UPDATED_AT`, Antwort `Page<Note>`), `PUT /api/notes/{noteId}`
  (`putNote`, `NoteInput`, 201 `Created` beim Anlegen, 204 beim Ändern) und
  `DELETE /api/notes/{noteId}` (`deleteNote`, 204, 404) nach dem Katalog aus Spec 0002. Jeder
  Resolver mit `withProblemDetails`, Eingaben mit `safeParse(input, { reportInput: true })`,
  Fehler mit `validationProblem`; je Anfrage eine Transaktion auf dem Store `notes`.
- Gemeinsames Modul für Ids: `createWidgetId` aus
  `apps/web/src/features/dashboard/widgetId.ts` zieht als `createId` nach
  `apps/web/src/api/id.ts` (A1.3, Entscheidung aus Spec 0008, Offene Frage 2); das Dashboard
  importiert von dort.
- Widget `apps/web/src/features/widgets/notes/`: `widget.tsx` mit `type: 'NOTES'` und
  `component` (`React.lazy`, eigener Chunk); Liste der Notizen, neueste zuerst; Feld „Neue Notiz“
  mit „Hinzufügen“; Ändern an Ort und Stelle („Bearbeiten“, Textfeld, „Speichern“,
  „Abbrechen“); „Entfernen“ mit Meldung und „Rückgängig“; Zeichenzähler und Grenze 500 Zeichen
  (`NOTE_TEXT_MAX`); Lade-, Leer- und Fehlerzustand.
- Optimistic Update für Anlegen, Ändern und Entfernen: Der Cache zeigt die Änderung vor der
  Antwort; bei einem Fehler (503 `SERVICE_UNAVAILABLE` oder Netzwerkfehler des Simulators) nimmt
  das Widget nur diese Änderung zurück und zeigt eine Meldung; Schreibzugriffe laufen nacheinander
  (`scope`), nach dem letzten liest das Widget die Liste neu (A7.2).
- Container Queries (`@container` gegen die Widget-Karte), Bedienung per Maus, Touch und
  Tastatur, Mindestgrößen der Bedienelemente, Texte in `messages/de.json` und `en.json`.
- End-to-End-Spec `apps/web/e2e/widget-notes.spec.ts` auf allen fünf Geräteprojekten, auch für
  den Rückfall: Fehlerquote 100 % und „offline“ nach dem Laden über die Karte
  „Netzwerk-Simulator“ (Spec 0016, ADR 0012).
- `project-rules/frontend.md` und `docs/architecture/overview.md` nennen `createId` in
  `apps/web/src/api/id.ts`.

### Nicht enthalten

- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Version bleibt 2), an
  `package.json` und `pnpm-lock.yaml`, an `apps/web/src/main.tsx`, `apps/web/src/ui/`,
  `apps/web/src/api/demoContext.tsx`, `apps/web/e2e/fixtures.ts`, `apps/web/e2e/dashboard.spec.ts`,
  `packages/mock-api/src/seed/`, `project-rules/testing.md`, `project-rules/backend.md` und
  `docs/roadmap.md`; an `apps/web/src/features/widgets/network-simulator/` (Spec 0016, fertig).
- Dateien der Specs derselben Welle: 0009 (`apps/web/src/features/widgets/upcoming-orders/`,
  `apps/web/src/features/widgets/this-week/`, `apps/web/src/i18n/format.ts`) und 0011
  (`packages/mock-api/src/uploads/`, `apps/web/src/features/uploads/`,
  `apps/web/src/features/orders/`, `packages/mock-api/src/orders/`).
- Blättern im Widget: Es zeigt die 100 neuesten Notizen (`pageSize` 100, Höchstwert von
  `ListQuery`) und darüber einen Hinweis mit der Gesamtzahl.
- Suche, Sortierwahl, Formatierung (Markdown, Links) und Anheften von Notizen.
- Größe der Karte: Breite und Höhe bleiben die Standardgröße der Geräteklasse (Spec 0008); der
  Inhalt scrollt in der Karte.
- Abgleich zwischen Tabs: Ein zweiter Tab zeigt Änderungen nach dem nächsten Lesen der Liste.

## Begriffe

Das Glossar ist noch leer. Notiz wie in Spec 0002, Widget und Dashboard-Layout wie in Spec 0008,
Netzwerk-Simulator und Fehlerquote wie in Spec 0005. Neu, mit /domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Notiz | Kurzer Text der Fotografin im Widget „Notizen“, 1 bis 500 Zeichen nach dem Trimmen (`Note`). Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Optimistic Update | Der Query-Cache zeigt eine Änderung, bevor die Antwort der API da ist |
| Rückfall | Nach einer gescheiterten Änderung setzt das Widget genau diese Änderung im Cache zurück (Gegenoperation), zeigt eine Meldung und liest die Liste neu |
| Rückgängig | Knopf in der Meldung nach dem Entfernen; legt die Notiz mit derselben Id und demselben Text wieder an |
| Bearbeitungsmodus | Eine Notiz zeigt statt ihres Texts ein Textfeld mit „Speichern“ und „Abbrechen“ |
| Client-Id | UUIDv7, die der Client vor `PUT` erzeugt (`createId`, Spec 0002, A4.2) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Auf `example-data` antwortet `GET /api/notes` ohne Parameter 200 mit `page` 1, `pageSize` 25, `totalItems` 5, `totalPages` 1, angenommen von `Page(Note)`, die Einträge nach `createdAt` aufsteigend. `direction=DESC` kehrt die Reihenfolge um; `sort=UPDATED_AT` sortiert nach `updatedAt`; bei Gleichstand entscheidet die Id aufsteigend. `page=2&pageSize=2` liefert die Einträge 3 und 4; eine Seite hinter `totalPages` antwortet 200 mit `items` leer und `totalItems` 5. | Test |
| A2 | `GET /api/notes` antwortet 400 `VALIDATION_FAILED` als `application/problem+json`, angenommen von `Problem`, mit `invalidParams` bei `page=0` (`page`, `TOO_SMALL`), `pageSize=101` (`pageSize`, `TOO_LARGE`), `sort=TEXT` (`sort`, `INVALID_VALUE`), `direction=UP` (`direction`, `INVALID_VALUE`). | Test |
| A3 | `PUT /api/notes/{noteId}` mit neuer UUIDv7 und `{ "text": "  Akkus laden  " }` antwortet 201 mit `{ "id": <noteId> }`, angenommen von `Created`; das folgende `GET` enthält die Notiz mit `text` „Akkus laden“, `createdAt` gleich `updatedAt`, nicht vor dem Beginn der Anfrage. Ein zweites `PUT` mit anderem Text antwortet 204 ohne Körper, `createdAt` bleibt, `updatedAt` ist später. Ein `PUT` mit demselben Text antwortet 204 und ändert nichts, auch nicht `updatedAt`. | Test |
| A4 | `PUT` antwortet 400 `VALIDATION_FAILED` mit `invalidParams` und lässt den Store unverändert bei: Körper, der kein JSON ist (`$`, `REQUIRED`), `{}` (`text`, `REQUIRED`), `text` nur aus Leerzeichen (`text`, `TOO_SHORT`), `text` mit 501 Zeichen (`text`, `TOO_LONG`), unbekanntem Feld (`INVALID_VALUE`), `noteId` `abc` und `noteId` als UUIDv4 (`noteId`, `INVALID_FORMAT`). `text` mit genau 500 Zeichen antwortet 201. | Test |
| A5 | `DELETE /api/notes/{noteId}` antwortet 204 ohne Körper; das folgende `GET` enthält die Notiz nicht, die anderen Notizen sind unverändert. Ein zweites `DELETE` derselben Id, eine unbekannte UUIDv7 und `abc` antworten 404 `NOT_FOUND` als Problem Details. | Test |
| A6 | Jeder Resolver in `packages/mock-api/src/notes/handlers.ts` ist mit `withProblemDetails` umhüllt und prüft Pfad, Query und Körper mit `safeParse(…, { reportInput: true })` vor dem ersten Datenbankzugriff; die Handler sind über `import.meta.glob` in `packages/mock-api/src/index.ts` registriert (vorhandener Test der Registrierung). | Aufruf (`grep`), Test |
| A7 | `createId(now, random)` liegt in `apps/web/src/api/id.ts`, liefert eine Id, die `Id` annimmt, mit den 48 Bit von `now` am Anfang, und für einen späteren `now` eine größere. `apps/web/src/features/dashboard/widgetId.ts` und `widgetId.test.ts` gibt es nicht mehr; keine Datei unter `apps/web/src/` enthält `createWidgetId`. Der Dialog „Widget hinzufügen“ legt Widgets weiter mit einer UUIDv7 an (vorhandene Tests von Spec 0008 grün). | Test, Aufruf (`grep`) |
| A8 | `apps/web/src/features/widgets/notes/widget.tsx` exportiert `widget` mit `type` `NOTES` und `component` als `React.lazy`; die Registry nimmt es an (vorhandener Test `widgetRegistry.test.ts`), und kein Modul des Widgets importiert aus `features/dashboard/`. Der Build legt den Inhalt des Widgets in einen eigenen Chunk. | Test, Aufruf (`grep`, `make typecheck`) |
| A9 | Bildschirm `/dashboard` in allen fünf Geräteprojekten mit `example-data`: Die Karte `dashboard-widget-notes` zeigt `widget-notes-panel` mit dem Feld `widget-notes-new-text` (Beschriftung „Neue Notiz“), dem Knopf `widget-notes-add` („Hinzufügen“) und `widget-notes-list` mit fünf `widget-notes-item`, deren Texte die fünf Notizen der Beispieldaten sind; keine Karte zeigt `dashboard-widget-error`. | Browser (End-to-End, `/verify`) |
| A10 | Reihenfolge und Hinweis: Das Widget liest `GET /api/notes?sort=CREATED_AT&direction=DESC&pageSize=100` mit dem Query-Schlüssel `['notes', { sort, direction, pageSize }]` und zeigt die Notizen in dieser Reihenfolge, neueste zuerst. Bei mehr als 100 Notizen zeigt `widget-notes-more` „100 von 101 Notizen“; bei höchstens 100 gibt es `widget-notes-more` nicht. | Test |
| A11 | Anlegen in allen fünf Geräteprojekten mit `network: { latencyMs: 1500 }`: Text in `widget-notes-new-text`, dann `Enter` (in `phone`, `tablet-portrait`, `tablet-landscape` Tippen auf `widget-notes-add`) zeigt die neue Notiz als erstes `widget-notes-item` innerhalb von 500 ms, also vor der Antwort; `widget-notes-new-text` ist leer und hat den Fokus. `Shift+Enter` fügt einen Zeilenumbruch ein, ohne zu speichern. Nach dem Neuladen steht die Notiz an erster Stelle. | Browser (End-to-End, `/verify`) |
| A12 | Ändern an Ort und Stelle in allen fünf Geräteprojekten mit `network: { latencyMs: 1500 }`: `widget-notes-edit` einer Notiz zeigt in diesem `widget-notes-item` `widget-notes-edit-text` mit dem Text der Notiz, Fokus im Feld, Cursor am Ende, dazu `widget-notes-save` und `widget-notes-cancel`. Neuer Text und `Enter` (auf Touch Tippen auf `widget-notes-save`) zeigt den neuen Text innerhalb von 500 ms an derselben Stelle; der Fokus liegt danach auf `widget-notes-edit` dieser Notiz. `Escape` oder `widget-notes-cancel` beendet den Bearbeitungsmodus ohne Änderung. Nach dem Neuladen steht der neue Text an derselben Stelle. Höchstens eine Notiz ist zugleich im Bearbeitungsmodus. | Browser (End-to-End, `/verify`) |
| A13 | Entfernen und Rückgängig in allen fünf Geräteprojekten: `widget-notes-remove` (Name „Notiz entfernen: <Anfang des Texts>“) nimmt die Notiz sofort aus der Liste, ohne Dialog, und zeigt die Meldung „Notiz entfernt.“ mit „Rückgängig“ (`ui-toast-undo`). „Rückgängig“ zeigt die Notiz mit demselben Text wieder als erstes `widget-notes-item`; nach dem Neuladen ist sie da. Ohne „Rückgängig“ fehlt sie nach dem Neuladen. | Browser (End-to-End, `/verify`) |
| A14 | Textgrenze in allen fünf Geräteprojekten: `widget-notes-new-text` und `widget-notes-edit-text` haben `maxlength` 500; `widget-notes-counter` zeigt „0 / 500“ für ein leeres Feld und „500 / 500“ nach der Eingabe von 501 Zeichen (Wert hat 500 Zeichen). Ist der Text nach dem Trimmen leer, sind `widget-notes-add` bzw. `widget-notes-save` deaktiviert und `Enter` speichert nicht. Text mit Zeilenumbrüchen erscheint mit den Umbrüchen (`white-space: pre-wrap`), ein Wort mit 500 Zeichen ohne Leerzeichen erzeugt keinen waagerechten Scrollbalken in der Karte. | Browser (End-to-End, `/verify`), Test |
| A15 | Rückfall: Antwortet `PUT` oder `DELETE` mit 503 `SERVICE_UNAVAILABLE` oder scheitert mit einem Netzwerkfehler (wie der Simulator bei `errorRatePercent` 100 bzw. `offline`), dann gilt: Anlegen entfernt die neue Notiz wieder, schreibt ihren Text zurück in ein leeres `widget-notes-new-text` und zeigt „Die Notiz wurde nicht gespeichert.“; Ändern zeigt wieder den vorigen Text und dieselbe Meldung; Entfernen zeigt die Notiz wieder an ihrer Stelle und „Die Notiz wurde nicht entfernt.“. Eine frühere, erfolgreiche Änderung einer anderen Notiz bleibt sichtbar. `DELETE` mit 404 `NOT_FOUND` gilt als Erfolg, ohne Rückfall. Schreibzugriffe laufen in der Reihenfolge der Eingaben (`scope: { id: 'notes' }`); nach dem letzten liest das Widget die Liste neu (Invalidierung von `['notes']`). | Test |
| A16 | Rückfall im Browser in allen fünf Geräteprojekten: Nach dem Laden stellt der Test über die Karte „Netzwerk-Simulator“ `widget-network-simulator-error-rate` auf 100 bzw. schaltet `widget-network-simulator-offline` ein. Mit Fehlerquote 100 %: eine neue Notiz erscheint zuerst als erstes `widget-notes-item` und verschwindet danach, ihr Text steht wieder in `widget-notes-new-text`, die Meldung „Die Notiz wurde nicht gespeichert.“ erscheint; „Entfernen“ einer Notiz nimmt sie zuerst weg, danach steht sie wieder an ihrer Stelle mit „Die Notiz wurde nicht entfernt.“. Mit „offline“: Ändern zeigt zuerst den neuen Text, danach wieder den alten mit „Die Notiz wurde nicht gespeichert.“. In allen Fällen bleiben `widget-notes-list` und die übrigen Notizen sichtbar, kein `widget-notes-error`. Nach dem Zurückstellen (0 %, „offline“ aus) und Neuladen entspricht die Liste dem Stand vor den Versuchen. | Browser (End-to-End, `/verify`) |
| A17 | Zustände: in allen fünf Geräteprojekten mit `network: { latencyMs: 1500 }` zuerst `widget-notes-loading` (Skeleton mit `role="status"`) in der Karte, danach `widget-notes-list`; mit `demoState: 'empty'` `widget-notes-empty` mit „Noch keine Notizen“ und dem Feld `widget-notes-new-text`. Antwortet `GET /api/notes` mit 503, zeigt das Widget `widget-notes-error` mit `widget-notes-retry`; `widget-notes-retry` lädt die Liste neu; die anderen Karten bleiben unverändert. Scheitert ein erneutes Lesen (Invalidierung nach einem Schreibzugriff oder nach einer Änderung im Simulator, der alle Query-Schlüssel invalidiert), solange eine Liste im Cache ist, bleibt die Liste stehen und `widget-notes-error` erscheint nicht. | Browser (End-to-End, `/verify`), Test |
| A18 | Container Queries in allen fünf Geräteprojekten: `widget-notes-panel` passt sich der Breite der Karte an, nicht der des Fensters. Ist der Inhalt der Karte schmaler als 28rem, stehen `widget-notes-edit` und `widget-notes-remove` unter dem Text der Notiz, sonst rechts daneben in derselben Zeile; der Test leitet die Erwartung aus der gemessenen Breite der Karte ab. `NotesWidget.module.css` enthält `@container`, keine `@media`-Regel und keinen Farbwert. Die Seite scrollt in keinem Projekt waagerecht. | Browser (End-to-End, `/verify`), Test |
| A19 | Bedienung: In `phone`, `tablet-portrait`, `tablet-landscape` sind `widget-notes-new-text`, `widget-notes-add`, `widget-notes-edit`, `widget-notes-remove`, `widget-notes-save`, `widget-notes-cancel` und `widget-notes-retry` mindestens 44 × 44 px groß, in `desktop` und `wide` mindestens 24 × 24 px. Mit `Tab` sind Feld, „Hinzufügen“ und je Notiz „Bearbeiten“ und „Entfernen“ in Leserichtung erreichbar, jedes mit sichtbarem Fokus; alle Knöpfe sind ohne Hover sichtbar. Jedes Bedienelement hat einen Namen, der die Notiz nennt („Notiz bearbeiten: …“). | Browser (End-to-End, `/verify`) |
| A20 | Alle Texte des Widgets stehen in `apps/web/src/features/widgets/notes/messages/de.json` und `en.json` (Namespace `widgets/notes`); `make lint` meldet keinen fehlenden und keinen unbenutzten Schlüssel. Jedes `data-testid` des Widgets beginnt mit `widget-notes-`, jeder Query-Schlüssel mit `notes`. `project-rules/frontend.md` und `docs/architecture/overview.md` nennen `createId` in `apps/web/src/api/id.ts`. | Aufruf (`make lint`, `grep`) |

## Contracts

Keine. `listNotes`, `putNote` und `deleteNote` stehen mit Schemas und Statuscodes schon im
Katalog aus Spec 0002 (`packages/schema/src/openapi.ts`, `contracts/api/openapi.yaml`); diese
Spec legt nur die Handler an. Ein ungültiges `noteId` im Pfad antwortet bei `PUT` 400 (der
Katalog nennt für `putNote` 400) und bei `DELETE` 404 (der Katalog nennt für `deleteNote` keine
400, wie `getOrder` in Spec 0006). Konsumenten: `apps/web` (dieses Widget), später ein echtes
Backend über die Datei.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 24, changed lines: 0
  medium  apps/web/e2e/widget-notes.spec.ts  (apps/**)
  medium  apps/web/src/api/id.test.ts  (apps/**)
  medium  apps/web/src/api/id.ts  (apps/**)
  medium  apps/web/src/features/dashboard/DashboardScreen.tsx  (apps/**)
  medium  apps/web/src/features/dashboard/widgetId.test.ts  (apps/**)
  medium  apps/web/src/features/dashboard/widgetId.ts  (apps/**)
  medium  apps/web/src/features/widgets/notes/messages/de.json  (apps/**)
  medium  apps/web/src/features/widgets/notes/messages/en.json  (apps/**)
  medium  apps/web/src/features/widgets/notes/NoteEditor.tsx  (apps/**)
  medium  apps/web/src/features/widgets/notes/NoteItem.tsx  (apps/**)
  medium  apps/web/src/features/widgets/notes/noteList.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/notes/noteList.ts  (apps/**)
  medium  apps/web/src/features/widgets/notes/NotesWidget.module.css  (apps/**)
  medium  apps/web/src/features/widgets/notes/NotesWidget.test.tsx  (apps/**)
  medium  apps/web/src/features/widgets/notes/NotesWidget.tsx  (apps/**)
  medium  apps/web/src/features/widgets/notes/styles.test.ts  (apps/**)
  medium  apps/web/src/features/widgets/notes/useNotes.ts  (apps/**)
  medium  apps/web/src/features/widgets/notes/widget.tsx  (apps/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/specs/0010-notizen-widget.md  (docs/**)
  medium  packages/mock-api/src/notes/handlers.ts  (packages/**)
  medium  packages/mock-api/src/notes/note-store.ts  (packages/**)
  medium  packages/mock-api/src/notes/notes.test.ts  (packages/**)
  medium  project-rules/frontend.md  (project-rules/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, keine neue Version des IndexedDB-Schemas (der Store
`notes` mit Index `createdAt` besteht seit Version 2). Die Einstufung mit `--files-from` prüft
keine Schlüsselwörter; die geplanten Zeilen brauchen keines aus `keywords` in
`harness/risk-matrix.yml`. Achtung beim Bau: Der Handler heißt `http.delete(…)` und die Funktion
`deleteNote`, nie eine Zeichenfolge aus „delete“ und „from“ hintereinander; CSS für lange Texte
nutzt `overflow-wrap: anywhere`, keine Klasse mit dem Namen des Schlüsselworts zum Kürzen;
Playwright-Aufrufe nutzen `locator.evaluate` statt `$eval(`; `project-rules/frontend.md` nennt
die Datei der Design-Variablen nicht neu mit Namen. Taucht doch ein Schlüsselwort auf, steigt die
Stufe auf high; `/implement` hält dann an. Die Handler lesen und schreiben nur den Store `notes`
in je einer Transaktion (A3.3); Eingaben prüft ein striktes Zod-Schema vor dem ersten
Datenbankzugriff (A3.1). Texte der Notizen erscheinen nur als Textknoten in React, nie als HTML.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Spec bestehenden Entscheidungen folgt: Optimistic Updates, Rückfall
und Invalidierung nach ADR 0006 und `project-rules/frontend.md` (State and data); das Widget
nach ADR 0011 (nur Dateien im eigenen Verzeichnis, nichts aus `dashboard`); das Textfeld als
eigenes HTML nach ADR 0007 (fehlende Teile als eigenes HTML und CSS). Der Umzug von
`createWidgetId` setzt A1.3 und die beantwortete Offene Frage 2 aus Spec 0008 um; Ziel ist das
bestehende gemeinsame Modul `apps/web/src/api/`, die Import-Richtung (`features` → `api`) und
die ESLint-Regeln bleiben gleich, also kein neues Modul und keine Alternative mit Wirkung über
die Regeln hinaus (Bedingung 4 nicht erfüllt). Keine neue Abhängigkeit (Bedingung 2), kein
Vertrag (Bedingung 3), keine Abweichung von `harness/architecture.md`, `harness/testing.md` oder
`project-rules/` (Bedingung 5): Testid-Präfix `widget-notes-`, Namespace `widgets/notes` und
`apps/web/e2e/widget-notes.spec.ts` folgen dem Muster aus ADR 0012 und `project-rules/`. Der
Gang im Browser für den Rückfall nutzt die Karte „Netzwerk-Simulator“, wie ADR 0012 in seinen
Folgen vorsieht; `fixtures.ts` bleibt unverändert.

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit, keine Änderung an Schema, Vertrag und IndexedDB (Version 2): Handler nach Katalog 0002; `PUT` mit gleichem Text ändert nichts, `DELETE` einer ungültigen Id antwortet 404.
- Ids: `createWidgetId` zieht als `createId(now, random)` nach `apps/web/src/api/id.ts` (A1.3); `api` ist das gemeinsame Modul für den Verkehr mit der API (mit `demoContext.tsx` nach ADR 0012), die Ids gehören zum Vertrag von `PUT` (0002, A4.2); ein neues `apps/web/src/lib/` wäre ein Modul mit allgemeinem Namen (A1.5) und bräuchte eine neue Zeile in der Import-Richtung.
- Widget liest eine Seite: `sort=CREATED_AT`, `direction=DESC`, `pageSize=100`; neueste zuerst, Ändern verschiebt nichts; Hinweis bei mehr als 100.
- Rückfall je Änderung als Gegenoperation im Cache (`noteList.ts`), nicht als Schnappschuss der ganzen Liste; Mutationen mit `scope: { id: 'notes' }`, Invalidierung nach der letzten; Entfernen sendet `DELETE` sofort, „Rückgängig“ sendet `PUT` mit derselben Id und demselben Text (Offene Frage 1).
- Textfeld als eigenes `<textarea>` mit Beschriftung im Widget (in `apps/web/src/ui/` gibt es nur einzeilige Felder, ADR 0007); `Enter` speichert, `Shift+Enter` bricht um, `Escape` bricht ab.

Dateien:

- `packages/mock-api/src/notes/handlers.ts`: neu, `GET /api/notes`, `PUT` und `DELETE /api/notes/:noteId` mit `withProblemDetails`, `safeParse(..., { reportInput: true })`, `validationProblem`
- `packages/mock-api/src/notes/note-store.ts`: neu, `readNotePage(database, query)` (Sortierung mit Gleichstand nach Id, Seite), `putNote(database, noteId, input, now)` mit Ergebnis `created` oder `updated`, `deleteNote(database, noteId)` mit `NoteNotFound`; je eine Transaktion auf `notes`
- `packages/mock-api/src/notes/notes.test.ts`: neu, Handler über `fetch` gegen `createServer()`
- `apps/web/src/api/id.ts`: neu, `createId(now, random)` nach RFC 9562 (UUIDv7), Inhalt aus `widgetId.ts`
- `apps/web/src/api/id.test.ts`: neu, Fälle aus `widgetId.test.ts` für `createId`
- `apps/web/src/features/dashboard/widgetId.ts`: entfernen
- `apps/web/src/features/dashboard/widgetId.test.ts`: entfernen
- `apps/web/src/features/dashboard/DashboardScreen.tsx`: ändern, nur Import und Aufruf `createWidgetId` → `createId` aus `../../api/id.ts` (Stand nach 0016 mit `FallbackWidget`, sonst unverändert)
- `apps/web/src/features/widgets/notes/widget.tsx`: neu, `widget = { type: 'NOTES', component: lazy(() => import('./NotesWidget.tsx')) }`
- `apps/web/src/features/widgets/notes/NotesWidget.tsx`: neu, Standard-Export; Feld „Neue Notiz“, Liste, Hinweis, Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/widgets/notes/NoteItem.tsx`: neu, eine Notiz mit Text, „Bearbeiten“, „Entfernen“ und Bearbeitungsmodus
- `apps/web/src/features/widgets/notes/NoteEditor.tsx`: neu, `<textarea>` mit Beschriftung, `maxLength` 500, Zeichenzähler, Tasten `Enter`, `Shift+Enter`, `Escape`; für „Neue Notiz“ und den Bearbeitungsmodus
- `apps/web/src/features/widgets/notes/NotesWidget.module.css`: neu, `@container` (28rem), `white-space: pre-wrap`, `overflow-wrap: anywhere`, Größen aus `var(--size-target)`, Abstände aus Variablen
- `apps/web/src/features/widgets/notes/useNotes.ts`: neu, Query `['notes', { sort, direction, pageSize }]`, Mutationen `create`, `update`, `remove`, `restore` mit `sendJson`, Optimistic Update, Rückfall, Meldungen, Invalidierung
- `apps/web/src/features/widgets/notes/noteList.ts`: neu, reine Funktionen auf `Page<Note>`: `prependNote`, `replaceNoteText`, `withoutNote`, `insertNoteInOrder`
- `apps/web/src/features/widgets/notes/noteList.test.ts`: neu
- `apps/web/src/features/widgets/notes/NotesWidget.test.tsx`: neu, Testing Library gegen die Handler aus Schritt 1
- `apps/web/src/features/widgets/notes/styles.test.ts`: neu, liest `NotesWidget.module.css` mit `?raw`
- `apps/web/src/features/widgets/notes/messages/de.json`: neu
- `apps/web/src/features/widgets/notes/messages/en.json`: neu
- `apps/web/e2e/widget-notes.spec.ts`: neu
- `project-rules/frontend.md`: ändern, Abschnitt Structure (`apps/web/src/api/` mit `createId` neben `demoContext.tsx`) und State and data (Ids für `PUT` aus `createId`, Rückfall je Änderung bei mehreren offenen Schreibzugriffen)
- `docs/architecture/overview.md`: ändern, Zeile `apps/web/src/api/` der Tabelle Modulgrenzen um `createId` (neben `demoContext.tsx`)
- `docs/specs/0010-notizen-widget.md`: neu

Testids (Präfix `widget-notes-` nach `project-rules/frontend.md`): `widget-notes-panel`, `widget-notes-loading`, `widget-notes-error`, `widget-notes-retry`,
`widget-notes-empty`, `widget-notes-new-text`, `widget-notes-add`, `widget-notes-counter`, `widget-notes-list`, `widget-notes-item`,
`widget-notes-text`, `widget-notes-edit`, `widget-notes-edit-text`, `widget-notes-save`, `widget-notes-cancel`, `widget-notes-remove`,
`widget-notes-more`. Ein `widget-notes-item` trägt `data-note-id`; ein Element im Schreibvorgang trägt
`aria-busy="true"`.

Schritte:

1. `packages/mock-api/src/notes/`: `note-store.ts` und `handlers.ts`. `GET`: Query mit
   `NoteListQuery` prüfen, `readonly`-Transaktion, `getAll`, sortieren (Zeitpunkt, dann Id),
   Seite schneiden. `PUT`: Pfad mit `z.object({ noteId: Id })` prüfen (400), Körper mit
   `NoteInput` (ungültiges JSON zählt als fehlender Körper), dann `readwrite`-Transaktion: ohne
   Datensatz anlegen (201 `{ id }`), mit gleichem Text nichts tun (204), sonst `text` und
   `updatedAt` neu (204). `DELETE`: Id ungültig oder unbekannt 404, sonst löschen in einer
   Transaktion (204). Tests zu A1 bis A6.
2. `apps/web/src/api/id.ts` und `id.test.ts` aus `widgetId.ts` und `widgetId.test.ts`
   (`git mv`, Funktion umbenennen), Import in `DashboardScreen.tsx` anpassen (A7).
3. `noteList.ts` mit Tabellen-Tests. `useNotes.ts`: `useQuery` mit `getJson(…, Page(Note))`;
   jede Mutation mit `mutationKey: ['notes']`, `scope: { id: 'notes' }`; `onMutate`:
   `cancelQueries`, Änderung im Cache, Gegenoperation als Kontext; `onError`: Gegenoperation auf
   den aktuellen Cache, `showToast`, beim Anlegen Text zurück in das Feld, wenn es leer ist;
   `remove` behandelt `ApiError` mit `errorCode` `NOT_FOUND` als Erfolg; `onSettled`:
   `invalidateQueries({ queryKey: ['notes'] })`, wenn keine weitere Mutation läuft (wie
   `useDashboardLayout.ts`). Neue Ids aus `createId()`. `NotesWidget` zeigt `widget-notes-error` nur ohne Daten im
   Cache (`query.data === undefined`), wie `DashboardScreen` nach 0016.
4. `NoteEditor.tsx`, `NoteItem.tsx`, `NotesWidget.tsx`, CSS, `messages/`, `widget.tsx`. Fokus:
   nach dem Anlegen im Feld „Neue Notiz“, nach Speichern oder Abbrechen auf „Bearbeiten“, nach
   dem Entfernen auf dem nächsten `widget-notes-item` (sonst auf dem Feld). Entfernen mit
   `showToast({ title, undo })`, `undo` ruft `restore` (PUT mit Id und Text). Tests in
   `NotesWidget.test.tsx` (A10, A14, A15, A17) und `styles.test.ts` (A18).
5. `apps/web/e2e/widget-notes.spec.ts` (A9, A11 bis A14, A16 bis A19). Öffnet `/dashboard`,
   arbeitet in `dashboard-widget-notes`; Touch über `locator.tap()` in den Projekten mit Touch;
   Prüfung „vor der Antwort“ mit `expect(...).toBeVisible({ timeout: 500 })` bei
   `latencyMs: 1500`; Rückfall (A16): nach dem Laden in `dashboard-widget-network-simulator`
   `widget-network-simulator-error-rate` auf `100` bzw. `widget-network-simulator-offline` ein,
   warten auf den Wert bzw. `aria-checked="true"`, dann Anlegen, Entfernen, Ändern; Meldung über
   ihren Text; am Ende zurückstellen und neu laden; Größen über `boundingBox()`; Anordnung über die `boundingBox()` von Text
   und Knöpfen und die Breite von `widget-notes-panel`.
6. `project-rules/frontend.md`, `docs/architecture/overview.md` (A20); `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/notes/notes.test.ts`: lists the notes of the example data with the defaults; sorts by creation and update time in both directions (Tabelle); breaks ties by id; returns the requested page; returns no items behind the last page |
| A2 | `packages/mock-api/src/notes/notes.test.ts`: rejects invalid list queries with validation problems (eine Zeile je Fall) |
| A3 | `packages/mock-api/src/notes/notes.test.ts`: creates a note with the id of the path; changes the text of an existing note; keeps a note unchanged for the same text |
| A4 | `packages/mock-api/src/notes/notes.test.ts`: rejects invalid notes with validation problems (eine Zeile je Fall); leaves the store unchanged after a rejected write; accepts a text of the maximum length |
| A5 | `packages/mock-api/src/notes/notes.test.ts`: removes a note; answers not found for a removed, unknown or malformed note id |
| A6 | `packages/mock-api/src/status/status.test.ts`: registers the handlers of every feature directory (unverändert grün, jetzt mit `notes`); Aufruf: `grep -c "withProblemDetails" packages/mock-api/src/notes/handlers.ts` gleich der Zahl der Resolver, `grep "reportInput: true"` |
| A7 | `apps/web/src/api/id.test.ts`: creates a uuidv7 that the id schema accepts; orders ids by time; `apps/web/src/features/dashboard/DashboardScreen.test.tsx` unverändert grün; Aufruf: `grep -r createWidgetId apps/web/src` ohne Treffer |
| A8 | `apps/web/src/features/dashboard/widgetRegistry.test.ts`: collects the widget of every widget directory (unverändert grün); Aufruf: `grep -r "features/dashboard\|\.\./dashboard\|\.\./\.\./dashboard" apps/web/src/features/widgets/notes` ohne Treffer; `make typecheck` (Build mit eigenem Chunk `NotesWidget-*.js`) |
| A9 | `apps/web/e2e/widget-notes.spec.ts`: shows the notes of the example data in the dashboard (alle fünf Projekte) |
| A10 | `apps/web/src/features/widgets/notes/NotesWidget.test.tsx`: shows the newest note first; shows how many notes are hidden beyond the first hundred |
| A11 | `apps/web/e2e/widget-notes.spec.ts`: adds a note before the server answers; adds a line break without saving |
| A12 | `apps/web/e2e/widget-notes.spec.ts`: edits a note in place before the server answers; cancels editing with escape and with the cancel button |
| A13 | `apps/web/e2e/widget-notes.spec.ts`: removes a note without a dialog and restores it with undo; keeps a removed note removed after a reload |
| A14 | `apps/web/e2e/widget-notes.spec.ts`: limits the text to five hundred characters; disables saving for blank text; wraps long words inside the card; `apps/web/src/features/widgets/notes/NotesWidget.test.tsx`: does not save a text of only spaces |
| A15 | `apps/web/src/features/widgets/notes/NotesWidget.test.tsx`: restores the state when creating fails (503 und Netzwerkfehler, Tabelle); restores the previous text when editing fails; shows a removed note again when removing fails; keeps an earlier successful change of another note; treats a note that is already gone as removed; sends writes in the order of input; reads the notes again after the last write; `apps/web/src/features/widgets/notes/noteList.test.ts`: applies and reverts each change (Tabelle) |
| A16 | `apps/web/e2e/widget-notes.spec.ts`: rolls back a new note at an error rate of one hundred percent; rolls back a removed note at an error rate of one hundred percent; rolls back an edit while offline (je Fall alle fünf Projekte) |
| A17 | `apps/web/e2e/widget-notes.spec.ts`: shows the loading state during the latency; shows the empty state without notes; `apps/web/src/features/widgets/notes/NotesWidget.test.tsx`: shows the error state and loads again on retry; keeps the list when reading again fails |
| A18 | `apps/web/e2e/widget-notes.spec.ts`: places the actions by the width of the card; does not scroll the page horizontally; `apps/web/src/features/widgets/notes/styles.test.ts`: uses container queries and no media queries or colour values |
| A19 | `apps/web/e2e/widget-notes.spec.ts`: sizes the controls for the pointer of the device; reaches every control with the tab key in reading order |
| A20 | Aufruf: `make lint` (`scripts/check-messages.ts`); `grep -o 'data-testid="[^"]*"' -r apps/web/src/features/widgets/notes` nur mit Präfix `widget-notes-`; `grep createId project-rules/frontend.md docs/architecture/overview.md` |

Testdaten-Zustände: Vitest: `fresh` (neue `IDBFactory` je Test aus `apps/web/src/test/setup.ts`);
`packages/mock-api` nutzt `applyTestState('example-data', { now })` mit festem `NOW` für A1 und
A5; weitere Notizen entstehen nur über `PUT` durch den Handler (in A10 101 Notizen über
`sendJson`), nie von Hand; `buildNote` nur für Körper und erwartete Werte; `now` und `random` von
`createId` sind feste Werte des Tests; Fehler in A15 und A17 über `server.use(...)` mit 503
`SERVICE_UNAVAILABLE` bzw. `HttpResponse.error()` (dieselben Antworten wie der Simulator). End-to-End: neuer
Browser-Kontext je Test, ohne Option `example-data` (fünf Notizen), `demoState: 'empty'` für A17,
`network: { latencyMs: 1500 }` für A11, A12, A17 über `apps/web/e2e/fixtures.ts` (unverändert);
Fehlerquote 100 % und „offline“ für A16 erst nach dem Laden über
`widget-network-simulator-error-rate` (`selectOption('100')`) und
`widget-network-simulator-offline` (Klick bzw. Tippen), wie `widget-network-simulator.spec.ts`.
Der neue Browser-Kontext je Test beginnt mit den Standardwerten des Simulators.
Kein neuer Testdaten-Zustand.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Entfernen und „Rückgängig“: Der Katalog kennt nur `PUT` mit `text`; eine wiederhergestellte
  Notiz bekommt daher ein neues `createdAt` und steht danach oben in der Liste statt an ihrer
  alten Stelle. Alternative: `DELETE` erst nach Ablauf der Meldung (6 s) senden, „Rückgängig“
  ohne Anfrage; dann bleiben `createdAt` und Stelle erhalten, aber eine Notiz überlebt das
  Schließen der Seite innerhalb der 6 s, und Lesen der Liste in dieser Zeit muss die Notiz
  ausblenden. Ein Feld `createdAt` in `NoteInput` wäre eine Änderung an Schema und Vertrag
  (außerhalb dieser Welle). Empfehlung: `DELETE` sofort, „Rückgängig“ mit `PUT` derselben Id und
  desselben Texts, Notiz erscheint oben (A13); gleiches Muster wie Spec 0008. → Sofort löschen, Rückgängig legt mit `PUT` neu an. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `widget-notes.spec.ts` und die vorhandenen Specs auf allen fünf
  Geräteprojekten, besonders `dashboard.spec.ts` und `widget-network-simulator.spec.ts`)
- betroffene Tests: `packages/mock-api/src/notes/notes.test.ts`,
  `packages/mock-api/src/status/status.test.ts` (Registrierung der Handler),
  `apps/web/src/api/id.test.ts`, `apps/web/src/api/http.test.ts`,
  `apps/web/src/features/widgets/notes/*.test.ts(x)`,
  `apps/web/src/features/dashboard/*.test.ts(x)`
- Aufrufe: `make lint`, `grep` zu A6, A7, A8, A20
- Browser: Dashboard (`/dashboard`), Karte „Notizen“ zu A9, A11 bis A14, A16 bis A19 über
  `make e2e`; im Vorschau-Deploy auf Phone und Desktop eine Notiz anlegen, ändern, entfernen und
  mit „Rückgängig“ zurückholen, neu laden

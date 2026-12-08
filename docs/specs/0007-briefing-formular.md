---
id: "0007"
title: Briefing-Formular
status: Review
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Briefing-Formular

## Ziel

Die Fotografin legt einen Auftrag über ein Briefing in mehreren Schritten an: Shooting-Art, Kunde
(vorhanden oder neu), Termin und Ort, Details der Shooting-Art, Prüfen und Absenden. Der Entwurf
wird ohne eigenes Zutun über die API gespeichert, übersteht ein Neuladen, ist in einem zweiten Tab
aktuell und geht beim Verlassen nicht unbemerkt verloren; Fehler zeigt eine Fehlerübersicht mit
Links zu den Feldern. Gelöst ist es, wenn auf allen fünf Geräteprojekten ein Briefing mit Maus,
Finger und Tastatur vom leeren Entwurf bis zum Auftragsdetail `/auftraege/<orderId>` läuft und
Eingaben nach Neuladen, im zweiten Tab und bei Fehlern aus dem Netzwerk-Simulator erhalten bleiben.

## Scope

### Enthalten

- Mock-API `packages/mock-api/src/briefing/`: Handler der fünf Operationen aus dem Katalog
  (Spec 0002): `GET /api/briefing-drafts` (`listBriefingDrafts`, `BriefingDraftListQuery`,
  `Page<BriefingDraft>`), `GET /api/briefing-drafts/{draftId}` (`getBriefingDraft`), `PUT
  /api/briefing-drafts/{draftId}` (`putBriefingDraft`, `BriefingDraftInput`, 201 `Created` beim
  Anlegen, 204 beim Ändern, 409 `REVISION_CONFLICT`), `DELETE /api/briefing-drafts/{draftId}`
  (`deleteBriefingDraft`), `POST /api/briefing-drafts/{draftId}/submit`
  (`submitBriefingDraft`, 201 `Created` mit der Id des Auftrags, 400 `VALIDATION_FAILED` mit
  `invalidParams`, 404). Jeder Resolver mit `withProblemDetails`, Eingaben mit
  `safeParse(input, { reportInput: true })`, Fehler mit `validationProblem`; je Anfrage eine
  Transaktion.
- Revision: Jedes angenommene `PUT` erhöht `revision` um genau 1 und setzt `updatedAt`. Anlegen
  nur mit `revision` 0 (Ergebnis 1); jede andere Abweichung zwischen gesendeter und gespeicherter
  Revision, auch `revision` größer 0 für einen fehlenden Entwurf, antwortet 409
  `REVISION_CONFLICT`. Prüfen und Schreiben in einer `readwrite`-Transaktion (A4.4).
- Absenden: Der Handler bildet aus `values` den Kandidaten (`briefing-candidate.ts`: Grundfelder,
  Kunde nach `customer.kind`, nur die Felder der gewählten Shooting-Art, leere optionale Texte
  entfallen) und prüft ihn mit `Briefing`. In einer `readwrite`-Transaktion über
  `briefingDrafts`, `customers` und `orders`: Entwurf lesen (404), Bestandskunde vorhanden (sonst
  400 `customer.customerId` `INVALID_VALUE`), neuer Kunde über `insertCustomer` des Moduls
  `customers`, Auftrag mit Status `REQUESTED` über das Modul `orders` (Offene Frage 1), Entwurf
  entfernen. Ein Fehler schreibt nichts.
- `POST /api/customers` (`createCustomer`, `CustomerInput`, 201 `Created`, 400) in
  `packages/mock-api/src/customers/handlers.ts`; `insertCustomer(transaction, input, now)` in
  `customer-store.ts` für diesen Handler und das Absenden (A1.4).
- Feature `apps/web/src/features/briefing/`: Route `/briefing` (Liste der Entwürfe) und
  `/briefing/:draftId` (Formular); Navigationseintrag „Briefing“ mit Symbol und `order` 3 nach
  „Aufträge“ (Start 0, Dashboard 1, Aufträge 2).
- Liste der Entwürfe: neueste Änderung zuerst (`sort=UPDATED_AT&direction=DESC&pageSize=100`),
  je Entwurf Titel (oder „Ohne Titel“), Shooting-Art, Schritt, letzte Änderung; „Fortsetzen“ und
  „Entfernen“; „Neues Briefing“ legt mit `createId()` und `PUT` (`revision` 0, `currentStep` 0,
  leere `values`) einen Entwurf an und öffnet ihn. „Entfernen“ ohne Dialog, Meldung mit
  „Rückgängig“; „Rückgängig“ legt den Entwurf mit derselben Id, `currentStep` und `values` über
  `PUT` mit `revision` 0 neu an (Muster aus Spec 0010).
- Formular in fünf Schritten (`currentStep` 0 bis 4): 0 „Shooting-Art“ (`shootType`), 1 „Kunde“
  (`customer.kind`; vorhanden: Suche und Auswahl über `GET /api/customers`; neu: `customer.name`,
  `customer.email`, `customer.phone`), 2 „Termin und Ort“ (`title`, `shootAt`,
  `durationMinutes`, `location`), 3 „Details“ (Felder der Shooting-Art: `personCount`,
  `guestCount`, `eventName` und `attendeeCount`, `productCount` oder `roomCount`; dazu
  `fee.amountMinor` mit `fee.currency` `EUR` und `notes`), 4 „Prüfen“ (Zusammenfassung je Abschnitt
  mit „Ändern“, Knopf „Briefing absenden“). Werte einer anderen Shooting-Art bleiben im Entwurf
  und entfallen beim Absenden.
- Validierung mit dem gemeinsamen Schema: „Weiter“ prüft die Felder des aktuellen Schritts mit
  `Briefing` (Kandidat wie in der Mock-API), „Briefing absenden“ alle; `invalidParams` einer
  400-Antwort beim Absenden werden den Feldern zugeordnet. Fehlertext am Feld
  (`aria-invalid`, `aria-describedby`) und Fehlerübersicht oberhalb des Schritts mit Fokus und
  je Fehler einem Link, der den Schritt wechselt und das Feld fokussiert.
- Automatisches Speichern: 800 ms nach der letzten Eingabe, sofort bei „Weiter“, „Zurück“, einem
  Schritt im Stepper und vor dem Absenden; Schreibzugriffe nacheinander (`scope`), nur bei einem
  Unterschied zum zuletzt gespeicherten Stand. Werte, die `BriefingDraftValues` ablehnt (zum
  Beispiel 25 Personen bei Höchstwert 20), zeigen den Fehler sofort und werden nicht gesendet.
  Anzeige „Gespeichert“, „Wird gespeichert …“, „Nicht gespeichert“ mit „Erneut versuchen“.
- Zweiter Tab: `BroadcastChannel` `studio-cockpit.briefing-drafts` mit `{ draftId, revision }`
  nach jedem Speichern, Absenden und Entfernen; der Empfänger invalidiert `['briefing-drafts']`.
  Ohne lokale Änderungen übernimmt das Formular den neuen Stand; mit lokalen Änderungen antwortet
  das nächste `PUT` 409, das Formular liest den Entwurf neu und zeigt den Konflikthinweis mit
  „Andere Version laden“ und „Meine Version behalten“. Zusätzlich liest TanStack Query bei
  Fokus des Fensters neu (Standard). Ist der Entwurf abgeschickt oder entfernt, zeigt das
  Formular „Dieser Entwurf wurde abgeschickt oder entfernt.“ mit Link zur Liste.
- Warnung bei ungespeicherten Änderungen: `beforeunload` und `useBlocker` von React Router.
  Wartet nur das Speichern (Debounce oder laufende Anfrage), speichert der Blocker sofort und
  lässt die Navigation nach Erfolg ohne Dialog zu; bei gescheitertem Speichern, Konflikt oder
  nicht speicherbarer Eingabe zeigt er den Dialog „Änderungen sind nicht gespeichert“ mit
  „Bleiben“ und „Trotzdem verlassen“ (`Dialog` aus `apps/web/src/ui/`).
- Nach dem Absenden: Invalidierung von `['orders']`, `['customers']`, `['briefing-drafts']`,
  Meldung „Auftrag angelegt.“, Navigation zu `/auftraege/<orderId>` (Spec 0006).
- Lade-, Leer-, Fehler- und Nicht-gefunden-Zustand; Bedienung per Maus, Touch und Tastatur,
  Mindestgrößen; Texte in `messages/de.json` und `en.json` (Namespace `briefing`); Testids mit
  Präfix `briefing-`; Query-Schlüssel beginnen mit dem Namen der Ressource.
- End-to-End-Spec `apps/web/e2e/briefing.spec.ts` auf allen fünf Geräteprojekten, Fehlerfälle
  über die Karte „Netzwerk-Simulator“ im Dashboard (ADR 0012).

### Nicht enthalten

- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Version bleibt 2), an
  `package.json` und `pnpm-lock.yaml` (keine Formular-Bibliothek), an `apps/web/src/api/`,
  `apps/web/src/ui/`, `apps/web/src/i18n/`, `apps/web/e2e/fixtures.ts`,
  `packages/mock-api/src/seed/` und `packages/mock-api/src/orders/` (außer nach Offener Frage 1).
- Dateien der Specs derselben Welle: 0012 (`apps/web/src/shell/`, `apps/web/src/features/orders/`,
  `project-rules/`) und 0013 (`apps/web/vite.config.ts`, `apps/web/scripts/`,
  `.github/workflows/`, `project-rules/`). Neue Regeln für `project-rules/` (Entwürfe,
  `BroadcastChannel`, `submitDraft`) folgen in einem Nachtrag nach Welle 7.
- Bearbeiten eines Auftrags über das Formular, Kopieren eines Auftrags, Vorlagen.
- Speichern beim Schließen des Tabs: `beforeunload` warnt, speichert aber nicht (eine Anfrage
  beim Entladen erreicht MSW im Browser nicht zuverlässig).
- Blättern in der Liste der Entwürfe: höchstens 100, darüber ein Hinweis mit der Gesamtzahl.
- Neuer Testdaten-Zustand mit Entwürfen: Jeder Test legt seine Entwürfe über die Oberfläche an.

## Begriffe

Das Glossar ist noch leer. Briefing, Briefing-Entwurf und Revision wie in Spec 0002; Auftrag,
Kunde und Shooting-Art wie in Spec 0006; Netzwerk-Simulator und Fehlerquote wie in Spec 0005.

| Begriff | Bedeutung hier |
|---|---|
| Briefing | Die Angaben des Formulars, aus denen ein Auftrag entsteht (`Briefing`). Neu, mit /domain ins Glossar |
| Briefing-Entwurf | Ein noch nicht abgeschicktes Briefing mit unvollständigen Werten, aktuellem Schritt und Revision (`BriefingDraft`). Neu, mit /domain ins Glossar |
| Revision | Ganze Zahl ab 1 an einem Briefing-Entwurf; jedes angenommene `PUT` erhöht sie um 1; ein `PUT` mit veralteter Revision antwortet 409 `REVISION_CONFLICT`. Neu, mit /domain ins Glossar |
| Absenden | `POST …/submit`: aus dem Entwurf entstehen ein Auftrag (und bei neuem Kunden ein Kunde), der Entwurf entfällt. Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Kandidat | Objekt aus den Werten eines Entwurfs, das `Briefing` prüft: nur Felder der gewählten Shooting-Art und des gewählten Kunden-Typs, leere optionale Texte entfallen |
| Fehlerübersicht | Kasten oberhalb des Schritts mit Überschrift, Fokus beim Erscheinen und je Fehler einem Link zum Feld |
| Speicherstand | `saved`, `pending` (Debounce), `saving`, `failed`, `conflict`; dazu nicht speicherbare Eingaben |
| Konflikthinweis | Hinweis nach 409: Der Entwurf wurde in einem anderen Tab geändert |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `GET /api/briefing-drafts` ohne Parameter antwortet 200, angenommen von `Page(BriefingDraft)`, mit `page` 1, `pageSize` 25, sortiert nach `updatedAt` aufsteigend, bei Gleichstand nach Id; `direction=DESC` kehrt um; `page=2&pageSize=2` liefert die Einträge 3 und 4. `page=0`, `pageSize=101`, `sort=TITLE`, `direction=UP` antworten 400 `VALIDATION_FAILED` mit `invalidParams` (`page` `TOO_SMALL`, `pageSize` `TOO_LARGE`, `sort` `INVALID_VALUE`, `direction` `INVALID_VALUE`). | Test |
| A2 | `PUT /api/briefing-drafts/{draftId}` mit neuer UUIDv7 und `revision` 0 antwortet 201 `{ id }`; `GET` liefert den Entwurf mit `revision` 1, `currentStep` und `values` wie gesendet, `createdAt` gleich `updatedAt`. `PUT` mit `revision` 1 antwortet 204, danach `revision` 2 und späteres `updatedAt`; ein weiteres `PUT` mit `revision` 1 antwortet 409 `REVISION_CONFLICT` und ändert nichts; `revision` 0 auf einen vorhandenen und `revision` 3 auf einen fehlenden Entwurf antworten 409. `GET` einer unbekannten UUIDv7 und von `abc` antwortet 404 `NOT_FOUND`. | Test |
| A3 | `PUT` antwortet 400 `VALIDATION_FAILED` und lässt den Store unverändert bei: Körper, der kein JSON ist (`$`, `REQUIRED`), `{}` (`revision`, `currentStep`, `values` je `REQUIRED`), `currentStep` 11 (`TOO_LARGE`), `values.title` mit 121 Zeichen (`values.title`, `TOO_LONG`), `values.personCount` 21 (`values.personCount`, `TOO_LARGE`), `values.shootAt` ohne Offset (`INVALID_FORMAT`), unbekanntem Feld (`INVALID_VALUE`), `draftId` `abc` und UUIDv4 (`draftId`, `INVALID_FORMAT`). Unvollständige `values` (nur `shootType`) antworten 201. | Test |
| A4 | `DELETE /api/briefing-drafts/{draftId}` antwortet 204; danach `GET` 404 und die Liste ohne den Entwurf. Ein zweites `DELETE`, eine unbekannte UUIDv7 und `abc` antworten 404. | Test |
| A5 | Absenden: Ein vollständiger Entwurf `WEDDING` mit Bestandskunde antwortet 201 `{ id }`; `GET /api/orders/{id}` liefert den Auftrag mit `status` `REQUESTED`, `shootType` `WEDDING`, `guestCount`, `customerId`, Titel, Termin, Dauer, Ort, Honorar und Notiz aus dem Entwurf (Texte getrimmt); der Entwurf antwortet danach 404, die Zahl der Kunden ist gleich. Mit neuem Kunden (`kind` `NEW`, Name, E-Mail) entsteht genau ein Kunde mit diesen Werten, `customerId` des Auftrags ist seine Id. Werte einer anderen Shooting-Art im Entwurf (z. B. `roomCount`) erscheinen nicht im Auftrag. | Test |
| A6 | Absenden antwortet 400 `VALIDATION_FAILED` mit `invalidParams` und schreibt nichts (Entwurf, Kunden und Aufträge unverändert) bei: leerem Entwurf (`shootType`, `REQUIRED`), `WEDDING` ohne `guestCount` (`guestCount`, `REQUIRED`), `EVENT` mit `attendeeCount` 0 (`attendeeCount`, `TOO_SMALL`), neuem Kunden ohne Namen (`customer.name`, `REQUIRED`), `durationMinutes` 10 (`durationMinutes`, `TOO_SMALL`), Bestandskunde mit unbekannter Id (`customer.customerId`, `INVALID_VALUE`). Leere `customer.email` und `notes` im Entwurf gelten als nicht angegeben. Unbekannte UUIDv7 und `abc` antworten 404. | Test |
| A7 | `POST /api/customers` mit `{ "name": "  Ada Beispiel ", "email": "ada@example.com" }` antwortet 201 `{ id }` (UUIDv7); `GET /api/customers/{id}` liefert Name „Ada Beispiel“, `createdAt` gleich `updatedAt`. 400 mit `invalidParams` und unverändertem Store bei: kein JSON (`$`, `REQUIRED`), `{}` (`name`, `REQUIRED`), Name nur aus Leerzeichen (`TOO_SHORT`), 121 Zeichen (`TOO_LONG`), `email` `x` (`email`, `INVALID_FORMAT`), unbekanntem Feld (`INVALID_VALUE`). | Test |
| A8 | Jeder Resolver in `packages/mock-api/src/briefing/handlers.ts` und `customers/handlers.ts` ist mit `withProblemDetails` umhüllt und prüft Pfad, Query und Körper mit `safeParse(…, { reportInput: true })` vor dem ersten Datenbankzugriff; die Handler sind über `import.meta.glob` registriert (vorhandener Test der Registrierung). Kein Modul außer `customers/` schreibt in den Store `customers`, keins außer `orders/` in `orders` (Offene Frage 1). | Aufruf (`grep`), Test |
| A9 | Bildschirm `/briefing` in allen fünf Geräteprojekten: Die Navigation zeigt den Eintrag „Briefing“ (Englisch „Briefing“) mit Symbol direkt nach „Aufträge“, aktiv auf `/briefing` (Offene Frage 4). Mit `example-data` zeigt die Seite `briefing-list-empty` („Noch keine Entwürfe“) und `briefing-new`. | Browser (End-to-End, `/verify`) |
| A10 | Liste in allen fünf Geräteprojekten: `briefing-new` öffnet `/briefing/<UUIDv7>` mit Schritt 1. Nach Eingabe eines Titels und Rückkehr über die Navigation zeigt `briefing-list` ein `briefing-draft-item` mit `data-draft-id`, Titel, Shooting-Art, „Schritt 3 von 5“ und Zeit der letzten Änderung; ohne Titel „Ohne Titel“. `briefing-draft-continue` öffnet den Entwurf im gespeicherten Schritt. `briefing-draft-remove` (Name „Entwurf entfernen: <Titel>“) nimmt ihn ohne Dialog aus der Liste, zeigt „Entwurf entfernt.“ mit `ui-toast-undo`; „Rückgängig“ zeigt ihn wieder, auch nach Neuladen. | Browser (End-to-End, `/verify`) |
| A11 | Schritte in allen fünf Geräteprojekten: `briefing-stepper` zeigt fünf `briefing-step` mit `aria-current="step"` am aktuellen; unter 600 px Breite stattdessen `briefing-step-compact` „Schritt 2 von 5: Kunde“. `briefing-next` und `briefing-back` wechseln den Schritt, ein `briefing-step` eines besuchten Schritts springt dorthin; nach jedem Wechsel liegt der Fokus auf `briefing-step-heading`. Schritt 1 hat kein `briefing-back`, Schritt 5 statt `briefing-next` `briefing-submit`. | Browser (End-to-End, `/verify`) |
| A12 | Bedingte Felder: Schritt „Details“ zeigt nur die Felder der gewählten Shooting-Art (`PORTRAIT` `briefing-field-personCount`, `WEDDING` `briefing-field-guestCount`, `EVENT` `briefing-field-eventName` und `briefing-field-attendeeCount`, `PRODUCT` `briefing-field-productCount`, `REAL_ESTATE` `briefing-field-roomCount`), dazu immer `briefing-field-fee-amountMinor` und `briefing-field-notes`. Ein Wechsel der Art und zurück zeigt den früheren Wert wieder. Schritt „Kunde“ zeigt bei „Bestehender Kunde“ `briefing-customer-search` und `briefing-customer-option`, bei „Neuer Kunde“ die Felder Name, E-Mail, Telefon. | Browser (End-to-End, alle fünf Projekte, eine Art je Projekt im Browser), Test (alle fünf Arten) |
| A13 | Fehlerübersicht in allen fünf Geräteprojekten: `briefing-next` in Schritt „Termin und Ort“ mit leerem Titel und Dauer 10 bleibt im Schritt, zeigt `briefing-error-summary` mit Fokus, Überschrift „Bitte prüfen Sie 2 Angaben“ und zwei `briefing-error-summary-link` („Titel: Bitte ausfüllen.“, „Dauer: Mindestens 15 Minuten.“); die Felder haben `aria-invalid="true"` und den Fehlertext über `aria-describedby`. Ein Link fokussiert sein Feld. Nach Korrektur verschwindet der Fehler des Felds; `briefing-next` geht weiter. | Browser (End-to-End, `/verify`) |
| A14 | Fehler des Servers: Antwortet das Absenden 400 mit `invalidParams` (`customer.name` `REQUIRED`, `fee` `REQUIRED`), springt das Formular in den Schritt des ersten Fehlers, zeigt die Fehler an `briefing-field-customer-name` und `briefing-field-fee-amountMinor` (Name ohne eigenes Feld gilt für das erste Feld mit diesem Präfix) und in der Fehlerübersicht mit Links, die auch Schritte wechseln; `$` erscheint nur in der Übersicht. Die Zuordnung von Code zu Text ist dieselbe wie bei der Prüfung im Browser. | Test |
| A15 | Automatisches Speichern in allen fünf Geräteprojekten mit `network: { latencyMs: 1500 }`: Nach einer Eingabe zeigt `briefing-save-status` „Wird gespeichert …“, danach „Gespeichert“; schnelles Tippen von zehn Zeichen sendet ein `PUT`. Nach Neuladen zeigt `/briefing/<id>` denselben Schritt mit allen Werten (auch Termin, Honorar und Shooting-Art-Feld). | Browser (End-to-End, `/verify`) |
| A16 | Reihenfolge und Revision: Mehrere Änderungen senden `PUT` nacheinander mit `revision` 1, 2, 3 (`scope`); ohne Unterschied zum gespeicherten Stand wird nichts gesendet; ein Wert, den `BriefingDraftValues` ablehnt (`personCount` 25), zeigt den Fehler sofort und fehlt im gesendeten `values`. | Test |
| A17 | Fehler beim Speichern in allen fünf Geräteprojekten: Nach Fehlerquote 100 % über die Karte „Netzwerk-Simulator“ (Rückweg über „Zurück“ des Browsers) zeigt `briefing-save-status` nach einer Eingabe „Nicht gespeichert“ und `briefing-save-retry`; `briefing-save-retry` sendet erneut und der Status bleibt „Nicht gespeichert“; nach Verlassen über den Dialog, Fehlerquote 0 % und Rückkehr speichert eine erneute Eingabe, Status „Gespeichert“, der Wert übersteht ein Neuladen (Offene Frage 5). | Browser (End-to-End, `/verify`) |
| A18 | Zweiter Tab in allen fünf Geräteprojekten: Zwei Seiten desselben Kontexts öffnen denselben Entwurf; eine Änderung des Titels in der ersten Seite erscheint in der zweiten innerhalb von 3 s ohne Neuladen. Entfernt die erste Seite den Entwurf über die Liste, zeigt die zweite `briefing-gone` mit Link zur Liste. | Browser (End-to-End, `/verify`) |
| A19 | Konflikt: Hat das Formular ungespeicherte Änderungen, während ein anderer Tab speichert, antwortet das nächste `PUT` 409; das Formular zeigt `briefing-conflict` („Dieser Entwurf wurde in einem anderen Tab geändert.“). `briefing-conflict-load` übernimmt Werte und Revision des Servers; `briefing-conflict-keep` sendet die eigenen Werte mit der Revision des Servers (204). Eine Nachricht des `BroadcastChannel` ohne lokale Änderungen übernimmt den neuen Stand ohne Hinweis. | Test |
| A20 | Warnung beim Verlassen in allen fünf Geräteprojekten: Mit `network: { latencyMs: 1500 }` führt ein Klick auf „Aufträge“ direkt nach einer Eingabe ohne Dialog zur Liste der Aufträge, der Wert ist gespeichert. Nach gescheitertem Speichern (Fehlerquote 100 %) zeigt derselbe Klick `briefing-leave-dialog`; `briefing-leave-stay` bleibt im Formular mit dem Wert, `briefing-leave-confirm` verlässt es. In diesem Zustand löst das Schließen der Seite (`runBeforeUnload`) einen Dialog vom Typ `beforeunload` aus, im Zustand „Gespeichert“ nicht. | Browser (End-to-End, `/verify`) |
| A21 | Absenden in allen fünf Geräteprojekten: Ein Briefing `WEDDING` mit Bestandskunde (Auswahl über `briefing-customer-search` und `briefing-customer-option`) und eines `PORTRAIT` mit neuem Kunden führen über `briefing-submit` zu `/auftraege/<orderId>`; `orders-detail-title` zeigt den Titel, `orders-detail-customerName` den Kunden; die Meldung „Auftrag angelegt.“ erscheint; `/briefing` zeigt den Entwurf nicht mehr. Während des Absendens ist `briefing-submit` deaktiviert mit `aria-busy="true"`. | Browser (End-to-End, `/verify`) |
| A22 | Zustände: mit `network: { latencyMs: 1500 }` zuerst `briefing-list-loading` bzw. `briefing-loading` (Skeleton mit `role="status"`); `/briefing/abc` und eine unbekannte UUIDv7 zeigen `briefing-not-found` mit Link zur Liste ohne Anfrage bzw. nach 404; ein Lesefehler (503) zeigt `briefing-list-error` bzw. `briefing-error` mit Knopf „Erneut versuchen“, der neu lädt; ein gescheitertes Absenden mit 503 zeigt „Das Briefing wurde nicht abgeschickt.“ und lässt das Formular unverändert. | Browser (Laden, Nicht gefunden; End-to-End), Test (Fehler) |
| A23 | Bedienung in allen fünf Geräteprojekten: In `phone`, `tablet-portrait`, `tablet-landscape` sind alle Knöpfe, Felder, Optionen der Shooting-Art und `briefing-customer-option` mindestens 44 × 44 px groß, in `desktop` und `wide` mindestens 24 × 24 px. Ein ganzes Briefing gelingt nur mit der Tastatur (Tab, Pfeiltasten in Optionsgruppen, Leertaste, `Enter` in einem Textfeld wirkt wie „Weiter“), jeder Fokus ist sichtbar; Felder haben `inputmode` (`numeric`, `decimal`, `email`, `tel`). Die Seite scrollt in keinem Projekt waagerecht. | Browser (End-to-End, `/verify`) |
| A24 | Alle Texte stehen in `apps/web/src/features/briefing/messages/de.json` und `en.json`; `make lint` meldet keinen fehlenden und keinen unbenutzten Schlüssel; mit Sprache Englisch zeigen Stepper, Fehlerübersicht und Speicherstatus englische Texte. Jedes `data-testid` des Features beginnt mit `briefing-`, jeder Query-Schlüssel mit `briefing-drafts`, `customers` oder `orders`. Kein Import aus einem anderen Feature, kein Aufruf von `Intl`. | Aufruf (`make lint`, `grep`), Browser (End-to-End, Englisch, alle fünf Projekte) |

## Contracts

Keine. Alle Operationen stehen mit Schemas und Statuscodes im Katalog aus Spec 0002
(`packages/schema/src/openapi.ts`, `contracts/api/openapi.yaml`); diese Spec legt nur die Handler
an. Festlegungen innerhalb des Katalogs: Jedes angenommene `PUT` erhöht `revision` um 1; ein
ungültiges `draftId` antwortet bei `PUT` 400, bei `GET`, `DELETE` und Absenden 404 (wie `getOrder`
in Spec 0006, `deleteNote` in Spec 0010); ein unbekannter Bestandskunde beim Absenden ist 400
`customer.customerId` `INVALID_VALUE`, nicht 404 (404 gehört zum Entwurf im Pfad). Konsumenten:
`apps/web` (dieses Feature), später ein echtes Backend über die Datei.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 40, changed lines: 0
  medium  apps/web/e2e/briefing.spec.ts  (apps/**)
  medium  apps/web/src/features/briefing/Briefing.module.css  (apps/**)
  medium  apps/web/src/features/briefing/BriefingField.tsx  (apps/**)
  medium  apps/web/src/features/briefing/BriefingForm.test.tsx  (apps/**)
  medium  apps/web/src/features/briefing/BriefingForm.tsx  (apps/**)
  medium  apps/web/src/features/briefing/BriefingIcon.tsx  (apps/**)
  medium  apps/web/src/features/briefing/BriefingScreen.tsx  (apps/**)
  medium  apps/web/src/features/briefing/BriefingStepper.tsx  (apps/**)
  medium  apps/web/src/features/briefing/briefingSteps.test.ts  (apps/**)
  medium  apps/web/src/features/briefing/briefingSteps.ts  (apps/**)
  medium  apps/web/src/features/briefing/ConflictNotice.tsx  (apps/**)
  medium  apps/web/src/features/briefing/CustomerStep.tsx  (apps/**)
  medium  apps/web/src/features/briefing/DetailsStep.tsx  (apps/**)
  medium  apps/web/src/features/briefing/DraftListScreen.test.tsx  (apps/**)
  medium  apps/web/src/features/briefing/DraftListScreen.tsx  (apps/**)
  medium  apps/web/src/features/briefing/draftQueries.ts  (apps/**)
  medium  apps/web/src/features/briefing/ErrorSummary.tsx  (apps/**)
  medium  apps/web/src/features/briefing/formValues.test.ts  (apps/**)
  medium  apps/web/src/features/briefing/formValues.ts  (apps/**)
  medium  apps/web/src/features/briefing/LeaveDialog.tsx  (apps/**)
  medium  apps/web/src/features/briefing/messages/de.json  (apps/**)
  medium  apps/web/src/features/briefing/messages/en.json  (apps/**)
  medium  apps/web/src/features/briefing/ReviewStep.tsx  (apps/**)
  medium  apps/web/src/features/briefing/route.tsx  (apps/**)
  medium  apps/web/src/features/briefing/ScheduleStep.tsx  (apps/**)
  medium  apps/web/src/features/briefing/ShootTypeStep.tsx  (apps/**)
  medium  apps/web/src/features/briefing/submitDraft.ts  (apps/**)
  medium  apps/web/src/features/briefing/useDebouncedCallback.ts  (apps/**)
  medium  apps/web/src/features/briefing/useDraftAutosave.ts  (apps/**)
  medium  apps/web/src/features/briefing/useDraftSync.ts  (apps/**)
  medium  apps/web/src/features/briefing/useLeaveGuard.ts  (apps/**)
  low     docs/specs/0007-briefing-formular.md  (docs/**)
  medium  packages/mock-api/src/briefing/briefing-candidate.test.ts  (packages/**)
  medium  packages/mock-api/src/briefing/briefing-candidate.ts  (packages/**)
  medium  packages/mock-api/src/briefing/briefing.test.ts  (packages/**)
  medium  packages/mock-api/src/briefing/draft-store.ts  (packages/**)
  medium  packages/mock-api/src/briefing/handlers.ts  (packages/**)
  medium  packages/mock-api/src/customers/customer-store.ts  (packages/**)
  medium  packages/mock-api/src/customers/customers.test.ts  (packages/**)
  medium  packages/mock-api/src/customers/handlers.ts  (packages/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium oder low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, keine neue Version des IndexedDB-Schemas (der Store
`briefingDrafts` mit Index `updatedAt` besteht seit Version 2). Nach Offener Frage 1 kommt
`packages/mock-api/src/orders/order-store.ts` (medium, `packages/**`) hinzu; die Stufe bleibt
medium. Die Einstufung mit `--files-from` prüft keine Schlüsselwörter; die geplanten Zeilen
brauchen keines aus `keywords` in `harness/risk-matrix.yml`. Achtung beim Bau: Handler
`http.delete(…)`, Funktionen `deleteBriefingDraft` und `store.delete(draftId)`, nie „delete“ und
„from“ hintereinander, auch nicht in Testnamen („removes a draft“); kein Klassenname zum Kürzen
langer Titel mit dem Schlüsselwort, sondern `text-overflow: ellipsis` in einer Klasse `title`;
Playwright mit `locator.evaluate` statt `$eval(`; die Datei der Design-Variablen wird in Code und
Tests nicht mit Namen genannt; kein `dangerouslySetInnerHTML`. Taucht doch ein Schlüsselwort auf,
steigt die Stufe auf high; `/implement` hält dann an. Sicherheit (Review ab medium): Eingaben
prüft ein striktes Zod-Schema vor dem ersten Datenbankzugriff (A3.1); Texte des Briefings
erscheinen nur als Textknoten in React; `BroadcastChannel` trägt nur Id und Revision, keine
Werte, und der Empfänger liest den Entwurf über die API mit Schema-Prüfung; Daten verlassen den
Browser nicht (ADR 0004).
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Stufe medium ist (Bedingung 1); keine Abhängigkeit hinzukommt, nur die
Browser-APIs `BroadcastChannel` und `beforeunload` und `useBlocker` aus dem vorhandenen React
Router (Bedingung 2); sich kein Contract ändert (Bedingung 3); die Entscheidungen lokal zu
`briefing` und `customers` bleiben (Bedingung 4: Abgleich zwischen Tabs, Formularzustand und
`submitDraft` liegen nur im Feature); und keine Regel verletzt wird (Bedingung 5): Serverdaten in
TanStack Query mit Invalidierung nach Schreiben (A7.1, A7.2, ADR 0006), Formularwerte als lokaler
Zustand der Komponente, Bausteine aus `apps/web/src/ui/` und fehlende Teile als eigenes HTML im
Feature (ADR 0007), eine Transaktion je Anfrage auch beim Absenden über drei Stores (A3.3),
Prüfen der Revision und Schreiben atomar (A4.4), Schreiben in `customers` nur über
`customers/` (A1.4). Für `orders` ist A1.4 nur mit der Antwort auf Offene Frage 1 erfüllt;
Variante B dort wäre eine Abweichung von A1.4 und bräuchte ein ADR (Bedingung 5).

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit, keine Änderung an Schema, Vertrag, IndexedDB (Version 2), `apps/web/src/api/`, `apps/web/src/ui/`: Handler nach Katalog 0002; jedes angenommene `PUT` erhöht `revision` um 1; Absenden in einer Transaktion über `briefingDrafts`, `customers`, `orders` (neuer Kunde inline, Auftrag `REQUESTED`, Entwurf entfällt; Offene Fragen 1 und 2).
- Neue Schreibfunktionen beim Eigentümer (A1.4): `insertCustomer(transaction, input, now)` in `customers/customer-store.ts` für `POST /api/customers` und das Absenden; für Aufträge `insertOrder` in `orders/order-store.ts` nach Offener Frage 1.
- Zweiter Tab über `BroadcastChannel` `studio-cockpit.briefing-drafts` (`{ draftId, revision }`) plus Neuladen bei Fokus, 409 mit Konflikthinweis; kein `storage`-Event (Entwürfe liegen in IndexedDB, nicht in `localStorage`), kein reines Neuladen bei Fokus (zwei sichtbare Fenster nebeneinander bekommen keinen Fokuswechsel).
- Formular ohne Bibliothek: Rohwerte je Feld als lokaler Zustand in `BriefingForm`, Umrechnung in `formValues.ts`, Prüfung mit `Briefing` und `BriefingDraftValues`; eigene Felder in `BriefingField.tsx`, weil `Field` aus `ui/` nur `valueMissing` und `typeMismatch` zeigt und kein Auswahlfeld, keine Optionsgruppe und kein `<textarea>` hat.
- `submitDraft.ts` liest die Antwort des Absendens selbst (`Created`, `Problem` mit `invalidParams`) und wirft sonst `ApiError` aus `api/http.ts`, weil `sendJson` keinen Körper liefert; Kandidat-Bildung in Browser (`briefingSteps.ts`) und Mock-API (`briefing-candidate.ts`) mit denselben Tabellenfällen (Offene Frage 3).

Dateien:

- `packages/mock-api/src/briefing/handlers.ts`: neu, `GET /api/briefing-drafts`, `GET`, `PUT`, `DELETE /api/briefing-drafts/:draftId`, `POST /api/briefing-drafts/:draftId/submit` mit `withProblemDetails`, `safeParse(..., { reportInput: true })`, `validationProblem`
- `packages/mock-api/src/briefing/draft-store.ts`: neu, `readDraftPage`, `readDraft`, `putDraft(database, draftId, input, now)` mit Ergebnis `created`, `updated` oder `RevisionConflict`, `deleteDraft` mit `DraftNotFound`, `submitDraft(database, draftId, now, createId)` mit Ergebnis Auftrags-Id, `DraftNotFound`, `BriefingInvalid` (Zod-Fehler) oder `CustomerMissing`; je eine Transaktion
- `packages/mock-api/src/briefing/briefing-candidate.ts`: neu, `briefingCandidate(values)`: reine Funktion von `BriefingDraftValues` zum Kandidaten für `Briefing`
- `packages/mock-api/src/briefing/briefing-candidate.test.ts`: neu, Tabelle je Shooting-Art und Kunden-Typ
- `packages/mock-api/src/briefing/briefing.test.ts`: neu, Handler über `fetch` gegen `createServer()`
- `packages/mock-api/src/customers/handlers.ts`: ändern, `POST /api/customers` mit `CustomerInput`
- `packages/mock-api/src/customers/customer-store.ts`: ändern, `insertCustomer(transaction, input, now)` für eine `readwrite`-Transaktion, die `customers` enthält; `createCustomer(database, input, now)` für den Handler
- `packages/mock-api/src/customers/customers.test.ts`: ändern, Fälle zu `POST`
- `apps/web/src/features/briefing/route.tsx`: neu, `route` `/briefing` mit Index `DraftListScreen` und Kind `:draftId` `BriefingScreen`; `navigation` (`namespace` `briefing`, `labelKey` `navigation.label`, `icon` `BriefingIcon`, `order` 3)
- `apps/web/src/features/briefing/BriefingIcon.tsx`: neu, Inline-SVG mit `aria-hidden`
- `apps/web/src/features/briefing/DraftListScreen.tsx`: neu, Liste, „Neues Briefing“, „Fortsetzen“, „Entfernen“ mit „Rückgängig“, Hinweis über 100, Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/briefing/DraftListScreen.test.tsx`: neu
- `apps/web/src/features/briefing/BriefingScreen.tsx`: neu, liest den Entwurf (`draftId` mit `Id` geprüft), Zustände laden, Fehler, nicht gefunden, abgeschickt oder entfernt; rendert `BriefingForm` mit `key` = Id
- `apps/web/src/features/briefing/BriefingForm.tsx`: neu, Rohwerte, aktueller Schritt, Feldfehler, Fehlerübersicht, „Weiter“, „Zurück“, Absenden, Fokusführung
- `apps/web/src/features/briefing/BriefingForm.test.tsx`: neu, Testing Library gegen die Handler aus Schritt 1
- `apps/web/src/features/briefing/BriefingStepper.tsx`: neu, Liste der Schritte (`aria-current="step"`) und kompakte Anzeige unter 600 px
- `apps/web/src/features/briefing/ShootTypeStep.tsx`: neu, Optionsgruppe der fünf Arten
- `apps/web/src/features/briefing/CustomerStep.tsx`: neu, Kunden-Typ, Suche (`GET /api/customers?q=&sort=NAME&pageSize=20`, Debounce 300 ms) mit Optionen, Felder für neuen Kunden
- `apps/web/src/features/briefing/ScheduleStep.tsx`: neu, Titel, Termin (`datetime-local`), Dauer, Ort
- `apps/web/src/features/briefing/DetailsStep.tsx`: neu, Felder der Shooting-Art, Honorar, Notiz
- `apps/web/src/features/briefing/ReviewStep.tsx`: neu, Zusammenfassung mit `formatDateTime` und `formatCurrency` aus `useFormat()`, „Ändern“ je Abschnitt, „Briefing absenden“
- `apps/web/src/features/briefing/BriefingField.tsx`: neu, Beschriftung, `input`, `select` oder `textarea`, Beschreibung, Fehlertext mit `id`, `aria-invalid`, `aria-describedby`
- `apps/web/src/features/briefing/ErrorSummary.tsx`: neu, Kasten mit `tabIndex={-1}`, Überschrift mit Anzahl, Links je Fehler
- `apps/web/src/features/briefing/ConflictNotice.tsx`: neu, Hinweis mit „Andere Version laden“ und „Meine Version behalten“
- `apps/web/src/features/briefing/LeaveDialog.tsx`: neu, `Dialog` aus `apps/web/src/ui/` mit „Bleiben“ und „Trotzdem verlassen“
- `apps/web/src/features/briefing/useLeaveGuard.ts`: neu, `useBlocker` und `beforeunload` nach Speicherstand; bei `pending` oder `saving` erst speichern, dann `proceed()`
- `apps/web/src/features/briefing/useDraftAutosave.ts`: neu, Debounce 800 ms, `flush()`, Mutation `PUT` mit `scope: { id: 'briefing-draft-<draftId>' }`, Revision, Speicherstand, Konflikt bei 409
- `apps/web/src/features/briefing/useDraftSync.ts`: neu, `BroadcastChannel` öffnen und schließen im Effekt, senden nach Speichern, Absenden, Entfernen; beim Empfang `invalidateQueries({ queryKey: ['briefing-drafts'] })`
- `apps/web/src/features/briefing/useDebouncedCallback.ts`: neu, Debounce mit `flush` und `cancel` (die Fassung in `features/orders/` ist ein Wert-Debounce eines anderen Features)
- `apps/web/src/features/briefing/draftQueries.ts`: neu, Query-Schlüssel `['briefing-drafts', 'list', query]`, `['briefing-drafts', 'detail', draftId]`, `['customers', 'list', query]`, `['customers', 'detail', customerId]`; Mutationen anlegen, entfernen, wiederherstellen, absenden mit Invalidierung
- `apps/web/src/features/briefing/submitDraft.ts`: neu, `POST …/submit` mit `fetch`; 201 `Created.parse`, 400 `Problem.parse` mit `invalidParams`, sonst `ApiError`
- `apps/web/src/features/briefing/briefingSteps.ts`: neu, Schritte und Felder je Schritt und Art, `briefingCandidate`, Zod-Fehler zu `{ name, code }` (Regeln wie `validationProblem`), Name zu Feld und Schritt
- `apps/web/src/features/briefing/briefingSteps.test.ts`: neu, Tabellen
- `apps/web/src/features/briefing/formValues.ts`: neu, Rohwerte zu `BriefingDraftValues` und zurück: `datetime-local` zu RFC 3339 mit Offset der Zeitzone des Browsers, Honorar-Text (Komma oder Punkt, höchstens zwei Nachkommastellen) zu `amountMinor`, ganze Zahlen, leere Texte entfallen; Werte, die `BriefingDraftValues` ablehnt, entfallen mit Fehler
- `apps/web/src/features/briefing/formValues.test.ts`: neu, Tabellen
- `apps/web/src/features/briefing/Briefing.module.css`: neu, Layout je Breite, Größen aus `var(--size-target)`, Abstände und Farben aus Variablen, `overflow-wrap: anywhere`
- `apps/web/src/features/briefing/messages/de.json`: neu
- `apps/web/src/features/briefing/messages/en.json`: neu
- `apps/web/e2e/briefing.spec.ts`: neu
- `docs/specs/0007-briefing-formular.md`: neu
- `packages/mock-api/src/orders/order-store.ts`: ändern, `insertOrder(transaction, order)` (Offene Frage 1)
- `docs/roadmap.md`: ändern, 0013 nach Welle 8, 0014 und 0015 nach Welle 9 (Freigabe der Welle 7)

Testids (Präfix `briefing-`): `briefing-list`, `briefing-list-loading`, `briefing-list-error`,
`briefing-list-retry`, `briefing-list-empty`, `briefing-list-more`, `briefing-new`,
`briefing-draft-item` (mit `data-draft-id`), `briefing-draft-title`, `briefing-draft-step`,
`briefing-draft-updated`, `briefing-draft-continue`, `briefing-draft-remove`, `briefing-form`,
`briefing-loading`, `briefing-error`, `briefing-retry`, `briefing-not-found`, `briefing-gone`,
`briefing-stepper`, `briefing-step` (mit `data-step`), `briefing-step-compact`,
`briefing-step-heading`, `briefing-shoot-type-<SHOOT_TYPE>`, `briefing-customer-kind-existing`,
`briefing-customer-kind-new`, `briefing-customer-search`, `briefing-customer-option` (mit
`data-customer-id`), `briefing-customer-selected`, `briefing-field-<name>` und
`briefing-field-error-<name>` (Punkte im Namen als `-`, z. B. `briefing-field-customer-name`),
`briefing-error-summary`, `briefing-error-summary-link`, `briefing-save-status`,
`briefing-save-retry`, `briefing-conflict`, `briefing-conflict-load`, `briefing-conflict-keep`,
`briefing-leave-dialog`, `briefing-leave-stay`, `briefing-leave-confirm`, `briefing-back`,
`briefing-next`, `briefing-submit`, `briefing-review`, `briefing-review-edit` (mit `data-step`).

Schritte:

1. `packages/mock-api/src/customers/`: `insertCustomer`, `createCustomer`, `POST` im Handler
   (Körper wie in `notes/handlers.ts` lesen: ungültiges JSON zählt als fehlender Körper; Id mit
   `v7()`). Tests zu A7.
2. `packages/mock-api/src/briefing/`: `briefing-candidate.ts` mit Tabellen-Tests; `draft-store.ts`
   und `handlers.ts`. `PUT`: Pfad mit `z.object({ draftId: Id })` (400), Körper mit
   `BriefingDraftInput`, dann eine `readwrite`-Transaktion auf `briefingDrafts`: Revision
   vergleichen (409 über `problemResponse(409, 'REVISION_CONFLICT', …)`), anlegen oder ändern.
   Absenden: eine `readwrite`-Transaktion über `briefingDrafts`, `customers`, `orders`; nach dem
   Lesen des Entwurfs nur synchrone Arbeit und Anfragen an dieselbe Transaktion (kein `await`
   außerhalb von IndexedDB, sonst schließt sie); bei einem Fehler `transaction.abort()`; Auftrag
   über `insertOrder` (Offene Frage 1). Tests zu A1 bis A6 und A8.
3. `briefingSteps.ts` und `formValues.ts` mit Tabellen-Tests (A12, A14, A16: gleiche Fälle wie
   `briefing-candidate.test.ts`).
4. `draftQueries.ts`, `submitDraft.ts`, `useDebouncedCallback.ts`, `useDraftAutosave.ts`:
   Revision aus dem gelesenen Entwurf, nach 201/204 lokal plus 1; nach 409 `GET` und Zustand
   `conflict`; nach 404 Zustand „abgeschickt oder entfernt“; Fehler 503 oder Netzwerkfehler setzen
   `failed`, die nächste Eingabe oder „Erneut versuchen“ speichert erneut.
5. `useDraftSync.ts`: Kanal je Seite, Nachricht nach Erfolg; beim Empfang Invalidierung; das
   Formular übernimmt neue Serverdaten nur im Speicherstand `saved` ohne nicht speicherbare
   Eingaben.
6. `useLeaveGuard.ts` und `LeaveDialog.tsx`: `useBlocker(({ currentLocation, nextLocation }) =>
   unsaved && currentLocation.pathname !== nextLocation.pathname)`; `beforeunload` mit
   `preventDefault()` nur im Zustand ungespeichert; nach dem Absenden kein Blocker.
7. Oberfläche: `BriefingField`, `ErrorSummary`, Schritte, `BriefingStepper`, `BriefingForm`,
   `ConflictNotice`, `BriefingScreen`, `DraftListScreen`, `route.tsx`, `BriefingIcon`, CSS,
   `messages/`. Fokus: nach Schrittwechsel auf `briefing-step-heading` (`tabIndex={-1}`), bei
   Fehlern auf `briefing-error-summary`, nach Klick auf einen Link auf das Feld. Optionsgruppen als
   `<fieldset>` mit `<legend>` und `<input type="radio">`. Tests in `BriefingForm.test.tsx` und
   `DraftListScreen.test.tsx` (A12, A14, A16, A19, A22).
8. `apps/web/e2e/briefing.spec.ts` (A9 bis A13, A15, A17, A18, A20 bis A24). Zweiter Tab über
   `context.newPage()` im selben Kontext; Fehlerquote über `/dashboard`,
   `widget-network-simulator-error-rate` `selectOption('100')`, dann `page.goBack()` wie
   `uploads.spec.ts`; Touch über `locator.tap()`; Größen über `boundingBox()`; Anzahl der `PUT`
   über `page.on('request')` (MSW im Browser sieht der Test als `fetch` der Seite);
   `beforeunload` über `page.close({ runBeforeUnload: true })` und `page.once('dialog')`.
   `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/briefing/briefing.test.ts`: lists drafts by update time in both directions; breaks ties by id; returns the requested page; rejects invalid list queries (Tabelle) |
| A2 | `packages/mock-api/src/briefing/briefing.test.ts`: creates a draft with revision one; raises the revision with every accepted change; answers a conflict for a stale revision (Tabelle); answers not found for an unknown or malformed draft id |
| A3 | `packages/mock-api/src/briefing/briefing.test.ts`: rejects invalid drafts with validation problems (Tabelle); leaves the store unchanged after a rejected write; accepts incomplete values |
| A4 | `packages/mock-api/src/briefing/briefing.test.ts`: removes a draft; answers not found for a removed, unknown or malformed draft id |
| A5 | `packages/mock-api/src/briefing/briefing.test.ts`: submits a draft with an existing customer; submits a draft with a new customer; ignores values of another shoot type; `packages/mock-api/src/briefing/briefing-candidate.test.ts`: builds the candidate for every shoot type and customer kind |
| A6 | `packages/mock-api/src/briefing/briefing.test.ts`: rejects incomplete drafts with validation problems (Tabelle); rejects an unknown existing customer; writes nothing after a rejected submit; answers not found for an unknown or malformed draft id |
| A7 | `packages/mock-api/src/customers/customers.test.ts`: creates a customer; rejects invalid customers with validation problems (Tabelle) |
| A8 | `packages/mock-api/src/status/status.test.ts`: registers the handlers of every feature directory (unverändert grün); Aufruf: `grep -c withProblemDetails` gleich der Zahl der Resolver in beiden `handlers.ts`, `grep "reportInput: true"`; `grep -rn "objectStore('orders')\|objectStore('customers')" packages/mock-api/src/briefing` ohne Treffer |
| A9 | `apps/web/e2e/briefing.spec.ts`: shows the briefing entry after the orders entry; shows the empty list of drafts |
| A10 | `apps/web/e2e/briefing.spec.ts`: creates a draft and lists it; continues a draft at its step; removes a draft and restores it with undo |
| A11 | `apps/web/e2e/briefing.spec.ts`: moves through the steps and focuses the step heading |
| A12 | `apps/web/e2e/briefing.spec.ts`: shows the fields of the chosen shoot type; keeps the value of another shoot type; `apps/web/src/features/briefing/briefingSteps.test.ts`: lists the fields of each step for every shoot type (Tabelle) |
| A13 | `apps/web/e2e/briefing.spec.ts`: shows the error summary and moves focus to a field from its link |
| A14 | `apps/web/src/features/briefing/BriefingForm.test.tsx`: maps invalid params of the server to fields and steps; `apps/web/src/features/briefing/briefingSteps.test.ts`: maps issue paths and codes like the mock api (Tabelle) |
| A15 | `apps/web/e2e/briefing.spec.ts`: saves the draft after a pause and resumes it after a reload |
| A16 | `apps/web/src/features/briefing/BriefingForm.test.tsx`: sends changes in order with rising revisions; sends nothing without a change; keeps rejected values out of the saved draft; `apps/web/src/features/briefing/formValues.test.ts`: converts raw values (Tabelle) |
| A17 | `apps/web/e2e/briefing.spec.ts`: shows a failed save and saves again after the error rate is zero |
| A18 | `apps/web/e2e/briefing.spec.ts`: updates the draft in a second tab; shows a removed draft as gone in a second tab |
| A19 | `apps/web/src/features/briefing/BriefingForm.test.tsx`: shows the conflict notice after a stale save; loads the other version; keeps the own version; takes a broadcast update without local changes |
| A20 | `apps/web/e2e/briefing.spec.ts`: leaves after a pending save without a dialog; asks before leaving after a failed save; warns before unload only with unsaved changes |
| A21 | `apps/web/e2e/briefing.spec.ts`: submits a wedding with an existing customer; submits a portrait with a new customer |
| A22 | `apps/web/e2e/briefing.spec.ts`: shows the loading states; shows not found for an unknown draft; `apps/web/src/features/briefing/DraftListScreen.test.tsx`: shows the error state and loads again on retry; `apps/web/src/features/briefing/BriefingForm.test.tsx`: keeps the form after a failed submit |
| A23 | `apps/web/e2e/briefing.spec.ts`: sizes the controls for the pointer of the device; completes a briefing with the keyboard only; does not scroll the page horizontally |
| A24 | Aufruf: `make lint`; `grep -o 'data-testid="[^"]*"' -r apps/web/src/features/briefing` nur mit Präfix `briefing-`; `grep -rn "queryKey" apps/web/src/features/briefing`; `grep -rn "Intl\.\|features/orders\|features/widgets" apps/web/src/features/briefing` ohne Treffer; `apps/web/e2e/briefing.spec.ts`: shows the form in english |

Testdaten-Zustände: Vitest: `fresh` (neue `IDBFactory` je Test); `packages/mock-api` nutzt
`applyTestState('example-data', { now })` mit festem `NOW` für Bestandskunden; Entwürfe, Kunden
und Aufträge entstehen nur über die Handler, nie von Hand; `buildCustomer` nur für Körper und
erwartete Werte; `now` und `random` von `createId` sind feste Werte des Tests; Fehler über
`server.use(...)` mit 503 `SERVICE_UNAVAILABLE`, `HttpResponse.error()`, 409 und 400 (A14);
Debounce mit `vi.useFakeTimers({ shouldAdvanceTime: true })` (T4.1, T4.2); `BroadcastChannel` in
jsdom über `globalThis.BroadcastChannel` von Node (prüfen beim Bau; fehlt es, bleibt A19 für den
Empfang beim End-to-End-Fall A18). End-to-End: neuer Browser-Kontext je Test mit
`example-data` (60 Kunden), `network: { latencyMs: 1500 }` für A15, A20, A22 über
`apps/web/e2e/fixtures.ts` (unverändert); Fehlerquote 100 % für A17 und A20 erst nach dem Laden
über die Karte „Netzwerk-Simulator“. Kein neuer Testdaten-Zustand.
Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Auftrag schreiben beim Absenden (A1.4): `packages/mock-api/src/orders/` exportiert nur
  `readOrderPage`, `readOrder`, `patchOrder`, keine Funktion zum Anlegen. A: neue Funktion
  `insertOrder(transaction, order)` in `packages/mock-api/src/orders/order-store.ts` (nur
  Ergänzung, bestehende Funktionen unverändert; die Datei gehört weder zu 0012 noch zu 0013);
  dann kommen `packages/mock-api/src/orders/order-store.ts` (ändern) unter `Dateien:` und die
  Roadmap-Zeile 0007 (Bereiche um `packages/mock-api/src/orders/` (`insertOrder`)) mit
  `docs/roadmap.md` hinzu. B: der Briefing-Handler schreibt den Store `orders` selbst;
  Abweichung von A1.4 mit ADR. Empfehlung: A. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Neuer Kunde: A: Der Entwurf hält den neuen Kunden (`kind` `NEW`), das Absenden legt Kunde
  und Auftrag in einer Transaktion an (kein verwaister Kunde bei Abbruch, `Briefing` sieht das
  so vor); `POST /api/customers` entsteht nach Katalog und Roadmap, das Formular ruft ihn nicht.
  B: „Neuer Kunde“ ruft sofort `POST /api/customers` und speichert danach `kind` `EXISTING` mit
  der neuen Id; zwei Anfragen, ein Kunde bleibt auch bei verworfenem Entwurf. Empfehlung: A. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Kandidat und Fehlercodes doppelt: `briefingCandidate` und die Zuordnung Zod-Fehler zu
  `{ name, code }` stehen in der Mock-API (`briefing-candidate.ts`, `platform/problem.ts`) und im
  Feature (`briefingSteps.ts`), weil `packages/schema` und `apps/web/src/api/` in dieser Welle
  nicht geändert werden und ein Feature keinen Code der Mock-API importieren soll (die Mock-API
  steht für ein späteres Backend). Empfehlung: zwei Fassungen mit denselben Tabellenfällen; eine
  spätere Spec zieht `briefingCandidate` nach `packages/schema/src/briefing.ts` und eine Funktion
  mit Antwortkörper (`Created`, `invalidParams`) nach `apps/web/src/api/http.ts`. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] A9 aktiver Eintrag auf `/briefing/<id>`: Die Shell-Navigation (0012) nutzt `<NavLink end>`,
  der Eintrag ist daher auf `/briefing/<id>` nicht aktiv; die Shell liegt außerhalb des Plans.
  A: Eintrag nur auf `/briefing` aktiv prüfen, A9 anpassen, Korrektur der Shell später. B: `end`
  in der Shell-Navigation entfernen (Datei außerhalb des Plans). Empfehlung: A. → Wie empfohlen;
  die Shell bleibt unberührt. (Morten Möller, 2026-12-08)
- [x] A17 Erneut versuchen nach 0 %: Die Fehlerquote lässt sich nur auf dem Dashboard ändern;
  das Verlassen mit ungespeicherten Werten verwirft sie nach dem Dialog, `briefing-save-retry`
  ist nach 0 % nicht mehr erreichbar. A: Test prüft, dass „Erneut versuchen“ bei 100 % erneut
  sendet und „Nicht gespeichert“ bleibt, dann Verlassen über den Dialog, 0 %, Rückkehr, erneute
  Eingabe, „Gespeichert“ und Neuladen. B: ungespeicherte Werte über ein Remount halten
  (`sessionStorage`), neues Verhalten. Empfehlung: A. → Wie empfohlen. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `briefing.spec.ts` auf allen fünf Geräteprojekten; vorhandene Specs
  `orders`, `uploads`, `dashboard`, `widget-network-simulator`, `shell`, `start`, `demo`,
  `gallery`, `unsupported-browser`, `widget-*` unverändert grün; `shell.spec.ts` mit dem neuen
  Navigationseintrag)
- betroffene Tests: `packages/mock-api/src/briefing/*.test.ts`,
  `packages/mock-api/src/customers/customers.test.ts`,
  `packages/mock-api/src/status/status.test.ts`, `apps/web/src/app/router.test.tsx`
  (Navigationseinträge nach `order`), `apps/web/src/features/briefing/*.test.ts(x)`
- Aufrufe: `make lint`, `grep` zu A8 und A24
- Browser: `/briefing` und `/briefing/<id>` auf allen fünf Geräteprojekten über `make e2e`
  (A9 bis A13, A15, A17, A18, A20 bis A24), `/auftraege/<orderId>` nach dem Absenden; im
  Vorschau-Deploy auf Phone und Desktop ein Briefing anlegen, neu laden, in einem zweiten Tab
  öffnen und absenden

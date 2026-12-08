---
id: "0002"
title: Vertrag und Datenmodell
status: Review
risk: high
adrs: ["0002", "0003"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Vertrag und Datenmodell

## Ziel

Die Feature-Specs 0005 bis 0011 brauchen ein festes Datenmodell und einen Vertrag, bevor ihre
Handler und Ansichten entstehen; ihre Bereiche enthalten `packages/schema` nicht. Diese Spec
legt die Zod-Schemas für Kunde, Auftrag, Briefing, Briefing-Entwurf, Dashboard-Layout, Notiz und
Foto mit den Endpunkten der API fest, hebt das IndexedDB-Schema auf Version 2 mit einem
Upgrade-Schritt und erzeugt daraus `contracts/api/openapi.yaml`, die das Gate `drift` aktuell
hält. Gelöst ist es, wenn `make check` mit aktivem Gate `drift` grün ist und jede spätere Spec
ihre Handler gegen vorhandene Schemas und Object Stores schreibt.

## Scope

### Enthalten

- Zod-Schemas in `packages/schema` für die Datensätze `Customer`, `Order`, `BriefingDraft`,
  `DashboardLayout`, `Note`, `Photo`, für `Briefing` (Werte des abgeschickten Formulars), für
  Listen-Abfragen und Seiten (eine Konvention für alle Listen, A2.6) und für die Körper von
  Anfragen und Antworten der Endpunkte unter `Contracts`.
- Grenzwerte als Konstanten im Schema: Längen von Texten, `PHOTO_MAX_BYTES`,
  `PHOTOS_PER_ORDER_MAX`, erlaubte Medientypen für Fotos, höchstens 24 Widgets je Layout.
- Erweiterung von `ErrorCode` um die Codes der späteren Specs und `invalidParams` in `Problem`
  für Validierungsfehler (A2.3).
- Der Katalog der Endpunkte als OpenAPI-Dokument (`packages/schema/src/openapi.ts`), der
  Generator `scripts/generate-openapi.ts`, das Make-Target `contracts` und
  `contracts_generate_target: contracts` in `harness/config.yml`.
- IndexedDB-Schema Version 2: Object Stores und Indexe für alle Datensätze, Upgrade-Schritt von
  Version 1, der den Store `meta` und seine Daten erhält.
- `project-rules/backend.md` und `docs/architecture/overview.md` nennen Schema-Version 2, die
  Stores und die erzeugte OpenAPI-Datei.

### Nicht enthalten

- Handler der Endpunkte: 0006 (Aufträge, Kunden), 0007 (Briefing), 0008 (Layout), 0010
  (Notizen), 0011 (Fotos). Ein Endpunkt aus dem Katalog ohne Handler antwortet bis dahin 404
  über den vorhandenen Rückfall-Handler.
- Beispieldaten, Zurücksetzen, Netzwerk-Simulator, Builder für Tests (0005). Die Einstellungen
  des Netzwerk-Simulators und der Zustand der Beispieldaten liegen im vorhandenen Store `meta`
  unter eigenen Schlüsseln und brauchen keine neue Schema-Version.
- Jede Datei unter `apps/web/` (Bereich von 0003). `apps/web` nutzt die neuen Schemas erst in
  den Feature-Specs.
- Weitere Abhängigkeiten außer `yaml` als Entwicklungs-Abhängigkeit der Wurzel; `zod-openapi`
  ist seit 0001 installiert.
- Ein Glossar-Eintrag per `/domain` (eigener Schritt vor der Freigabe, siehe `Begriffe`).

## Begriffe

Das Glossar ist leer. Alle Fachbegriffe dieser Spec sind neu, mit /domain ins Glossar.

| Begriff | Bedeutung hier |
|---|---|
| Kunde | Person oder Firma, für die die Fotografin Aufträge ausführt (`Customer`). Neu, mit /domain ins Glossar |
| Auftrag | Ein vereinbartes Shooting für einen Kunden mit Termin, Ort, Honorar und Status (`Order`). Neu, mit /domain ins Glossar |
| Auftragsstatus | Stand eines Auftrags: `REQUESTED`, `CONFIRMED`, `IN_PROGRESS`, `DELIVERED`, `CANCELLED` (`OrderStatus`). Neu, mit /domain ins Glossar |
| Shooting-Art | Art des Shootings: `PORTRAIT`, `WEDDING`, `EVENT`, `PRODUCT`, `REAL_ESTATE` (`ShootType`). Neu, mit /domain ins Glossar |
| Honorar | Betrag, den der Kunde für den Auftrag zahlt, in Cent als ganze Zahl mit Währung (`Money`). Neu, mit /domain ins Glossar |
| Briefing | Die Angaben des Formulars, aus denen ein Auftrag entsteht, mit Feldern je Shooting-Art (`Briefing`). Neu, mit /domain ins Glossar |
| Briefing-Entwurf | Ein noch nicht abgeschicktes Briefing mit unvollständigen Werten, aktuellem Schritt und Revision (`BriefingDraft`). Neu, mit /domain ins Glossar |
| Dashboard-Layout | Anordnung der Widgets für eine Geräteklasse (`DashboardLayout`). Neu, mit /domain ins Glossar |
| Widget | Eine Karte im Dashboard mit Typ, Position und Größe im Raster (`WidgetPlacement`, `WidgetType`). Neu, mit /domain ins Glossar |
| Geräteklasse | `PHONE`, `TABLET`, `DESKTOP`, `WIDE` (`Breakpoint`). Neu, mit /domain ins Glossar |
| Notiz | Kurzer Text der Fotografin im Widget „Notizen“ (`Note`). Neu, mit /domain ins Glossar |
| Foto | Ein hochgeladenes Referenzfoto an einem Auftrag: Metadaten (`Photo`) und Inhalt (`PhotoContent`, nur in IndexedDB). Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Schema-Version | `SCHEMA_VERSION` in `packages/mock-api/src/db/database.ts`, die Versionsnummer der IndexedDB |
| Endpunkt-Katalog | Die Pfade und Operationen in `packages/schema/src/openapi.ts`, aus denen die OpenAPI-Datei entsteht |
| Revision | Ganze Zahl ab 1 an einem Briefing-Entwurf; eine Änderung mit veralteter Revision antwortet 409 `REVISION_CONFLICT` |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `make contracts` schreibt `contracts/api/openapi.yaml` als OpenAPI 3.1.0 aus den Schemas in `packages/schema`. Zwei Läufe hintereinander erzeugen dieselben Bytes; die Datei enthält keinen Zeitstempel, beginnt mit einem Kommentar, der Quelle (`packages/schema/src/openapi.ts`) und Generator (`make contracts`) nennt (`contracts/README.md`), und ergibt mit `yaml` gelesen dasselbe Dokument wie `createOpenApiDocument()`. | Test, Aufruf |
| A2 | `harness/config.yml` hat `contracts_generate_target: contracts`. `make drift` ist auf dem Stand des Pull Requests erfolgreich. Nach dem Ändern eines Feldes in einem Schema ohne `make contracts` endet `make drift` mit einem Fehler und nennt `contracts/api/openapi.yaml`. | Aufruf |
| A3 | Die OpenAPI-Datei enthält unter `components.schemas` mindestens `Customer`, `Order`, `OrderListItem`, `Briefing`, `BriefingDraft`, `DashboardLayout`, `Note`, `Photo`, `Problem`, `DemoStatus` und jede Operation aus der Tabelle unter `Contracts` mit Methode, Pfad, Parametern und den Statuscodes dort. Jede Fehlerantwort verweist auf `Problem` mit `application/problem+json`. | Test |
| A4 | Jede Eigenschaft in der OpenAPI-Datei ist camelCase, jeder Enum-Wert UPPER_SNAKE_CASE, jedes Zeitfeld (`*At`) hat das Format `date-time`, und kein Geldbetrag ist eine Zahl mit Nachkommastellen (`amountMinor` ist `integer`) (A2.2). | Test |
| A5 | Jedes Datensatz-Schema (`Customer`, `Order`, `BriefingDraft`, `DashboardLayout`, `Note`, `Photo`) nimmt ein gültiges Beispiel an und lehnt ab: fehlendes Pflichtfeld, Id, die keine UUIDv7 ist, Zeit ohne Offset, unbekannten Enum-Wert, zu langen Text, `amountMinor` mit Nachkommastellen. | Test |
| A6 | `Briefing` verlangt je Shooting-Art die zugehörigen Felder (zum Beispiel `guestCount` bei `WEDDING`, `productCount` bei `PRODUCT`) und lehnt Felder einer anderen Art ab. `customer` ist entweder `{ kind: EXISTING, customerId }` oder `{ kind: NEW, name, ... }`. `BriefingDraft.values` nimmt unvollständige Werte an. | Test |
| A7 | `PhotoUpload` lehnt einen Medientyp außer `image/jpeg`, `image/png`, `image/webp` und eine Datei größer als `PHOTO_MAX_BYTES` (5 MiB) ab. `PHOTOS_PER_ORDER_MAX` ist 20. | Test |
| A8 | Die Listen-Abfragen für Aufträge, Kunden und Notizen bauen auf demselben `ListQuery` auf: `page` ab 1 (Standard 1), `pageSize` 1 bis 100 (Standard 25), `sort` aus dem Enum der Liste, `direction` `ASC` oder `DESC`. Zahlen als Text aus der URL werden angenommen. Jede Liste antwortet mit `Page`: `items`, `page`, `pageSize`, `totalItems`, `totalPages`. | Test |
| A9 | `ErrorCode` enthält `NOT_FOUND`, `INTERNAL_ERROR`, `VALIDATION_FAILED`, `REVISION_CONFLICT`, `PHOTO_TOO_LARGE`, `PHOTO_TYPE_NOT_ALLOWED`, `PHOTO_LIMIT_REACHED`, `SERVICE_UNAVAILABLE`. `Problem` nimmt optional `invalidParams` an (Liste aus `name` und `code`). Die vorhandene 404-Antwort für unbekannte Pfade besteht weiter die Prüfung gegen `Problem`. | Test |
| A10 | Eine neue Datenbank öffnet mit Schema-Version 2 und hat die Stores und Indexe aus der Tabelle unter `Umsetzung`. `GET /api/status` liefert `schemaVersion` 2. | Test |
| A11 | Eine Datenbank in Version 1 mit einem Datensatz im Store `meta` öffnet nach dem Upgrade in Version 2; der Datensatz ist unverändert, die neuen Stores und Indexe sind vorhanden. | Test |
| A12 | Ein Datensatz, den sein Schema annimmt, lässt sich in seinen Store schreiben und über Schlüssel und Index lesen und wird danach wieder vom Schema angenommen; `photoContents` speichert den Inhalt eines Fotos als `ArrayBuffer`. | Test |
| A13 | `packages/schema/src/index.ts` exportiert `zod-openapi` und das OpenAPI-Dokument nicht; der Build von `apps/web` enthält weder `zod-openapi` noch `yaml`. | Test, Aufruf (`grep` im Build) |
| A14 | `contracts/api/openapi.yaml` ist in `.gitattributes` als `linguist-generated=true` markiert. `project-rules/backend.md` und `docs/architecture/overview.md` nennen Schema-Version 2, die Stores und `contracts/api/openapi.yaml`. | Aufruf (`grep`) |
| A15 | Im Pull Request sind alle Checks `gates (...)` erfolgreich, und `gates (drift)` führt `make drift` aus, statt übersprungen zu werden. | Aufruf (`gh pr checks`, Log des Jobs) |

## Contracts

Neu: `contracts/api/openapi.yaml`, erzeugt aus `packages/schema` mit `make contracts`. Erste
Fassung, daher kein Bruch. `ErrorCode` und `Problem` wachsen additiv; `GET /api/status` bleibt
gleich, nur der Wert von `schemaVersion` steigt auf 2.

Konsumenten: `apps/web` und `packages/mock-api` über die Zod-Schemas (nicht über die Datei),
später ein echtes Backend über die Datei (README „Nächste Schritte“). Ändert eine spätere Spec
einen Endpunkt, ist das eine Änderung an `packages/schema` und `contracts/api/` mit hohem Risiko;
`contracts/**` ist `wave_exclusive`.

Endpunkt-Katalog (A3). Befehle antworten 201 mit `{ id }` oder 204 (A2.4); jede Operation hat
zusätzlich 500 `INTERNAL_ERROR` und 503 `SERVICE_UNAVAILABLE` (Netzwerk-Simulator, 0005).

| Methode und Pfad | Anfrage | Antwort | Fehler | Spec |
|---|---|---|---|---|
| `GET /api/status` | – | 200 `DemoStatus` | – | 0001 |
| `GET /api/customers` | Query `CustomerListQuery` (`q`, `sort`: `NAME`, `CREATED_AT`) | 200 `Page<Customer>` | 400 | 0006, 0007 |
| `GET /api/customers/{customerId}` | – | 200 `Customer` | 404 | 0006 |
| `POST /api/customers` | `CustomerInput` | 201 `Created` | 400 | 0007 |
| `GET /api/orders` | Query `OrderListQuery` (`q`, `status`, `customerId`, `shootFrom`, `shootTo`, `sort`: `SHOOT_AT`, `CREATED_AT`, `TITLE`, `CUSTOMER_NAME`, `FEE`, `STATUS`) | 200 `Page<OrderListItem>` | 400 | 0006, 0009 |
| `GET /api/orders/{orderId}` | – | 200 `Order` | 404 | 0006, 0011 |
| `PATCH /api/orders/{orderId}` | `OrderPatch` (`status`, `title`, `shootAt`, `durationMinutes`, `location`, `fee`) | 204 | 400, 404 | 0006 |
| `GET /api/briefing-drafts` | Query `ListQuery` (`sort`: `UPDATED_AT`) | 200 `Page<BriefingDraft>` | 400 | 0007 |
| `GET /api/briefing-drafts/{draftId}` | – | 200 `BriefingDraft` | 404 | 0007 |
| `PUT /api/briefing-drafts/{draftId}` | `BriefingDraftInput` (`revision`: 0 für neu, sonst die gelesene; `currentStep`, `values`) | 201 `Created` oder 204 | 400, 409 `REVISION_CONFLICT` | 0007 |
| `DELETE /api/briefing-drafts/{draftId}` | – | 204 | 404 | 0007 |
| `POST /api/briefing-drafts/{draftId}/submit` | – | 201 `Created` (Id des Auftrags) | 400 `VALIDATION_FAILED` mit `invalidParams`, 404 | 0007 |
| `GET /api/dashboard-layouts/{breakpoint}` | – | 200 `DashboardLayout` | 404 | 0008 |
| `PUT /api/dashboard-layouts/{breakpoint}` | `DashboardLayoutInput` (`widgets`) | 204 | 400 | 0008 |
| `GET /api/notes` | Query `ListQuery` (`sort`: `CREATED_AT`, `UPDATED_AT`) | 200 `Page<Note>` | 400 | 0010 |
| `PUT /api/notes/{noteId}` | `NoteInput` (`text`) | 201 `Created` oder 204 | 400 | 0010 |
| `DELETE /api/notes/{noteId}` | – | 204 | 404 | 0010 |
| `GET /api/orders/{orderId}/photos` | – | 200 `Photo[]` | 404 | 0011 |
| `POST /api/orders/{orderId}/photos` | `multipart/form-data` `PhotoUpload` (`file`, `width`, `height`) | 201 `Created` | 400, 404, 409 `PHOTO_LIMIT_REACHED`, 413 `PHOTO_TOO_LARGE`, 415 `PHOTO_TYPE_NOT_ALLOWED` | 0011 |
| `GET /api/photos/{photoId}/content` | – | 200 Bytes mit dem Medientyp des Fotos | 404 | 0011 |
| `DELETE /api/photos/{photoId}` | – | 204 | 404 | 0011 |

Ids für `PUT` auf Briefing-Entwürfe und Notizen erzeugt der Client als UUIDv7 (A4.2); so kennt
ein Optimistic Update (0010) die Id vor der Antwort.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: high
files: 26, changed lines: 0
  medium  .gitattributes  ((no pattern))
  high    contracts/api/openapi.yaml  (contracts/**)
  low     docs/architecture/overview.md  (docs/**)
  low     docs/specs/0002-vertrag-und-datenmodell.md  (docs/**)
  high    harness/config.yml  (harness/config.yml)
  medium  Makefile  (Makefile)
  medium  package.json  ((no pattern), dependency manifest)
  medium  packages/mock-api/src/db/database.test.ts  (packages/**)
  medium  packages/mock-api/src/db/database.ts  (packages/**)
  medium  packages/mock-api/src/db/records.test.ts  (packages/**)
  medium  packages/mock-api/src/status/status.test.ts  (packages/**)
  medium  packages/schema/src/briefing.ts  (packages/**)
  medium  packages/schema/src/customer.ts  (packages/**)
  medium  packages/schema/src/dashboard.ts  (packages/**)
  medium  packages/schema/src/index.ts  (packages/**)
  medium  packages/schema/src/list.ts  (packages/**)
  medium  packages/schema/src/note.ts  (packages/**)
  medium  packages/schema/src/openapi.ts  (packages/**)
  medium  packages/schema/src/order.ts  (packages/**)
  medium  packages/schema/src/photo.ts  (packages/**)
  medium  packages/schema/src/problem.ts  (packages/**)
  medium  packages/schema/src/scalars.ts  (packages/**)
  medium  pnpm-lock.yaml  ((no pattern), dependency manifest)
  medium  project-rules/backend.md  (project-rules/**)
  low     scripts/generate-openapi.test.ts  (**/*.test.*)
  medium  scripts/generate-openapi.ts  ((no pattern))
```

Stufe: high
Begründung: `contracts/api/openapi.yaml` (`contracts/**`) und `harness/config.yml` sind high.
Dazu ändert die Spec das IndexedDB-Schema (Upgrade von Version 1 auf 2, A4.1); ein Fehler im
Upgrade trifft die Daten jedes Browsers, der die Demo schon geöffnet hat. Eskalator
Abhängigkeits-Manifest: `package.json` und `pnpm-lock.yaml` ändern sich (neue
Entwicklungs-Abhängigkeit `yaml`). Nach `docs/roadmap.md` läuft eine Spec mit neuer Abhängigkeit
allein in ihrer Welle; Spec 0003 derselben Welle ändert weder `package.json` noch
`pnpm-lock.yaml`, `wave-check.sh` meldet keine Überschneidung (Session, 2026-12-08).
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` auf dem Head (`verify_required_for: high`). Das Regel-Review meldet `Makefile` und
`harness/config.yml` als Gate-Dateien und setzt das Label `needs-human`; damit wartet der Pull
Request auf die Person. Die Freigabe dieser Spec deckt in `harness/config.yml` genau die Zeile
`contracts_generate_target`.
ADR nötig: ja. Hohes Risiko und ein neuer Vertrag in `contracts/` (Punkte 1 und 3 in
`harness/policies/adr.md`) sind durch ADR 0002 (Zod als Vertrag, `zod-openapi`, Make-Target,
`contracts_generate_target`) und ADR 0003 (IndexedDB mit versioniertem Schema, UUIDv7,
`createdAt` und `updatedAt`) abgedeckt. Die neue Entwicklungs-Abhängigkeit `yaml` (Punkt 2)
folgt ADR 0002, die `contracts/api/openapi.yaml` als erzeugte Datei festlegt; sie ist ein
Werkzeug des Generators und kommt nicht in den Build von `apps/web`. Keine Abweichung von
`harness/architecture.md`, `harness/testing.md` oder einer ADR; keine neue ADR (Entscheidung der
Person, 2026-12-08).

## Umsetzung

Entscheidungen:

- Neue Entwicklungs-Abhängigkeit `yaml` 2.9.1 in der Wurzel-`package.json` (Lookup npm-Registry
  2026-12-08: neueste Version, veröffentlicht 2026-09-11, älter als `minimumReleaseAge`, ohne
  eigene Abhängigkeiten, Lizenz ISC); `pnpm-lock.yaml` ändert sich. Generator sonst mit
  `zod-openapi` 6.0.3 und `zod` 4.6.7 aus 0001 (beide am 2026-12-08 die neuesten Versionen).
- Vertrag: `contracts/api/openapi.yaml` (OpenAPI 3.1.0) aus `packages/schema/src/openapi.ts`,
  erzeugt von `make contracts` (`node scripts/generate-openapi.ts`) nach ADR 0002;
  `contracts_generate_target: contracts` in `harness/config.yml` schaltet `make drift` ein.
- Datenmodell: IndexedDB Schema-Version 2 mit sieben neuen Stores und einem Upgrade-Schritt
  `oldVersion < 2`, der `meta` unverändert lässt. Datensätze in IndexedDB haben die Form der
  Zod-Schemas; die Typen der Stores kommen aus `@studio-cockpit/schema` (`z.infer`).
- API: Endpunkt-Katalog mit 21 Operationen (Tabelle unter `Contracts`) und eine
  Listen-Konvention `ListQuery`/`Page` für alle Listen (A2.6), ohne Handler.
- Tests der Schemas laufen in `packages/mock-api` (`project-rules/testing.md`, Tabelle Areas);
  `packages/schema` bekommt kein Test-Skript und keine Änderung am Manifest.

Dateien:

- `packages/schema/src/scalars.ts`: neu, `Id` (UUIDv7), `Timestamp` (RFC 3339 mit Offset), `Money` (`amountMinor` ganze Zahl, `currency` `EUR`), `Created` (`{ id }`)
- `packages/schema/src/list.ts`: neu, `ListQuery`, `SortDirection`, `Page(item)`
- `packages/schema/src/problem.ts`: ändern, `ErrorCode` erweitert, `invalidParams` mit `InvalidParamCode`
- `packages/schema/src/customer.ts`: neu, `Customer`, `CustomerInput`, `CustomerListQuery`
- `packages/schema/src/order.ts`: neu, `Order`, `OrderListItem`, `OrderStatus`, `ShootType`, `OrderPatch`, `OrderListQuery`
- `packages/schema/src/briefing.ts`: neu, `Briefing` (diskriminiert nach `shootType`), `BriefingCustomer`, `BriefingDraft`, `BriefingDraftInput`
- `packages/schema/src/dashboard.ts`: neu, `Breakpoint`, `WidgetType`, `WidgetPlacement`, `DashboardLayout`, `DashboardLayoutInput`
- `packages/schema/src/note.ts`: neu, `Note`, `NoteInput`
- `packages/schema/src/photo.ts`: neu, `Photo`, `PhotoUpload`, `PHOTO_MAX_BYTES`, `PHOTOS_PER_ORDER_MAX`, `PHOTO_MEDIA_TYPES`
- `packages/schema/src/openapi.ts`: neu, `createOpenApiDocument()` mit Endpunkt-Katalog und `components.schemas`; nicht im Einstieg exportiert
- `packages/schema/src/index.ts`: ändern, exportiert die neuen Schemas und Typen
- `packages/mock-api/src/db/database.ts`: ändern, `SCHEMA_VERSION` 2, Stores und Indexe, Upgrade-Schritt, Typen aus `@studio-cockpit/schema`, `PhotoContent`
- `packages/mock-api/src/db/database.test.ts`: neu, neue Datenbank, Upgrade von Version 1
- `packages/mock-api/src/db/records.test.ts`: neu, Schemas tabellengetrieben, Schreiben und Lesen je Store
- `packages/mock-api/src/status/status.test.ts`: ändern, erwartet `SCHEMA_VERSION` statt 1
- `packages/mock-api/src/platform/problem.ts`: ändern, Titel für die sechs neuen Werte von `ErrorCode`
- `apps/web/src/features/start/StartScreen.test.tsx`: ändern, erwartet Schema-Version '2'
- `apps/web/e2e/start.spec.ts`: ändern, erwartet Schema-Version '2'
- `scripts/generate-openapi.ts`: neu, schreibt `contracts/api/openapi.yaml` mit `stringify` aus `yaml`, davor der Kommentar mit Quelle und Generator
- `scripts/generate-openapi.test.ts`: neu
- `contracts/api/openapi.yaml`: neu, erzeugt
- `package.json`: ändern, Entwicklungs-Abhängigkeit `yaml` 2.9.1
- `pnpm-lock.yaml`: ändern
- `Makefile`: ändern, Target `contracts`
- `harness/config.yml`: ändern, nur `contracts_generate_target: contracts`
- `.gitattributes`: ändern, `contracts/api/openapi.yaml linguist-generated=true`
- `project-rules/backend.md`: ändern, Abschnitte Data und APIs, `zod-openapi` als Werkzeug des Generators
- `docs/architecture/overview.md`: ändern, Schema-Version 2, Zeile für `contracts/api/`
- `docs/specs/0002-vertrag-und-datenmodell.md`: neu
- `docs/roadmap.md`: ändern, Stand 2026-12-08, Bereiche von 0004 um `docs/architecture/overview.md` (Freigabe der Welle 2)

Object Stores in Schema-Version 2 (A10):

| Store | Schlüssel | Indexe | Wert |
|---|---|---|---|
| `meta` | außerhalb, Text | – | unverändert aus Version 1 |
| `customers` | `id` | `name` | `Customer` |
| `orders` | `id` | `status`, `shootAt`, `customerId` | `Order` |
| `briefingDrafts` | `id` | `updatedAt` | `BriefingDraft` |
| `dashboardLayouts` | `breakpoint` | – | `DashboardLayout` |
| `notes` | `id` | `createdAt` | `Note` |
| `photos` | `id` | `orderId` | `Photo` |
| `photoContents` | `photoId` | – | `PhotoContent` (`photoId`, `bytes` als `ArrayBuffer`) |

Schritte:

1. `scalars.ts`, `list.ts`, `problem.ts`; dann die Schemas je Datensatz. Textlängen und Bereiche
   als Konstanten neben dem Schema; Enums in UPPER_SNAKE_CASE; jeder Datensatz mit `id`,
   `createdAt`, `updatedAt` (außer `DashboardLayout`, Schlüssel `breakpoint`).
2. `openapi.ts`: `createDocument` aus `zod-openapi` mit `openapi: '3.1.0'`, `info`, den Pfaden
   der Tabelle unter `Contracts` und allen Schemas aus A3 unter `components.schemas`. Gemeinsame
   Antworten (400, 404, 500, 503) als `components.responses` mit `Problem`.
3. `pnpm add -D -w yaml@2.9.1`. `scripts/generate-openapi.ts`: Kommentar mit Quelle
   (`packages/schema/src/openapi.ts`) und Generator (`make contracts`), dann das Dokument mit
   `stringify` aus `yaml`. Make-Target `contracts`; `make contracts` ausführen.
4. `database.ts`: Version 2 mit dem Schritt `oldVersion < 2`; Tests `database.test.ts` und
   `records.test.ts`; `status.test.ts` anpassen.
5. `scripts/generate-openapi.test.ts` zu A1, A3, A4, A13.
6. `harness/config.yml`, `.gitattributes`, `project-rules/backend.md`,
   `docs/architecture/overview.md`.
7. `make check`; für A2 einmal ein Feld in einer Arbeitskopie ändern und `make drift` ohne
   `make contracts` laufen lassen, danach zurücksetzen.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `scripts/generate-openapi.test.ts`: creates an OpenAPI 3.1.0 document; returns the same bytes on a second run; starts with a comment that names source and generator; parses with yaml to the document of createOpenApiDocument. Aufruf: `make contracts` zweimal, `git status` ohne Änderung |
| A2 | Aufruf: `make drift`; Feld in einer Arbeitskopie geändert, `make drift` endet mit Fehler und nennt `contracts/api/openapi.yaml` |
| A3 | `scripts/generate-openapi.test.ts`: lists every component schema; lists every operation of the catalogue with its status codes; answers every error with problem details |
| A4 | `scripts/generate-openapi.test.ts`: uses camelCase properties, UPPER_SNAKE_CASE enum values, date-time for time fields and integer for amounts |
| A5 | `packages/mock-api/src/db/records.test.ts`: accepts a valid record of every schema; rejects an invalid record (Tabelle der Fälle je Schema) |
| A6 | `packages/mock-api/src/db/records.test.ts`: requires the fields of the shoot type; rejects fields of another shoot type; accepts an existing or a new customer; accepts incomplete draft values |
| A7 | `packages/mock-api/src/db/records.test.ts`: rejects a photo with a media type that is not allowed; rejects a photo larger than PHOTO_MAX_BYTES |
| A8 | `packages/mock-api/src/db/records.test.ts`: applies the list defaults; rejects a page size above 100; accepts numbers as text from the URL; builds every list response as a page |
| A9 | `packages/mock-api/src/db/records.test.ts`: accepts problem details with invalid params; `packages/mock-api/src/status/status.test.ts`: answers an unknown api path with problem details |
| A10 | `packages/mock-api/src/db/database.test.ts`: creates every store and index in a new database; `packages/mock-api/src/status/status.test.ts`: creates the status on the first call |
| A11 | `packages/mock-api/src/db/database.test.ts`: keeps the meta record on the upgrade from version 1 |
| A12 | `packages/mock-api/src/db/records.test.ts`: writes and reads a record of every store by key and index; stores photo content as an ArrayBuffer |
| A13 | `scripts/generate-openapi.test.ts`: does not export the document from the package entry. Aufruf: `pnpm build`, `grep -r zod-openapi apps/web/dist` und `grep -r eemeli/yaml apps/web/dist` ohne Treffer |
| A14 | Aufruf: `grep` in `.gitattributes`, `project-rules/backend.md`, `docs/architecture/overview.md` |
| A15 | Aufruf: `gh pr checks`; Log von `gates (drift)` zeigt den Lauf von `make contracts` |

Testdaten-Zustände: nur `fresh` (neue `IDBFactory` je Test). Für A11 legt der Test eine
Datenbank in Version 1 über `indexedDB.open(name, 1)` mit demselben Upgrade wie in 0001 an;
das ist die Ausgangslage des Upgrades, kein Datensatz für einen Fachzustand. Contracts zu
erzeugen: `contracts/api/openapi.yaml` mit `make contracts`.

## Offene Fragen

- [x] OpenAPI als JSON mit einer neuen ADR 0009 oder als YAML nach ADR 0002 mit der neuen
  Entwicklungs-Abhängigkeit `yaml` 2.9.1? → YAML nach ADR 0002: `contracts/api/openapi.yaml`,
  `yaml` 2.9.1 in der Wurzel-`package.json`, keine ADR 0009. (Morten Möller, 2026-12-08)
- [x] Umfang des Endpunkt-Katalogs: Die Bereiche von 0006 bis 0011 enthalten `packages/schema`
  nicht. Legt diese Spec alle Endpunkte und Grenzwerte fest? → Ja, 21 Operationen wie in der
  Tabelle unter `Contracts`, 5 MiB je Foto, 20 Fotos je Auftrag, 24 Widgets je Layout, Seiten bis
  100 Einträge. (Morten Möller, 2026-12-08)
- [x] Überschneidung mit Spec 0003 derselben Welle (`docs/architecture/overview.md`,
  `package.json`, `pnpm-lock.yaml`)? → wave-check mit 0003: keine Überschneidung; 0002 behält
  docs/architecture/overview.md, 0003 lässt sie aus. (Session, 2026-12-08)
- [x] Schema-Version 2 lässt `StartScreen.test.tsx` und `e2e/start.spec.ts` fehlschlagen, die
  fest '1' erwarten; beide liegen unter `apps/web/` außerhalb der Dateiliste. Dazu braucht
  `TITLES` in `platform/problem.ts` die neuen Werte von `ErrorCode`. → Option (a): Beide Tests
  erwarten '2'; die beiden Testdateien und `packages/mock-api/src/platform/problem.ts` (sechs
  neue Titel) kommen in die Dateiliste. Der Worker von 0003 ändert keine der beiden Testdateien.
  (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check (mit aktivem `make drift`; `make deps` prüft die neue Abhängigkeit `yaml`)
- make e2e (Startbildschirm mit Schema-Version 2, keine Änderung an `apps/web`)
- betroffene Tests: `scripts/generate-openapi.test.ts`,
  `packages/mock-api/src/db/database.test.ts`, `packages/mock-api/src/db/records.test.ts`,
  `packages/mock-api/src/status/status.test.ts`
- Aufrufe: `make contracts` zweimal ohne Änderung, `make drift` mit absichtlicher Abweichung in
  einer Arbeitskopie, `grep -r zod-openapi apps/web/dist`, `grep -r eemeli/yaml apps/web/dist`, `gh pr checks`
- Browser: keiner

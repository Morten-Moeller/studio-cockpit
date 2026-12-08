---
id: "0011"
title: Foto-Upload am Auftrag
status: Review
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Foto-Upload am Auftrag

## Ziel

Die Fotografin hängt Referenzfotos an einen Auftrag: per Drag & drop, über die Dateiauswahl oder
auf Touch-Geräten direkt mit der Kamera. Der Browser verkleinert jedes Bild vor dem Hochladen,
zeigt Vorschau und Fortschritt und meldet abgelehnte Dateien mit Grund; die Mock-API prüft Typ,
Größe und Obergrenze mit dem gemeinsamen Schema und speichert die Fotos in IndexedDB. Gelöst ist
es, wenn im Auftragsdetail auf allen fünf Geräteprojekten Fotos hochgeladen, angezeigt und
gelöscht werden können, höchstens 20 je Auftrag, mit Maus, Finger und Tastatur.

## Scope

### Enthalten

- Mock-API `packages/mock-api/src/uploads/`: Handler der vier Operationen aus dem Katalog
  (Spec 0002): `GET /api/orders/{orderId}/photos` (`listPhotos`), `POST
  /api/orders/{orderId}/photos` (`uploadPhoto`, `multipart/form-data` `PhotoUpload`), `GET
  /api/photos/{photoId}/content` (`getPhotoContent`), `DELETE /api/photos/{photoId}`
  (`deletePhoto`). Zusätzlich zur Prüfung mit `PhotoUpload` (nur `File.type`) prüft der Handler
  die ersten Bytes der Datei (JPEG, PNG, WebP).
- Abschnitt „Fotos“ im Auftragsdetail (`OrderDetail`, Spec 0006) unter den Kundendaten, als
  Unterverzeichnis `apps/web/src/features/orders/photos/`: Ablagefläche für Drag & drop, Knopf
  „Fotos auswählen“ (mehrere Dateien), Knopf „Foto aufnehmen“ nur bei `pointer: coarse`
  (`<input type="file" accept="image/*" capture="environment">`).
- Verkleinern im Browser mit `createImageBitmap` und `<canvas>`: längste Kante höchstens 2048 px,
  Ausgabe JPEG mit Qualität 0,85, Ausrichtung aus EXIF angewendet, Metadaten (EXIF, GPS) entfernt.
- Warteschlange mit Vorschau (Object-URL des verkleinerten Bildes), Zustand je Datei
  (wartet, wird verkleinert, wird hochgeladen, fertig, Fehler) und Gesamtfortschritt; Uploads
  nacheinander.
- Raster der hochgeladenen Fotos mit Miniaturbild (`<img>` auf `GET
  /api/photos/{photoId}/content`), Dateiname, Größe und Maße; Löschen mit Bestätigungsdialog.
- Lade-, Leer- und Fehlerzustand der Fotoliste, Fehlermeldung je Datei mit „Erneut versuchen“.
- Texte in `apps/web/src/features/orders/photos/messages/de.json` und `en.json` (Namespace
  `orders/photos`), Zahlen über `formatNumber` aus `useFormat`.
- Neue Funktion `sendForm` in `apps/web/src/api/http.ts` für `multipart/form-data`.

### Nicht enthalten

- Großansicht, Diashow, Zuschneiden, Drehen oder Sortieren von Fotos; Fotos in der Auftragsliste
  oder in Widgets.
- Fortschritt in Bytes (siehe `Umsetzung`, Entscheidungen).
- Rückgängig nach dem Löschen (Katalog hat keine Operation zum Wiederherstellen; siehe
  `Offene Fragen`).
- Änderungen an `packages/schema`, `contracts/`, am IndexedDB-Schema (Version bleibt 2), an
  `package.json` und Lockfile (keine Bildbibliothek), `project-rules/`,
  `docs/architecture/overview.md`, `docs/roadmap.md`, `apps/web/src/api/id.ts`,
  `apps/web/src/i18n/format.ts`, `apps/web/src/features/dashboard/`, `apps/web/e2e/fixtures.ts`.
- Beispieldaten mit Fotos; ein Builder `buildPhoto` (Tests legen Fotos über `POST` an).
- Prüfung von `width` und `height` gegen den Inhalt der Datei in der Mock-API (die Werte kommen
  vom Client, der Bereich wird geprüft).

## Begriffe

Foto, Auftrag und Auftragsdetail wie in Spec 0002 und 0006 (noch nicht im Glossar). Neu, mit
/domain ins Glossar:

| Begriff | Bedeutung hier |
|---|---|
| Foto | Ein hochgeladenes Referenzfoto an einem Auftrag: Metadaten (`Photo`) und Inhalt (`PhotoContent`, nur in IndexedDB). Neu, mit /domain ins Glossar |
| Foto-Obergrenze | Höchstens `PHOTOS_PER_ORDER_MAX` (20) Fotos je Auftrag. Neu, mit /domain ins Glossar |

Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Warteschlange | Die im Browser gewählten Dateien, die noch verkleinert oder hochgeladen werden oder mit Fehler stehen (`usePhotoUploads`) |
| Verkleinern | Neu-Kodieren als JPEG mit längster Kante ≤ 2048 px vor dem Upload (`downscale.ts`) |
| Signatur | Die ersten Bytes einer Datei, die ihr Format bestimmen (`media-type.ts`) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `POST /api/orders/{orderId}/photos` mit gültigem `PhotoUpload` (JPEG, PNG oder WebP, Signatur passend zu `File.type`) antwortet 201 mit `{ id }` (angenommen von `Created`); danach liefert `GET /api/orders/{orderId}/photos` 200 mit diesem `Photo` (angenommen von `z.array(Photo)`: `fileName`, `mediaType`, `sizeBytes` gleich der Datei, `width`, `height` aus dem Formular, `createdAt` gleich `updatedAt`). Die Liste ist nach `createdAt` aufsteigend sortiert, Gleichstand nach Id; ein Auftrag ohne Fotos liefert `[]`. | Test |
| A2 | Ablehnungen beim Upload, jeweils als Problem Details mit `application/problem+json`, ohne geschriebenen Datensatz in `photos` und `photoContents`: Datei größer als `PHOTO_MAX_BYTES` → 413 `PHOTO_TOO_LARGE`; Medientyp außerhalb von `PHOTO_MEDIA_TYPES` (z. B. `image/svg+xml`, `image/gif`, leer) → 415 `PHOTO_TYPE_NOT_ALLOWED`; erlaubter `File.type` mit fremder Signatur (z. B. SVG-Text als `image/png`, PNG-Bytes als `image/jpeg`) → 415; fehlendes `file`, `width` 0, `height` 20 001, leere Datei, Körper kein Multipart → 400 `VALIDATION_FAILED` mit `invalidParams` (`file` `REQUIRED`, `width` `TOO_SMALL`, `height` `TOO_LARGE`, `file` `TOO_SHORT`, `$` `REQUIRED`); Dateiname länger als `PHOTO_FILE_NAME_MAX` → 400 mit `file`. Bei mehreren Fehlern gilt 415 vor 413 vor 400. | Test |
| A3 | Ein Auftrag mit 20 Fotos antwortet auf den 21. Upload 409 `PHOTO_LIMIT_REACHED` und behält 20 Fotos; eine unbekannte oder ungültige `orderId` antwortet bei `GET` und `POST` der Fotos 404 `NOT_FOUND`. Zählen und Schreiben laufen in einer `readwrite`-Transaktion. | Test |
| A4 | `GET /api/photos/{photoId}/content` antwortet 200 mit genau den gespeicherten Bytes, `Content-Type` gleich `mediaType` des Fotos, `X-Content-Type-Options: nosniff` und `Content-Length` gleich `sizeBytes`. `DELETE /api/photos/{photoId}` antwortet 204 und entfernt `Photo` und Inhalt; danach antworten `content` und `DELETE` 404. Unbekannte und ungültige `photoId` antworten 404. | Test |
| A5 | Jeder Resolver in `packages/mock-api/src/uploads/handlers.ts` ist mit `withProblemDetails` umhüllt, prüft die Eingabe mit `safeParse(…, { reportInput: true })` vor dem ersten Datenbankzugriff und liest die Bytes der Datei vor dem Öffnen der Transaktion; die Handler sind über `import.meta.glob` registriert. | Aufruf (`grep`), Test |
| A6 | `sendForm(path, { body, signal })` sendet `POST` mit dem `FormData` als `multipart/form-data` (Grenze vom Browser, kein eigener `Content-Type`), löst bei 2xx ohne Wert auf und wirft bei einer Fehlerantwort `ApiError` mit `status` und `errorCode`. | Test |
| A7 | Im Auftragsdetail (`orders-detail`) steht der Abschnitt `orders-photos` mit Überschrift „Fotos“ und `orders-photos-count` „0 von 20 Fotos“; mit den Beispieldaten zeigt er `orders-photos-empty` „Noch keine Fotos“. Mit `network: { latencyMs: 1500 }` erscheint vor der Liste `orders-photos-loading` (`role="status"`). Auf `wide` steht der Abschnitt im Detail neben der Liste. | Browser (End-to-End, alle fünf Projekte) |
| A8 | Auswahl über `orders-photos-choose` (`orders-photos-input` mit `multiple` und `accept="image/jpeg,image/png,image/webp"`): Ein PNG mit 3000 × 2000 px wird als JPEG hochgeladen; das Raster zeigt `orders-photos-item` mit `data-width="2048"`, `data-height="1365"`, Dateiname mit Endung `.jpg`, Größe über `formatNumber` (z. B. „412 KB“) und einem geladenen Miniaturbild (`naturalWidth` > 0, `alt` gleich Dateiname); `orders-photos-count` zeigt „1 von 20 Fotos“. Ein Bild mit 800 × 600 px behält seine Maße. Nach Neuladen ist das Foto noch da. | Browser (End-to-End, alle fünf Projekte), Test |
| A9 | Drag & drop: Ein `drop` mit zwei Bilddateien (`DataTransfer`) auf `orders-photos-dropzone` lädt beide hoch; während `dragover` trägt die Fläche `data-dragging="true"`. Eine Ablage ohne Dateien ändert nichts. | Browser (End-to-End, alle fünf Projekte) |
| A10 | Kamera: Bei `pointer: coarse` gibt es `orders-photos-camera` mit `orders-photos-camera-input` (`accept="image/*"`, `capture="environment"`, ohne `multiple`); eine dort gesetzte Datei wird wie in A8 hochgeladen. Bei `pointer: fine` gibt es `orders-photos-camera` nicht. | Browser (End-to-End, alle fünf Projekte; Kamera selbst nicht prüfbar, Datei über `setInputFiles`) |
| A11 | Fortschritt und Vorschau: Mit `network: { latencyMs: 1500 }` und zwei Dateien zeigt die Warteschlange `orders-photos-queue-item` je Datei mit Vorschaubild und `data-state` in der Folge `waiting` → `preparing` → `uploading` → entfernt nach Erfolg; die zweite Datei steht auf `waiting`, solange die erste `uploading` ist. `orders-photos-progress` (`<progress>` mit Text „1 von 2 hochgeladen“) zählt fertige Dateien; ein `aria-live="polite"`-Bereich meldet Start und Ende. | Browser (End-to-End, alle fünf Projekte), Test |
| A12 | Object-URLs: Jede für eine Vorschau erzeugte Object-URL wird freigegeben, wenn ihr Eintrag die Warteschlange verlässt, und spätestens beim Verlassen des Auftragsdetails; nach Abschluss aller Uploads ist die Zahl der Aufrufe von `URL.revokeObjectURL` gleich der von `URL.createObjectURL`. | Test, Browser (End-to-End, alle fünf Projekte, Zählung über `addInitScript`) |
| A13 | Ablehnung im Browser ohne Anfrage an die API: eine Datei vom Typ `text/plain` oder `image/svg+xml` erhält `orders-photos-queue-error` „Dateityp nicht erlaubt (JPEG, PNG, WebP)“; eine Datei, die sich nicht dekodieren lässt, „Bild kann nicht gelesen werden“; ein Ergebnis über `PHOTO_MAX_BYTES` „Datei zu groß“. Fehlerhafte Einträge bleiben mit `orders-photos-queue-dismiss` stehen, die anderen Dateien laufen weiter. | Browser (End-to-End, alle fünf Projekte), Test |
| A14 | Obergrenze: Eine Auswahl von 21 Dateien bei 0 Fotos lädt 20 hoch, die 21. erhält „Höchstens 20 Fotos je Auftrag“; danach sind `orders-photos-choose`, `orders-photos-camera` und die Ablage deaktiviert (`aria-disabled`/`disabled`), mit Hinweis `orders-photos-limit`. Antwortet die API 409, 413 oder 415, zeigt der Eintrag den passenden Text (nach `errorCode`). | Browser (End-to-End, alle fünf Projekte), Test |
| A15 | Fehler beim Upload: Nach dem Einschalten einer Fehlerquote von 100 % im Netzwerk-Simulator (Karte im Dashboard, Rückweg zum Auftrag über „Zurück“ des Browsers) zeigt eine neue Datei `orders-photos-queue-error` „Hochladen fehlgeschlagen“ mit `orders-photos-queue-retry`; nach dem Ausschalten lädt `orders-photos-queue-retry` dieselbe verkleinerte Datei ohne neue Auswahl hoch. Scheitert das Lesen der Fotoliste ohne Daten im Cache, zeigt der Abschnitt `orders-photos-error` mit `orders-photos-retry`. Ein Miniaturbild, das nicht lädt, zeigt `orders-photos-item-broken` statt eines kaputten Bildes. | Browser (Upload-Fehler) + Test (Erneut versuchen, Liste, Miniaturbild) |
| A16 | Löschen: `orders-photos-delete` eines Fotos öffnet einen Dialog mit dem Dateinamen; „Abbrechen“ und `Escape` schließen ihn ohne Änderung, der Fokus geht zurück auf den Knopf; `orders-photos-delete-confirm` entfernt das Foto, zeigt einen Toast „Foto gelöscht“, setzt den Fokus auf das nächste Foto oder auf `orders-photos-choose` und zählt `orders-photos-count` herunter; nach Neuladen bleibt es entfernt. Ein Fehler beim Löschen zeigt `orders-photos-delete-error` im Dialog, das Foto bleibt. | Browser (End-to-End, alle fünf Projekte), Test |
| A17 | Bedienung: Bei `pointer: coarse` sind `orders-photos-choose`, `orders-photos-camera`, jedes `orders-photos-delete`, `orders-photos-queue-retry` und `orders-photos-queue-dismiss` mindestens 44 × 44 px groß, bei `pointer: fine` mindestens 24 × 24 px. Per `Tab` sind Auswahl, Kamera (falls vorhanden) und jeder Löschen-Knopf erreichbar, mit sichtbarem Fokus; `Enter` auf `orders-photos-choose` öffnet die Dateiauswahl (`filechooser`-Ereignis). Keine Funktion nur über Hover oder nur über Drag & drop. Die Seite scrollt in keinem Projekt waagerecht. | Browser (End-to-End, alle fünf Projekte) |
| A18 | Jeder Text des Abschnitts steht in `apps/web/src/features/orders/photos/messages/de.json` und `en.json`; mit Sprache Englisch zeigt er „Photos“ und „0 of 20 photos“. `make lint` meldet keinen fehlenden und keinen unbenutzten Schlüssel. Jedes `data-testid` beginnt mit `orders-photos-`, jeder Query-Schlüssel mit `photos`. | Aufruf (`make lint`, `grep`), Browser (End-to-End) |

## Contracts

Keine. Die vier Operationen `listPhotos`, `uploadPhoto`, `getPhotoContent` und `deletePhoto`
stehen mit ihren Schemas und Statuscodes im Endpunkt-Katalog (`packages/schema/src/openapi.ts`,
Spec 0002); diese Spec legt nur die Handler an. `contracts/api/openapi.yaml` bleibt unverändert.
Die zusätzliche Prüfung der Signatur antwortet mit dem schon vorgesehenen 415. Konsument: die
Anwendung (diese Spec).

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 24, changed lines: 0
  medium  apps/web/e2e/uploads.spec.ts  (apps/**)
  medium  apps/web/src/api/http.test.ts  (apps/**)
  medium  apps/web/src/api/http.ts  (apps/**)
  medium  apps/web/src/features/orders/OrderDetail.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/downscale.ts  (apps/**)
  medium  apps/web/src/features/orders/photos/messages/de.json  (apps/**)
  medium  apps/web/src/features/orders/photos/messages/en.json  (apps/**)
  medium  apps/web/src/features/orders/photos/OrderPhotos.module.css  (apps/**)
  medium  apps/web/src/features/orders/photos/OrderPhotos.test.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/OrderPhotos.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/PhotoDropZone.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/photoQueries.ts  (apps/**)
  medium  apps/web/src/features/orders/photos/PhotoQueue.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/photoSize.test.ts  (apps/**)
  medium  apps/web/src/features/orders/photos/photoSize.ts  (apps/**)
  medium  apps/web/src/features/orders/photos/PhotoThumbnail.tsx  (apps/**)
  medium  apps/web/src/features/orders/photos/useObjectUrl.ts  (apps/**)
  medium  apps/web/src/features/orders/photos/usePhotoUploads.ts  (apps/**)
  low     docs/specs/0011-foto-upload.md  (docs/**)
  medium  packages/mock-api/src/uploads/handlers.ts  (packages/**)
  medium  packages/mock-api/src/uploads/media-type.test.ts  (packages/**)
  medium  packages/mock-api/src/uploads/media-type.ts  (packages/**)
  medium  packages/mock-api/src/uploads/photo-store.ts  (packages/**)
  medium  packages/mock-api/src/uploads/uploads.test.ts  (packages/**)
```

Stufe: medium
Begründung: Alle Dateien sind medium, die Spec low. Kein Manifest, kein Lockfile, kein
`contracts/**`, keine Datei unter `harness/`, keine Änderung am IndexedDB-Schema (die Stores
`photos` und `photoContents` gibt es seit Version 2). Keine binäre Datei: Die Testbilder der
End-to-End-Spec entstehen zur Laufzeit im Browser über `<canvas>`, die der Mock-API-Tests aus
Byte-Folgen im Test. Die Einstufung mit `--files-from` prüft keine Schlüsselwörter; die geplanten
Zeilen brauchen keines aus `keywords` in `harness/risk-matrix.yml` (Dateinamen werden mit
`slice` gekürzt, IndexedDB-Einträge mit `store.delete(id)` entfernt, kein `innerHTML`). Taucht beim
Bau doch ein Schlüsselwort auf, steigt die Stufe auf high und braucht ein ADR (Bedingung 1);
`/implement` hält dann an.
Abweichung von der Roadmap: Die Zeile 0011 nennt `apps/web/src/features/uploads/`. Die Oberfläche
liegt stattdessen in `apps/web/src/features/orders/photos/`, weil `project-rules/frontend.md`
verbietet, dass ein Feature ein anderes importiert, und das Auftragsdetail die Fotos einbindet.
Die Mock-API bleibt in `packages/mock-api/src/uploads/` wie geplant. `apps/web/src/api/http.ts`
ändert sich nur um die neue Funktion `sendForm`; 0009 und 0010 ändern die Datei nicht.
Sicherheit (Review ab medium): Inhalte stammen aus Dateien der Nutzerin und werden nur als
`<img>` gerendert. SVG ist ausgeschlossen (nicht in `PHOTO_MEDIA_TYPES`, Signatur nötig), der
Inhalt geht mit dem gespeicherten Medientyp und `nosniff` aus; der Browser kodiert jedes Bild neu
und entfernt damit EXIF- und GPS-Daten.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`). G3: Status
`verified` nicht verlangt (`verify_required_for: high`); `/implement` ruft `/verify` für medium
trotzdem auf. Reviews: Code und Sicherheit (ab medium).
ADR nötig: nein, weil die Stufe medium ist (Bedingung 1), keine Abhängigkeit hinzukommt (nur
Browser-APIs `createImageBitmap`, `<canvas>`, `DataTransfer`; Bedingung 2), sich kein Contract
ändert (Bedingung 3), die Entscheidungen lokal zu `orders` und `uploads` sind (Bedingung 4) und
keine Regel verletzt wird (Bedingung 5): kein Import zwischen Features (Unterverzeichnis von
`orders`, Namespace `orders/photos` nach dem Muster `widgets/<widget>`), Serverdaten in TanStack
Query mit Invalidierung nach Schreiben (A7.2, ADR 0006), Bausteine aus `apps/web/src/ui/`
(ADR 0007), eine Transaktion je Anfrage und kein langsames I/O in offener Transaktion (A3.3: die
Bytes werden vorher gelesen), Zählen und Schreiben atomar (A4.4), Prüfungen ohne Daten vor dem
ersten Datenbankzugriff (A3.1), typisierte Ergebnisse aus `photo-store.ts` (A3.5).

## Umsetzung

Entscheidungen:

- Keine Abhängigkeit, keine Änderung an `packages/schema`, `contracts/`, IndexedDB-Schema: Handler der vier Katalog-Operationen in neuem Modul `packages/mock-api/src/uploads/`; zusätzliche Prüfung der Signatur (JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF…WEBP`) mit 415, Vorrang 415 vor 413 vor 400.
- Oberfläche in `apps/web/src/features/orders/photos/` (Namespace `orders/photos`, Test-Ids `orders-photos-`) statt `apps/web/src/features/uploads/`; Einbindung mit einer Zeile in `OrderDetail.tsx`. Kein ADR, keine Regeländerung.
- Neue Funktion `sendForm(path, { body: FormData, signal })` in `apps/web/src/api/http.ts` (nur `POST`, löst ohne Wert auf wie `sendJson`).
- Fortschritt in Phasen statt Bytes: `fetch` meldet keinen Upload-Fortschritt, und der Körper geht an den Service Worker im selben Browser, ein Byte-Fortschritt stünde sofort auf 100 % und die simulierte Latenz folgt erst danach. Deshalb Zustand je Datei (wartet, verkleinern, hochladen, fertig) und Zähler „n von m“; kein `XMLHttpRequest` als zweiter HTTP-Weg neben `fetch`.
- Verkleinern immer: JPEG 0,85, längste Kante ≤ 2048 px (Transparenz auf weißem Grund), Uploads nacheinander über `scope` der Mutation; Löschen mit Bestätigungsdialog (siehe `Offene Fragen`).

Dateien:

- `packages/mock-api/src/uploads/handlers.ts`: neu, `GET` und `POST /api/orders/:orderId/photos`, `GET /api/photos/:photoId/content`, `DELETE /api/photos/:photoId`; jeder Resolver mit `withProblemDetails`, Prüfung mit `safeParse(…, { reportInput: true })`, `validationProblem`, `problemResponse`
- `packages/mock-api/src/uploads/photo-store.ts`: neu, `readPhotos(database, orderId)`, `addPhoto(database, input, now)`, `readPhotoContent(database, photoId)`, `removePhoto(database, photoId)` mit typisierten Ergebnissen `OrderNotFound`, `PhotoNotFound`, `PhotoLimitReached`; je Aufruf eine Transaktion
- `packages/mock-api/src/uploads/media-type.ts`: neu, reine Funktion `detectMediaType(bytes: Uint8Array): PhotoMediaType | undefined`
- `packages/mock-api/src/uploads/media-type.test.ts`: neu
- `packages/mock-api/src/uploads/uploads.test.ts`: neu
- `apps/web/src/api/http.ts`: ändern, `sendForm`
- `apps/web/src/test/setup.ts`: ändern nur, falls jsdom `FormData` mit `fetch` nicht als multipart sendet (Offene Frage 4); sonst unverändert
- `apps/web/src/api/http.test.ts`: ändern, Fälle zu `sendForm`
- `apps/web/src/features/orders/OrderDetail.tsx`: ändern, `<OrderPhotos orderId={data.id} />` nach dem Abschnitt Kunde
- `apps/web/src/features/orders/photos/OrderPhotos.tsx`: neu, Abschnitt mit Überschrift, Zähler, Ablage, Warteschlange, Raster, Lade-, Leer- und Fehlerzustand
- `apps/web/src/features/orders/photos/OrderPhotos.module.css`: neu, Raster (`auto-fill`), Ablage, Warteschlange; Werte aus `tokens.css`
- `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: neu
- `apps/web/src/features/orders/photos/PhotoDropZone.tsx`: neu, Ablagefläche (`dragenter`, `dragover`, `dragleave`, `drop`), Knopf „Fotos auswählen“ mit verstecktem `input`, Knopf „Foto aufnehmen“ bei `useMediaQuery('(pointer: coarse)')`
- `apps/web/src/features/orders/photos/PhotoQueue.tsx`: neu, Einträge der Warteschlange mit Vorschau, Zustand, Fehlertext, „Erneut versuchen“, „Entfernen“, `<progress>` und `aria-live`
- `apps/web/src/features/orders/photos/PhotoThumbnail.tsx`: neu, Miniaturbild mit `width`/`height`, `loading="lazy"`, Ersatz bei Ladefehler, Löschen mit `Dialog` aus `apps/web/src/ui/`
- `apps/web/src/features/orders/photos/usePhotoUploads.ts`: neu, Warteschlange: Prüfung von Typ und freien Plätzen, Verkleinern, `useMutation` mit `scope` `photos-<orderId>`, Zuordnung von `errorCode` zu Texten, Invalidierung von `['photos', 'list', orderId]`
- `apps/web/src/features/orders/photos/useObjectUrl.ts`: neu, Object-URL zu einem `Blob`, freigegeben bei Wechsel und beim Unmount
- `apps/web/src/features/orders/photos/downscale.ts`: neu, `downscale(file)`: `createImageBitmap(file, { imageOrientation: 'from-image' })`, `<canvas>`, `toBlob('image/jpeg', 0.85)`, Ergebnis `{ blob, width, height, fileName }`
- `apps/web/src/features/orders/photos/photoSize.ts`: neu, reine Funktionen `fitWithin(width, height, maxEdge)`, `jpegFileName(name)` (Endung `.jpg`, Länge ≤ `PHOTO_FILE_NAME_MAX`), `sizeParts(bytes)` (Wert und Einheit KB/MB für `formatNumber`)
- `apps/web/src/features/orders/photos/photoSize.test.ts`: neu
- `apps/web/src/features/orders/photos/photoQueries.ts`: neu, Query-Schlüssel `['photos', 'list', orderId]`, `photosQuery(orderId)` über `getJson` mit `z.array(Photo)`, `uploadPhoto` über `sendForm`, `deletePhoto` über `sendJson` mit `DELETE`, `photoContentPath(photoId)`
- `apps/web/src/features/orders/photos/messages/de.json`: neu
- `apps/web/src/features/orders/photos/messages/en.json`: neu
- `apps/web/e2e/uploads.spec.ts`: neu
- `docs/specs/0011-foto-upload.md`: neu

Schritte:

1. `media-type.ts` mit tabellarischem Test (JPEG, PNG, WebP, SVG-Text, GIF, leer, zu kurz).
2. `photo-store.ts` und `handlers.ts`: `POST` liest `request.formData()` (Fehler ergibt
   `undefined`, also `$` `REQUIRED`), baut `{ file, width, height }` mit `null` als `undefined`,
   prüft mit `PhotoUpload`; ein Fehler mit Pfad `file` und Medientyp ergibt 415, mit `too_big`
   413, sonst 400. Dann `file.name` mit `Photo.shape.fileName`, `await file.arrayBuffer()`,
   `detectMediaType` gleich `file.type`, sonst 415. Danach eine `readwrite`-Transaktion über
   `orders`, `photos`, `photoContents`: Auftrag vorhanden (sonst 404), `count` über Index
   `orderId` < `PHOTOS_PER_ORDER_MAX` (sonst 409), `Photo` mit `v7()` und `createdAt` =
   `updatedAt` schreiben, Inhalt schreiben; Antwort 201 `{ id }`. `GET` Liste: Auftrag prüfen,
   Fotos über Index, sortiert. `content`: `new HttpResponse(bytes, { headers })` mit
   `Content-Type`, `X-Content-Type-Options: nosniff`, `Content-Length`. `DELETE`: beide Stores in
   einer `readwrite`-Transaktion. Pfad-Ids mit `Id.safeParse`, ungültig 404 (wie Spec 0006).
   Tests zu A1 bis A5.
3. `sendForm` in `http.ts` mit Tests zu A6.
4. `photoSize.ts` mit tabellarischem Test (Quer-, Hochformat, kleiner als Grenze, genau 2048,
   Rundung; Dateinamen mit und ohne Endung, zu lang; KB/MB).
5. `downscale.ts`, `useObjectUrl.ts`, `photoQueries.ts`, `usePhotoUploads.ts`: Prüfung des Typs
   gegen `PHOTO_MEDIA_TYPES` vor dem Dekodieren, freie Plätze = 20 − Fotos − laufende Einträge;
   Ergebnis > `PHOTO_MAX_BYTES` ist ein Fehler im Browser. Die verkleinerte Datei bleibt im
   Eintrag für „Erneut versuchen“.
6. `PhotoDropZone.tsx`, `PhotoQueue.tsx`, `PhotoThumbnail.tsx`, `OrderPhotos.tsx`, Texte,
   Einbindung in `OrderDetail.tsx`. Nach dem Löschen Fokus auf das nächste Foto oder auf
   `orders-photos-choose`. Tests zu A11 bis A16 in `OrderPhotos.test.tsx`.
7. `apps/web/e2e/uploads.spec.ts` mit `test`/`expect` aus `apps/web/e2e/fixtures.ts` (A7 bis A18);
   Bilder entstehen in `page.evaluate` über `<canvas>` (Größe und Typ je Fall) und gehen als
   `{ name, mimeType, buffer }` an `setInputFiles` oder als `File` in einen `DataTransfer` für
   `dispatchEvent('drop')`. Fehlerfall A15 schaltet die Fehlerquote in der Karte
   `widget-network-simulator` des Dashboards. `make check`, `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `packages/mock-api/src/uploads/uploads.test.ts`: uploads a photo and lists it; lists the photos of an order by creation time; lists no photos for an order without photos |
| A2 | `packages/mock-api/src/uploads/uploads.test.ts`: rejects a file larger than the limit; rejects a media type that is not allowed (eine Zeile je Typ); rejects a file whose bytes do not match its media type; rejects invalid form fields with invalid params (eine Zeile je Fall); rejects a body that is not multipart; writes no record for a rejected upload; `packages/mock-api/src/uploads/media-type.test.ts`: detects the media type from the first bytes (eine Zeile je Fall) |
| A3 | `packages/mock-api/src/uploads/uploads.test.ts`: rejects the photo after the limit of the order; answers not found for photos of an unknown order |
| A4 | `packages/mock-api/src/uploads/uploads.test.ts`: returns the stored bytes with the media type; removes a photo and its content; answers not found for an unknown photo |
| A5 | Aufruf: `grep -c "withProblemDetails"` gleich der Zahl der Handler, `grep "reportInput: true"` in `packages/mock-api/src/uploads/handlers.ts`; `packages/mock-api/src/status/status.test.ts`: registers the handlers of every feature directory (unverändert) |
| A6 | `apps/web/src/api/http.test.ts`: sends the form data as multipart; throws an api error with the error code of the problem |
| A7 | `apps/web/e2e/uploads.spec.ts`: shows the photo section with the empty state; shows the loading state during the latency |
| A8 | `apps/web/e2e/uploads.spec.ts`: downscales a large image before the upload; keeps the size of a small image; keeps the photo after a reload; `apps/web/src/features/orders/photos/photoSize.test.ts`: fits the size within the longest edge |
| A9 | `apps/web/e2e/uploads.spec.ts`: uploads the files dropped on the drop zone |
| A10 | `apps/web/e2e/uploads.spec.ts`: uploads a photo from the camera input on touch devices and shows no camera button with a mouse |
| A11 | `apps/web/e2e/uploads.spec.ts`: shows the preview and the progress of each file; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: uploads the files one after another |
| A12 | `apps/web/e2e/uploads.spec.ts`: revokes every preview url; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: revokes the preview urls on unmount |
| A13 | `apps/web/e2e/uploads.spec.ts`: rejects a file that is not an image of an allowed type; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: rejects a file that cannot be decoded; rejects a result larger than the limit |
| A14 | `apps/web/e2e/uploads.spec.ts`: uploads twenty photos and rejects the next one; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: shows the text of the error code of the upload (eine Zeile je 409, 413, 415) |
| A15 | `apps/web/e2e/uploads.spec.ts`: shows the upload error and offers a retry; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: retries the same downscaled file after an upload error; shows the error state of the photo list and retries; shows a placeholder for a thumbnail that does not load |
| A16 | `apps/web/e2e/uploads.spec.ts`: deletes a photo after the confirmation; keeps the photo when the dialog is closed; `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`: keeps the photo when the deletion fails |
| A17 | `apps/web/e2e/uploads.spec.ts`: makes every photo control large enough for the pointer; reaches every photo control with the keyboard |
| A18 | Aufruf: `make lint`; `grep -rho 'data-testid="[^"]*"' apps/web/src/features/orders/photos/` nur mit Präfix `orders-photos-`; `apps/web/e2e/uploads.spec.ts`: shows the photo section in english |

Testdaten-Zustände: Vitest über die Handler (`fresh` aus `apps/web/src/test/setup.ts` bzw. neue
`IDBFactory` je Test in `packages/mock-api`), Aufträge mit `buildOrder` über
`applyTestState('example-data', { now })` oder den Builder; Fotos nur über `POST` (kein Datensatz
von Hand). Bilddateien in Mock-API-Tests aus Byte-Folgen mit gültiger Signatur. Fehler über
`server.use(...)` nur für 409, 413, 415, 503 und den Ladefehler eines Bildes. In jsdom ersetzen die
Komponententests `createImageBitmap`, `HTMLCanvasElement.prototype.getContext`/`toBlob` und
`URL.createObjectURL`/`revokeObjectURL` durch Doubles des Browsers (wie `IDBFactory` in
`project-rules/testing.md`); das echte Verkleinern prüft nur die End-to-End-Spec. End-to-End: ohne
Fixture-Option `example-data`; `network: { latencyMs: 1500 }` für A7 und A11; der Auftrag ist der
erste Eintrag der Liste (`orders-row-link`), keine feste Id. Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Löschen mit Rückgängig-Toast (wie 0010) oder Bestätigungsdialog? Der Katalog hat kein
  Wiederherstellen; Rückgängig hieße `DELETE` bis zum Ablauf des Toasts (6 s) zurückhalten und
  beim Verlassen der Seite oder Schließen des Tabs nachholen oder verlieren. Empfehlung:
  Bestätigungsdialog (`Dialog` aus `apps/web/src/ui/`), danach Toast „Foto gelöscht“ ohne
  Rückgängig. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Ort der Oberfläche: `apps/web/src/features/orders/photos/` (Unterverzeichnis von `orders`,
  keine Regeländerung) oder eigenes Feature `apps/web/src/features/uploads/` mit einem Slot oder
  einer Ausnahme vom Importverbot (Änderung an `project-rules/frontend.md` und ADR, außerhalb
  dieser Welle). Empfehlung: Unterverzeichnis; die Roadmap-Zeile wird beim nächsten Umplanen
  angepasst. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] Ausgabeformat und Grenze des Originals: immer JPEG 0,85 mit längster Kante 2048 px
  (Transparenz wird weiß, EXIF/GPS entfällt) oder PNG bei PNG-Eingang (größer, kann 5 MiB
  überschreiten)? Und eine Obergrenze für das Original vor dem Dekodieren (z. B. 50 MiB oder
  Kante > `PHOTO_EDGE_MAX`), damit sehr große Kamerabilder den Speicher nicht sprengen.
  Empfehlung: immer JPEG; Originale über 50 MiB im Browser ablehnen (Text „Datei zu groß“). → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] `FormData` in jsdom: Sendet `fetch` in Vitest mit `environment: 'jsdom'` die `FormData` und
  `File` von jsdom nicht als Multipart, scheitern A6 und die Upload-Tests in `OrderPhotos.test.tsx`
  an der Testumgebung. Empfehlung: zuerst prüfen; tritt es auf, hält `/implement` an, und die
  Person entscheidet zwischen `globalThis.FormData`/`File` aus Node in `apps/web/src/test/setup.ts`
  (Datei außerhalb dieser Liste) und Upload-Fällen nur in der End-to-End-Spec. → Zuerst prüfen; `apps/web/src/test/setup.ts` steht dafür als Ausnahme unter `Dateien:`. (Morten Möller, 2026-12-08)
- [x] Neue Texte in `project-rules/` (z. B. Fortschritt in Phasen, `sendForm` unter „Writes“,
  Unterverzeichnis eines Features mit eigenem Namespace): Diese Spec ändert `project-rules/`
  nicht. Empfehlung: Nachtrag in einer eigenen kleinen Spec nach Welle 6. → Wie empfohlen. (Morten Möller, 2026-12-08)
- [x] A15 im Browser: Die Karte des Netzwerk-Simulators gibt es nur im Dashboard; beim Verlassen
  des Auftragsdetails geht die Warteschlange verloren (lokaler Zustand, A12 gibt die Object-URLs
  frei). „Erneut versuchen“ nach dem Ausschalten ist im Browser deshalb nicht prüfbar. Empfehlung:
  Der Browser prüft die Fehleranzeige mit Knopf „Erneut versuchen“ und Vorschau, der
  Komponententest das erneute Hochladen derselben verkleinerten Datei. → Wie empfohlen; Prüfung von
  A15: „Browser (Upload-Fehler) + Test (Erneut versuchen, Liste, Miniaturbild)“. (Morten Möller,
  2026-12-08)

## Verifikationsplan

- make check
- make e2e (neue Spec `uploads.spec.ts` auf allen fünf Geräteprojekten; vorhandene Specs
  `orders`, `dashboard`, `widget-network-simulator`, `start`, `shell`, `demo`, `gallery`,
  `unsupported-browser` unverändert grün)
- betroffene Tests: `packages/mock-api/src/uploads/uploads.test.ts`,
  `packages/mock-api/src/uploads/media-type.test.ts`, `packages/mock-api/src/status/status.test.ts`,
  `apps/web/src/api/http.test.ts`, `apps/web/src/features/orders/photos/photoSize.test.ts`,
  `apps/web/src/features/orders/photos/OrderPhotos.test.tsx`,
  `apps/web/src/features/orders/OrderDetail.test.tsx`
- Aufrufe: `grep` zu A5 und A18
- Browser: Auftragsdetail `/auftraege/<orderId>` mit Abschnitt „Fotos“ auf Phone (Kamera-Knopf),
  Tablet, Desktop (Drag & drop einer echten Datei aus dem Dateimanager) und Wide (Master-Detail)
  über `make e2e`; im Vorschau-Deploy ein Handyfoto über die Kamera hochladen und Ausrichtung
  sowie Größe prüfen

---
id: "0004"
title: Gemeinsame UI-Bausteine
status: Review
risk: high
adrs: ["0006", "0007", "0009", "0010"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Gemeinsame UI-Bausteine

## Ziel

Die Features der Welle 4 (Auftragsliste, Briefing-Formular, Dashboard) brauchen dieselben
Bausteine: Button, Eingabefeld, Dialog, Drawer, Toast mit „Rückgängig“, Skeleton, Leer- und
Fehlerzustand. Diese Spec baut sie einmal in `apps/web/src/ui/` auf Basis des UI SDK (ADR 0007),
gestaltet mit den CSS-Variablen aus Spec 0003, barrierefrei nach WCAG 2.2 AA und bedienbar mit
Maus, Finger und Tastatur. Gelöst ist es, wenn der Bildschirm „Bausteine“ unter `/bausteine` jeden
Baustein auf allen fünf Geräteprojekten zeigt und die End-to-End-Tests Fokusführung, Rückgängig,
Mindestgröße der Bedienelemente und reduzierte Bewegung dort prüfen.

## Scope

### Enthalten

- Bausteine in `apps/web/src/ui/`, jeweils mit CSS-Modul und Test:
  - `Button` (Varianten `primary` und `secondary`, Zustand „läuft“ bei einer asynchronen Aktion)
    auf `@ui-sdk/react/button`.
  - `Field` (Beschriftung, Beschreibung, Fehlertext, Pflichtfeld, Prüfung beim Absenden) auf
    `@ui-sdk/react/field` und `@ui-sdk/react/input`.
  - `Dialog` (Titel, Beschreibung, Inhalt, Fußzeile, Schließen-Button mit Icon) auf
    `@ui-sdk/react/dialog`.
  - `Drawer` auf `@ui-sdk/react/drawer`: unter 600 px Breite vom unteren Rand, ab 600 px vom
    rechten Rand. Der installierte Stand 0.1.0-beta.23 enthält einen Drawer; die offene Prüfung
    aus ADR 0007 ist damit erledigt.
  - Toast: eine Funktion `showToast` und eine `ToastRegion` auf `@ui-sdk/react/toast`; eine
    Meldung kann eine Aktion „Rückgängig“ tragen. Dauer 6 s, angehalten, solange Zeiger oder
    Fokus in der Meldung sind (Verhalten des UI SDK). Die Region steht einmal in der App-Shell.
  - `Skeleton` (Platzhalter während des Ladens) als eigenes HTML und CSS.
  - `EmptyState` und `ErrorState` (Titel, Text, optionale Aktion) als eigenes HTML und CSS.
- Texte der Bausteine (Schließen, Rückgängig, Name der Region der Meldungen, Ansage bei laufender
  Aktion) in `apps/web/src/ui/messages/de.json` und `en.json`, Namespace `ui`.
- Ein Feature `apps/web/src/features/gallery/` mit dem Bildschirm „Bausteine“ unter `/bausteine`,
  registriert über `route.tsx` wie jedes Feature. Er zeigt jeden Baustein in einer bedienbaren
  Beispielsituation und dient Besuchern der Demo und den End-to-End-Tests. Kein
  Navigationseintrag (siehe Offene Fragen).
- Der Startbildschirm nutzt `Skeleton` für den Ladezustand und `ErrorState` mit `Button` für den
  Fehlerzustand; `data-testid` bleiben gleich.
- `@layer ui-sdk;` am Anfang von `apps/web/src/styles/global.css`, damit eigene Regeln vor den
  Regeln des UI SDK gelten; eine CSS-Variable für den abgedunkelten Hintergrund hinter Dialog und
  Drawer in `apps/web/src/styles/tokens.css`.
- Hilfsdatei `apps/web/src/test/uiSdk.ts` mit den Ergänzungen für jsdom aus der Testanleitung des
  UI SDK; Tests von Bausteinen importieren sie. `apps/web/src/test/setup.ts` bleibt unverändert.
- `docs/architecture/overview.md`: Zeilen für `apps/web/src/shell/`, `apps/web/src/styles/` und
  `apps/web/src/ui/` in der Modultabelle (offener Punkt aus Spec 0003).
  `project-rules/frontend.md` nennt das Modul `ui` und seine Regeln.

### Nicht enthalten

- Tabelle, Card, Badge, Menü, Auswahlfelder als eigene Bausteine; sie entstehen mit dem ersten
  Feature, das sie braucht (0006 bis 0008).
- Ersatz der nativen Auswahlfelder der Shell (Sprache, Farbschema) durch Bausteine.
- Rücknahme von Daten über die API bei „Rückgängig“ (Optimistic Updates, Spec 0010); `showToast`
  ruft nur die übergebene Funktion auf.
- Bestätigungsdialoge (`confirm`, Alert Dialog), Tastenkürzel außer F6 für Meldungen (Spec 0012),
  axe in Playwright (Spec 0014).
- Änderungen an `packages/**`, `contracts/**`, `harness/**`, `project-rules/testing.md`,
  `project-rules/backend.md`, `package.json`, `apps/web/package.json`, `pnpm-lock.yaml`,
  `eslint.config.js` und `apps/web/src/test/setup.ts`.

## Begriffe

Diese Spec verwendet keine Fachbegriffe des Glossars. Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Baustein | Eine Komponente in `apps/web/src/ui/`, die Features statt `@ui-sdk/react` importieren (ADR 0007) |
| Meldung | Ein Toast: kurzer Hinweis am Rand, schließt sich nach 6 s, optional mit „Rückgängig“ |
| Fokusfalle | Tab und Umschalt+Tab bleiben im geöffneten Dialog oder Drawer (`modal` des UI SDK) |
| Bildschirm „Bausteine“ | Der Bildschirm unter `/bausteine` aus `apps/web/src/features/gallery/` |
| Geräteprojekt | Ein Playwright-Projekt mit festem Viewport und fester Eingabeart (Spec 0001) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | `Button` rendert ein natives `button` mit der Klasse seiner Variante. Gibt `onClick` ein Promise zurück, trägt der Button bis zu dessen Ende `data-pending`, ein zweiter Druck ruft `onClick` nicht erneut auf, und die Ansage für Screenreader kommt aus `ui/messages` („Wird ausgeführt …“, „Working …“). | Test |
| A2 | Auf dem Bildschirm „Bausteine“ hat jedes Eingabefeld des Formulars eine sichtbare Beschriftung als zugänglichen Namen und die Beschreibung in `aria-describedby`. „Speichern“ mit leerem Pflichtfeld „Name“ zeigt den Fehlertext „Bitte einen Namen eingeben.“, setzt `aria-invalid="true"`, nimmt den Fehlertext in `aria-describedby` auf und setzt den Fokus auf das Feld. Nach Eingabe eines Namens verschwindet der Fehler; „Speichern“ zeigt dann die Meldung „Gespeichert“. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A3 | „Dialog öffnen“ per Tastatur (Fokus, Enter) öffnet einen Dialog mit `role="dialog"`, `aria-modal="true"` und dem Titel als Namen; der Fokus steht im ersten Eingabefeld. Tab und Umschalt+Tab bleiben im Dialog. Escape, „Abbrechen“, der Schließen-Button und ein Druck außerhalb des Dialogs schließen ihn; danach hat „Dialog öffnen“ den Fokus. „Übernehmen“ schließt den Dialog und zeigt den eingegebenen Wert auf dem Bildschirm. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A4 | „Drawer öffnen“ öffnet einen Drawer mit `aria-modal="true"` und dem Titel als Namen: auf `phone` am unteren Rand über die volle Breite, höchstens 85 % der Höhe; auf `tablet-portrait`, `tablet-landscape`, `desktop` und `wide` am rechten Rand über die volle Höhe, höchstens 448 px breit. Nach Öffnen per Tastatur steht der Fokus im Drawer; Tab und Umschalt+Tab bleiben im Drawer; Escape und der Schließen-Button schließen ihn, danach hat „Drawer öffnen“ den Fokus. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A5 | „Entfernen“ an einem der drei Beispieleinträge nimmt ihn aus der Liste und zeigt eine Meldung mit seinem Namen und dem Button „Rückgängig“. „Rückgängig“ stellt den Eintrag an seiner alten Stelle wieder her und schließt die Meldung. Die Meldung liegt ganz im Viewport und überdeckt die Navigation der Shell nicht. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A6 | Ohne Aktion schließt die Meldung nach 6 s, der Eintrag bleibt entfernt. F6 setzt den Fokus in die Meldung; solange der Fokus dort steht, schließt sie auch nach 10 s nicht; Tab auf „Rückgängig“ und Enter stellen den Eintrag wieder her. Die Region der Meldungen heißt „Benachrichtigungen“. | Bildschirm: End-to-End-Test auf allen Geräteprojekten (Uhr von Playwright) |
| A7 | `showToast` mit `undo` zeigt eine Meldung mit „Rückgängig“ und ruft die Funktion bei Druck genau einmal auf; ohne `undo` hat die Meldung keinen Aktions-Button. Englisch: „Undo“, Region „Notifications“. | Test |
| A8 | Während der Startbildschirm lädt, zeigt er `Skeleton`: ein Element mit `role="status"` und dem nur vorgelesenen Text „Demo-Status wird geladen …“, die Balken mit `aria-hidden`. Bei einer Fehlerantwort von `/api/status` zeigt er `ErrorState` mit `role="alert"` und „Erneut versuchen“; der Druck lädt erneut. `data-testid` `start-loading`, `start-error` und `start-retry` bleiben. | Test |
| A9 | Nach dem Entfernen aller drei Beispieleinträge zeigt der Bildschirm „Bausteine“ den Leerzustand mit Titel, Text und dem Button „Beispiele wiederherstellen“, der die drei Einträge zurückbringt. Das Beispiel des Fehlerzustands hat `role="alert"` und den Button „Erneut versuchen“. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A10 | Bei `pointer: coarse` (`phone`, `tablet-portrait`, `tablet-landscape`) ist jedes Bedienelement des Bildschirms „Bausteine“, des geöffneten Dialogs, des geöffneten Drawers und der Meldung mindestens 44 × 44 px groß, bei `pointer: fine` (`desktop`, `wide`) mindestens 24 × 24 px. Jedes dieser Elemente ist per Tab erreichbar und zeigt im Fokus einen Umriss (`outline-style` nicht `none`). | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A11 | Mit `prefers-reduced-motion: reduce` haben der Inhalt von Dialog und Drawer und die Meldung `transition-duration` `0s` und das Skeleton `animation-duration` `0s`; ohne die Einstellung hat das Skeleton eine Animation. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A12 | Die CSS-Dateien in `apps/web/src/ui/` und `apps/web/src/features/gallery/` enthalten keine Farbwerte; die einzige neue Farbe (`--color-backdrop`) steht als `light-dark()`-Paar in `apps/web/src/styles/tokens.css`. Im dunklen Farbschema hat der Inhalt des Dialogs den Hintergrund `rgb(27, 30, 35)`. | Test; Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A13 | Nur Dateien in `apps/web/src/ui/` importieren `@ui-sdk/react` oder `@ui-sdk/core`; Tests sind ausgenommen. | Test |
| A14 | Alle Texte der Bausteine und des Bildschirms „Bausteine“ kommen aus `apps/web/src/ui/messages/` und `apps/web/src/features/gallery/messages/` (Deutsch und Englisch); nach Umschalten auf Englisch heißt der Titel „Components“ und der Button der Meldung „Undo“. `make lint` ist erfolgreich. | Test, Aufruf; Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A15 | `docs/architecture/overview.md` hat in der Modultabelle je eine Zeile für `apps/web/src/shell/`, `apps/web/src/styles/` und `apps/web/src/ui/` mit Inhalt und „Nutzt“; die Zeile der Features nennt `ui` und den Typ `NavigationEntry` aus `shell`. `project-rules/frontend.md` nennt das Modul `ui`, die Importrichtung `shell` → `ui`, `showToast` und die Regel aus A13. | Aufruf |

## Contracts

keine. Die Bausteine rufen keine API auf; der Startbildschirm nutzt `/api/status` wie bisher.

## Risiko

Stufe: high (geändert in der Umsetzung, ADR 0010)
Begründung der Änderung: Der Lauf von `harness/scripts/risk-level.sh --base origin/main
--include-working-tree` auf dem Diff ergibt `risk: high`: „keywords: 1 added lines match (token),
medium raised to high“. Das Skript prüft jede hinzugefügte Zeile zusammen mit ihrem Dateipfad; der
Pfad `apps/web/src/styles/tokens.css` enthält „token“, darum hebt die eine Zeile
`--color-backdrop: light-dark(…)` die Stufe. Die Person hat entschieden, mit Stufe high
weiterzumachen und die Entscheidung in ADR 0010 festzuhalten (Session, 2026-12-08).
Ursprüngliche Einschätzung:
Begründung: `harness/scripts/risk-level.sh --files-from <Liste aus Umsetzung> --format text`
ergibt `risk: medium`: alle Dateien unter `apps/**` (auch Tests und End-to-End-Specs, weil
`apps/**` medium vor den Mustern für low greift) und `project-rules/frontend.md` sind medium,
`docs/**` low. Kein Manifest, kein Lockfile, keine neue Abhängigkeit.
Eskalator Schlüsselwörter: Der Lauf auf dem Diff prüft hinzugefügte Zeilen in allen Dateien
außer `docs/**`. Wahrscheinliche Treffer und ihre Vermeidung:
- „token“: Spec 0003 stieg dadurch auf high. Die neuen Zeilen nennen Variablen nur mit ihrem
  Namen (`var(--color-surface)`), nicht die Datei `tokens.css` und nicht das Wort „Design-Token“;
  in `tokens.css` kommt nur die Zeile `--color-backdrop: light-dark(…)` hinzu. In
  `project-rules/frontend.md` bleiben die bestehenden Zeilen mit „token“ unverändert, auch die
  Zeile `sources:` im Frontmatter (sie nennt `tokens.css`); neue Zeilen sprechen von
  „CSS-Variablen aus `apps/web/src/styles/`“. Tests und End-to-End-Specs zählen mit und nennen die
  Datei ebenfalls nicht. Der Baustein `token-input` des UI SDK wird nicht verwendet.
- „password“, „secret“: `Field` bekommt kein Beispiel mit `type="password"`.
- „truncate“: keine CSS-Klasse und kein Bezeichner dieses Namens.
- Gate-Marker (`.skip(`, `eslint-disable`, `@ts-expect-error`): keine.
Erwartete Stufe nach dem Lauf auf dem Diff: medium. Trifft ein Schlüsselwort doch, steigt die
Stufe auf high, und `harness/policies/adr.md`, Bedingung 1, verlangt ein ADR; `/implement` hält
dann an.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`); der Pull
Request braucht den Status `verified` auf dem Head. Reviews: Code und Sicherheit (medium); mit
Stufe high zusätzlich Architektur.
ADR nötig: ja, ADR 0010 (Bedingung 1, Stufe high). Ursprünglich: nein, weil die Stufe medium ist (Bedingung 1 trifft nicht zu), keine Abhängigkeit,
kein Framework und kein Contract hinzukommt (Bedingungen 2 und 3) und die Spec bestehenden
Entscheidungen folgt: ADR 0007 (UI SDK ohne `web.css`, Bausteine in `apps/web/src/ui/`, Features
importieren nur von dort; Drawer aus dem UI SDK statt eigenem HTML, wie ADR 0007 offen ließ),
ADR 0006 (die Warteschlange der Meldungen aus `createToaster` ist kein Zustand der Anwendung,
sondern flüchtige Anzeige; kein globaler Store), ADR 0009 (Farben nur in `tokens.css` als
`light-dark()`-Paare). Die Importrichtung `shell` → `ui` und das Feature `gallery` sind lokale
Folgen ohne Alternative von Gewicht (Bedingung 4): `project-rules/frontend.md` sah `ui` als
geteiltes Modul bereits vor. Keine Abweichung von `harness/architecture.md` oder
`harness/testing.md`.

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit: `@ui-sdk/react` und `@ui-sdk/core` 0.1.0-beta.23 decken Button,
  Field, Dialog, Drawer und Toast ab; Skeleton, Leer- und Fehlerzustand sind eigenes HTML und CSS.
  `apps/web/package.json` und `pnpm-lock.yaml` bleiben unverändert.
- Neues Modul `apps/web/src/ui/` (Namespace `ui`, `data-testid`-Präfix `ui-`). Nur dieses Modul
  importiert `@ui-sdk/*`, geprüft durch `apps/web/src/ui/imports.test.ts` (keine Änderung an
  `eslint.config.js`). Neue Importrichtung `shell` → `ui`: die App-Shell rendert die
  `ToastRegion`; `classNames.ts` zieht von `shell` nach `ui`.
- Neues Feature `apps/web/src/features/gallery/` mit dem Bildschirm „Bausteine“ unter
  `/bausteine`, im Production-Build erreichbar, ohne Navigationseintrag; Beispieldaten nur im
  Zustand der Komponente, keine API.
- Werte als Design-Entscheidung der Person: `--color-backdrop: light-dark(#1b1d2166, #00000099)`
  in `tokens.css`; Dauer einer Meldung 6 s; Drawer unter 600 px unten (höchstens 85 % der Höhe),
  sonst rechts (`min(28rem, 100%)` breit); Dialog `min(32rem, 100% - 2 * var(--space-4))` breit.
- `@layer ui-sdk;` als erste Zeile von `global.css` und die Regel des UI SDK für `[data-slot][hidden]`
  in dieser Schicht (Anleitung „Styling and Animation“ des UI SDK).

Dateien:

- `apps/web/src/ui/Button.tsx`: neu, `Button` auf `@ui-sdk/react/button`, Varianten `primary` und `secondary`, `pendingAnnouncement` aus `ui/messages`
- `apps/web/src/ui/Button.module.css`: neu, Varianten, `data-pending`, `data-disabled`, Mindestgröße `var(--size-target)`
- `apps/web/src/ui/Button.test.tsx`: neu
- `apps/web/src/ui/Field.tsx`: neu, `Field` mit `label`, `description`, Fehlertexten je Prüfung (`valueMissing`, `typeMismatch`) und Eigenschaften des Eingabefelds
- `apps/web/src/ui/Field.module.css`: neu
- `apps/web/src/ui/Field.test.tsx`: neu
- `apps/web/src/ui/Dialog.tsx`: neu, `Dialog` (gesteuert mit `open` und `onOpenChange`, `trigger`, `title`, `description`, `footer`), `modal`, Schließen-Button mit `aria-label` aus `ui/messages`
- `apps/web/src/ui/Dialog.module.css`: neu, Inhalt, Hintergrund mit `var(--color-backdrop)`, Übergänge mit `var(--motion-duration)` über `data-starting-style` und `data-ending-style`
- `apps/web/src/ui/Dialog.test.tsx`: neu
- `apps/web/src/ui/Drawer.tsx`: neu, `Drawer` mit derselben Schnittstelle wie `Dialog`, `side` aus `useMediaQuery('(min-width: 600px)')`
- `apps/web/src/ui/Drawer.module.css`: neu, Größe je Seite, Fläche, Hintergrund
- `apps/web/src/ui/Drawer.test.tsx`: neu
- `apps/web/src/ui/CloseIcon.tsx`: neu, inline SVG mit `aria-hidden`
- `apps/web/src/ui/toast.ts`: neu, ein `createToaster({ duration: 6000 })` und `showToast({ title, description?, undo? })`
- `apps/web/src/ui/ToastRegion.tsx`: neu, `ToastRegion` des UI SDK mit Titel, Beschreibung, `ToastAction` „Rückgängig“, `aria-label` aus `ui/messages`
- `apps/web/src/ui/ToastRegion.module.css`: neu, Stapel unten rechts, auf schmalen Fenstern über der Leiste der Navigation (`var(--size-bottom-bar)`)
- `apps/web/src/ui/toast.test.tsx`: neu
- `apps/web/src/ui/Skeleton.tsx`: neu, Container mit `role="status"` und nur vorgelesenem Text, Balken mit `aria-hidden`
- `apps/web/src/ui/Skeleton.module.css`: neu, Puls-Animation, aus bei reduzierter Bewegung (Regel in `global.css`)
- `apps/web/src/ui/Skeleton.test.tsx`: neu
- `apps/web/src/ui/EmptyState.tsx`: neu, Titel, Text, optionale Aktion
- `apps/web/src/ui/ErrorState.tsx`: neu, `role="alert"`, Titel, Text, optionaler Button „Erneut versuchen“ mit eigenem `data-testid`
- `apps/web/src/ui/StateMessage.module.css`: neu, gemeinsames Aussehen von Leer- und Fehlerzustand
- `apps/web/src/ui/StateMessage.test.tsx`: neu, Leer- und Fehlerzustand
- `apps/web/src/ui/useMediaQuery.ts`: neu, Hook über `matchMedia` mit `useSyncExternalStore`
- `apps/web/src/ui/classNames.ts`: neu, Inhalt aus `apps/web/src/shell/classNames.ts`
- `apps/web/src/ui/imports.test.ts`: neu, kein Quelltext außerhalb von `apps/web/src/ui/` importiert `@ui-sdk/`
- `apps/web/src/ui/messages/de.json`: neu
- `apps/web/src/ui/messages/en.json`: neu
- `apps/web/src/test/uiSdk.ts`: neu, Ergänzungen für jsdom aus der Testanleitung des UI SDK und `__UI_SDK_STRICT__`
- `apps/web/src/shell/classNames.ts`: löschen
- `apps/web/src/shell/Navigation.tsx`: ändern, `classNames` aus `apps/web/src/ui/classNames.ts`
- `apps/web/src/shell/AppShell.tsx`: ändern, rendert `ToastRegion`
- `apps/web/src/shell/AppShell.test.tsx`: ändern, importiert `apps/web/src/test/uiSdk.ts`, Region der Meldungen vorhanden
- `apps/web/src/styles/global.css`: ändern, `@layer ui-sdk;` als erste Zeile, Regel für `[data-slot][hidden]`
- `apps/web/src/styles/tokens.css`: ändern, `--color-backdrop`
- `apps/web/src/features/gallery/route.tsx`: neu, `route` für `/bausteine`, kein `navigation`
- `apps/web/src/features/gallery/GalleryScreen.tsx`: neu, Abschnitte Formular, Dialog, Drawer, Meldung mit Rückgängig, Skeleton, Leer- und Fehlerzustand
- `apps/web/src/features/gallery/GalleryScreen.module.css`: neu
- `apps/web/src/features/gallery/GalleryScreen.test.tsx`: neu
- `apps/web/src/features/gallery/ExampleList.tsx`: neu, drei Beispieleinträge mit „Entfernen“, `showToast` mit `undo`, `EmptyState` mit „Beispiele wiederherstellen“
- `apps/web/src/features/gallery/messages/de.json`: neu
- `apps/web/src/features/gallery/messages/en.json`: neu
- `apps/web/src/features/start/StartScreen.tsx`: ändern, `Skeleton` und `ErrorState` mit `Button`, gleiche `data-testid`
- `apps/web/src/features/start/StartScreen.test.tsx`: ändern, importiert `apps/web/src/test/uiSdk.ts`, Fälle für `role="status"` und `role="alert"`
- `apps/web/e2e/gallery.spec.ts`: neu
- `project-rules/frontend.md`: ändern, Modul `ui`, Importrichtung, `@ui-sdk/*` nur in `ui`, `showToast`, `@layer ui-sdk`, `data-testid`-Präfix `ui-`, Hilfsdatei für jsdom
- `docs/architecture/overview.md`: ändern, Zeilen für `apps/web/src/shell/`, `apps/web/src/styles/`, `apps/web/src/ui/`; Zeilen der Features und von `i18n` nachziehen
- `docs/specs/0004-gemeinsame-ui-bausteine.md`: neu

Schritte:

1. `apps/web/src/test/uiSdk.ts` nach der Testanleitung des UI SDK; `global.css` mit
   `@layer ui-sdk;`; `--color-backdrop` in `tokens.css`; `classNames.ts` nach `ui` ziehen.
2. `Button`, `Field`, `Skeleton`, `EmptyState`, `ErrorState` mit CSS-Modulen, Texten und Tests
   (A1, A8, A14). Bedienelemente mindestens `var(--size-target)`, Übergänge mit
   `var(--motion-duration)`, Farben nur über Variablen.
3. `Dialog`, `Drawer` mit `useMediaQuery` und `CloseIcon`; Tests zu Fokus, Escape und Rückkehr
   des Fokus in jsdom, soweit die Ergänzungen reichen (Lage und Fokusfalle prüft der Browser).
4. `toast.ts` und `ToastRegion`; `AppShell` rendert die Region. Test zu A7.
5. `imports.test.ts` (A13).
6. Feature `gallery`: `route.tsx`, `GalleryScreen`, `ExampleList`, Texte. `data-testid` mit Präfix
   `gallery-` (`gallery-screen`, `gallery-name`, `gallery-email`, `gallery-save`,
   `gallery-dialog-open`, `gallery-dialog-cancel`, `gallery-dialog-apply`,
   `gallery-dialog-result`, `gallery-drawer-open`, `gallery-list`, `gallery-list-item`,
   `gallery-remove`, `gallery-empty`, `gallery-restore`, `gallery-skeleton`, `gallery-error`,
   `gallery-retry`); in `ui` Präfix `ui-` (`ui-dialog`, `ui-dialog-close`, `ui-drawer`,
   `ui-drawer-close`, `ui-toast-region`, `ui-toast`, `ui-toast-undo`).
7. Startbildschirm auf `Skeleton` und `ErrorState` umstellen; `StartScreen.test.tsx` anpassen.
8. Vor dem End-to-End-Test prüfen, dass `page.clock` die Dauer der Meldung steuert; steuert sie
   sie nicht, ist das eine Abweichung vom Plan und eine Rückfrage. Dann
   `apps/web/e2e/gallery.spec.ts` für A2 bis A6, A9 bis A12 und A14.
9. `docs/architecture/overview.md` und `project-rules/frontend.md` nachziehen, ohne die
   bestehenden Zeilen mit „token“ zu ändern (siehe Risiko).
10. `make check` und `make e2e`; `harness/scripts/risk-level.sh --base origin/main
    --include-working-tree --format text` vor dem Push, Ergebnis medium erwartet.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/src/ui/Button.test.tsx`: renders a native button per variant; stays pending while the action runs and ignores a second press; announces the pending action in German and English |
| A2 | `apps/web/e2e/gallery.spec.ts`: validates the form fields and focuses the first invalid field (alle Geräteprojekte); `apps/web/src/ui/Field.test.tsx`: links label, description and error to the input |
| A3 | `apps/web/e2e/gallery.spec.ts`: keeps the focus inside the dialog and returns it to the trigger (alle Geräteprojekte; Escape, Abbrechen, Schließen-Button, Druck außerhalb, Übernehmen); `apps/web/src/ui/Dialog.test.tsx`: names the dialog by its title and closes with Escape |
| A4 | `apps/web/e2e/gallery.spec.ts`: opens the drawer from the edge of the device and keeps the focus inside (alle Geräteprojekte; Erwartung je Projektname über `boundingBox()`); `apps/web/src/ui/Drawer.test.tsx`: names the drawer by its title and closes with Escape |
| A5 | `apps/web/e2e/gallery.spec.ts`: removes an entry and restores it with undo (alle Geräteprojekte; Lage der Meldung im Viewport, keine Überdeckung mit `shell-navigation`) |
| A6 | `apps/web/e2e/gallery.spec.ts`: closes the toast after six seconds; keeps the toast while it has the focus and restores the entry with the keyboard (alle Geräteprojekte, `page.clock`) |
| A7 | `apps/web/src/ui/toast.test.tsx`: shows a toast with undo and calls it once; shows a toast without an action; names the region in German and English |
| A8 | `apps/web/src/features/start/StartScreen.test.tsx`: shows the loading state; shows the error state and retries (Fehlerantwort mit `server.use`); `apps/web/src/ui/Skeleton.test.tsx`: announces the label and hides the bars |
| A9 | `apps/web/e2e/gallery.spec.ts`: shows the empty state after the last entry and restores the examples; shows the error state (alle Geräteprojekte); `apps/web/src/ui/StateMessage.test.tsx`: renders the empty state and the error state with their actions |
| A10 | `apps/web/e2e/gallery.spec.ts`: gives every control the minimum target size; reaches every control with the keyboard and shows the focus outline (alle Geräteprojekte; 44 px bei Touch, 24 px bei Maus; Dialog, Drawer und Meldung geöffnet) |
| A11 | `apps/web/e2e/gallery.spec.ts`: switches off transitions and animations for reduced motion (alle Geräteprojekte, `page.emulateMedia({ reducedMotion })`) |
| A12 | `apps/web/src/styles/tokens.test.ts` (unverändert): keeps colour values in tokens.css; `apps/web/e2e/gallery.spec.ts`: uses the surface colour of the dark scheme in the dialog (alle Geräteprojekte) |
| A13 | `apps/web/src/ui/imports.test.ts`: imports the UI SDK only in the ui module |
| A14 | `scripts/check-messages.test.ts` (unverändert) und Aufruf `make lint`; `apps/web/src/features/gallery/GalleryScreen.test.tsx`: shows the texts in German and English; `apps/web/e2e/gallery.spec.ts`: shows the gallery in English (alle Geräteprojekte) |
| A15 | Aufruf: `grep` nach `apps/web/src/shell/`, `apps/web/src/styles/` und `apps/web/src/ui/` im Abschnitt „Modulgrenzen“ von `docs/architecture/overview.md` findet je eine Tabellenzeile; `project-rules/frontend.md` im Review |

Testdaten-Zustände: nur `fresh` (neuer Browser-Kontext, leere IndexedDB, leerer `localStorage`);
die Beispieleinträge des Bildschirms „Bausteine“ liegen im Zustand der Komponente.
Contracts: keine neu zu erzeugen.

## Offene Fragen

- [x] Bekommt der Bildschirm „Bausteine“ einen Navigationseintrag? Empfehlung: nein. Die
  Navigation bleibt den Ansichten der Fotografin vorbehalten; der Bildschirm ist über
  `/bausteine` erreichbar, und Spec 0015 verlinkt ihn im README. → Kein Navigationseintrag. (Morten Möller, 2026-12-08)
- [x] Die Tabelle Areas in `project-rules/testing.md` nennt `apps/web/src/ui/` nicht; die Datei
  gehört in dieser Welle Spec 0005. → Spec 0005 nimmt `apps/web/src/ui/` in die Tabelle Areas auf.
  (Session, 2026-12-08, Abgleich der Welle)
- [x] Der Lauf von `risk-level.sh` auf dem Diff ergibt high statt medium, weil das Skript den
  Dateipfad `tokens.css` beim Abgleich der Schlüsselwörter mitzählt. Weiter mit Stufe high und
  einem ADR, oder den Hintergrund mit `color-mix()` ohne Zeile in `tokens.css` bauen? → Weiter mit
  Stufe high, ADR 0010 mit Status `accepted`; `color-mix()` verworfen. (Morten Möller, 2026-12-08)
- [x] Die Werte unter „Entscheidungen“ (Farbe des Hintergrunds hinter Dialog und Drawer,
  Dauer einer Meldung 6 s, Größen von Drawer und Dialog) sind ein Vorschlag. Übernehmen oder
  eigene Werte nennen? Empfehlung: übernehmen. → Übernehmen. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (alle fünf Geräteprojekte)
- betroffene Tests: `apps/web/src/ui/*.test.tsx`, `apps/web/src/ui/imports.test.ts`,
  `apps/web/src/features/gallery/GalleryScreen.test.tsx`,
  `apps/web/src/features/start/StartScreen.test.tsx`, `apps/web/src/shell/AppShell.test.tsx`,
  `apps/web/src/app/router.test.tsx`, `apps/web/src/styles/tokens.test.ts`,
  `scripts/check-messages.test.ts`, `apps/web/e2e/gallery.spec.ts`, `apps/web/e2e/shell.spec.ts`,
  `apps/web/e2e/start.spec.ts`
- Browser: Bildschirm „Bausteine“ unter `/bausteine` und Startbildschirm auf `phone`,
  `tablet-portrait`, `tablet-landscape`, `desktop` und `wide` (Formular, Dialog, Drawer, Meldung
  mit Rückgängig, Leer- und Fehlerzustand, hell und dunkel, Tastatur), auf der Vorschau-URL von
  Vercel

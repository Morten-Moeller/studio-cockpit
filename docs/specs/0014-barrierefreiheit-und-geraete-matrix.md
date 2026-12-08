---
id: "0014"
title: Barrierefreiheit und Geräte-Matrix
status: Review
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: "freigegeben in der Session"
---

# Barrierefreiheit und Geräte-Matrix

## Ziel

Die Qualitätsziele der Roadmap zur Barrierefreiheit (WCAG 2.2 AA, axe ohne Befund auf jeder
Ansicht, `prefers-reduced-motion`, Touch-Ziele ab 44 × 44 px, Bedienung per Tastatur) werden in
`make e2e` auf allen fünf Geräteprojekten geprüft statt behauptet. Die Messung vom 2026-12-08
(Stand 83ff01a) findet wenige, aber echte Befunde: eine Schaltfläche und vier fokussierte
Bedienelemente hinter der Leiste unten auf dem Phone, einen zu kleinen Link auf „Seite nicht
gefunden“, eine zu breite Woche im Widget „Diese Woche“ und einen inaktiven Navigationseintrag auf
Unterseiten. Gelöst ist es, wenn `apps/web/e2e/accessibility.spec.ts` und
`apps/web/e2e/long-words.spec.ts` auf allen fünf Projekten grün sind und die Befunde behoben sind.

## Scope

### Enthalten

- Hilfsmodul `apps/web/e2e/accessibility.ts`: `expectNoAxeFindings(page)` mit
  `@axe-core/playwright` (Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`,
  `best-practice`), Messung der Zielgrößen und Gang mit der Tab-Taste.
- `apps/web/e2e/accessibility.spec.ts`: eine Tabelle aller Ansichten und Zustände (unter
  `Umsetzung`), je Ansicht axe im hellen und dunklen Farbschema, Zielgrößen, Fokus; dazu
  reduzierte Bewegung und der Fehlerzustand des Widgets „Notizen“ (Issue #16).
- `apps/web/e2e/long-words.spec.ts`: lange deutsche Wörter in Kunde, Auftrag, Notiz und
  Briefing-Entwurf auf jeder Ansicht in Deutsch und Englisch, ohne horizontales Überlaufen.
- Benannter Testdaten-Zustand `long-words` in `packages/mock-api/src/seed/` (Offene Frage 2).
- Korrekturen der gemessenen Befunde in `apps/web/src/` (Tabelle unter `Umsetzung`):
  Shell auf dem Phone (Offene Frage 1), Link auf „Seite nicht gefunden“, Woche im Widget „Diese
  Woche“, Umbruch langer Wörter, aktiver Navigationseintrag auf Unterseiten.
- Navigation der Shell: „Aufträge“ und „Briefing“ sind auf `/auftraege/<id>` und
  `/briefing/<id>` als aktuelle Seite markiert (Nachtrag aus 0007 und 0011).
- Issue #16 (A19 von 0010, Größe von `widget-notes-retry`): Prüfung als End-to-End-Fall; der PR
  schließt das Issue.
- `project-rules/testing.md` und `project-rules/frontend.md`: Regeln zu axe, neuen Ansichten,
  Zustand `long-words`, Umbruch und Navigation.

### Nicht enthalten

- `README.md` und `docs/assets/` (Spec 0015 in derselben Welle).
- Änderungen an Token-Werten in `apps/web/src/styles/tokens.css`: Farbwerte sind die
  Entscheidung der Person (`project-rules/frontend.md`); der Kontrast der Token-Paare ist in
  `apps/web/src/styles/tokens.test.ts` geprüft. axe meldet mit Stand 83ff01a keinen
  Kontrastbefund.
- Ergebnisse von axe mit Status `incomplete` (Hintergrund nicht bestimmbar, heute nur
  `color-contrast` in Widget-Karten, Liste und Detail auf dem Phone): werden im Test ausgegeben,
  beenden ihn nicht.
- Prüfung mit Screenreadern und manuelle Prüfung aller Erfolgskriterien von WCAG 2.2; axe deckt
  nur einen Teil ab. Folge-Spec, falls die Demo ein Prüfprotokoll braucht.
- Neue Geräteprojekte, Firefox und WebKit; `apps/web/playwright.config.ts` bleibt unverändert.
- Messung im Messprofil von `make perf` und Änderungen an `apps/web/e2e/performance/`.
- Neue Bedienung per Tastatur: Drag & drop, Menüs, Befehlspalette und Kürzel haben ihre
  End-to-End-Fälle aus 0008 und 0012.

## Begriffe

Diese Spec verwendet aus `docs/domain/glossary.md` keine Fachbegriffe (das Glossar ist leer).
Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Ansicht | Ein Bildschirm in einem Zustand: Route, Testdaten-Zustand, Netzwerk und geöffnete Überlagerung (Dialog, Drawer, Menü) |
| Befund | Ein Eintrag in `violations` von axe |
| Zielgröße | Breite und Höhe des Rechtecks eines Bedienelements, bei Radio und Checkbox des umgebenden `label` |
| Tab-Gang | Bis zu 60 Drücke auf `Tab` ab dem Laden einer Ansicht; je Halt der fokussierte Knoten |
| Langes Wort | `Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung` (67 Zeichen) und `Rechtsschutzversicherungsgesellschaften` (39 Zeichen) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | axe meldet auf jeder Ansicht der Tabelle unter `Umsetzung` keinen Befund, auf allen fünf Geräteprojekten und im hellen und im dunklen Farbschema (`colorScheme`); eine Ansicht, die es auf einem Projekt nicht gibt (Filter-Drawer ab Desktop), wird dort übersprungen und im Testnamen genannt. | End-to-End |
| A2 | `expectNoAxeFindings` prüft mit den Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` und `best-practice`; kein `disableRules`, kein `exclude`. Bei einem Befund nennt die Meldung Ansicht, Regel, Ziel und `failureSummary`. | Aufruf (`grep`), Gegenprobe |
| A3 | Auf `/bausteine` meldet axe auf `phone` keinen Befund `target-size` mehr (heute `gallery-drawer-open` hinter der Leiste unten, sichtbar 141,9 × 5 px). | End-to-End (`/verify` im Browser) |
| A4 | Mit `reducedMotion: 'reduce'` liefert `document.getAnimations()` nach dem Öffnen der Befehlspalette und auf `/bausteine` während des Ladens eine leere Liste, und kein Element hat eine berechnete `transition-duration` oder `animation-duration` über 0; ohne Einstellung gibt es dort Animationen (Gegenprobe). | End-to-End |
| A5 | Auf `phone`, `tablet-portrait` und `tablet-landscape` ist jedes sichtbare Bedienelement jeder Ansicht mindestens 44 × 44 px groß, auf `desktop` und `wide` mindestens 24 × 24 px; auch `not-found-home-link` (heute 148 × 18 px auf allen Projekten). | End-to-End |
| A6 | Scheitert nur `GET /api/notes`, zeigt die Karte „Notizen“ `widget-notes-retry` mit mindestens 44 × 44 px auf den Touch-Projekten und 24 × 24 px auf `desktop` und `wide`; die anderen Widgets zeigen ihren Inhalt (Issue #16). | End-to-End |
| A7 | Im Tab-Gang jeder Ansicht hat jeder fokussierte Knoten eine sichtbare Fokusanzeige (`outline` oder `box-shadow`) und liegt mit seinem Mittelpunkt nicht unter der Navigation (heute auf `phone`: `widget-network-simulator-latency`, `-error-rate`, `-reset` auf `/dashboard`, `gallery-drawer-open` auf `/bausteine`). | End-to-End (`/verify` im Browser) |
| A8 | Unter 600 px liegt kein Inhalt von `shell-main` unter der Leiste unten: Der Bereich `shell-main` scrollt selbst, die Leiste bleibt sichtbar, `document.documentElement.scrollWidth` bleibt höchstens `innerWidth` (Offene Frage 1). | End-to-End |
| A9 | Der Navigationseintrag „Aufträge“ hat `aria-current="page"` auf `/auftraege` und `/auftraege/<id>`, „Briefing“ auf `/briefing` und `/briefing/<id>`; „Start“ nur auf `/`. | Test, End-to-End |
| A10 | Mit dem Zustand `long-words` zeigt jede Ansicht aus A1 ohne Überlagerung in Deutsch und Englisch kein horizontales Überlaufen der Seite (`scrollWidth` ≤ `clientWidth`) und kein Element, das breiter als sein Kasten ist, außer Elementen mit `text-overflow: ellipsis`, `overflow-x: auto` oder `scroll`, Eingabefeldern und `.visually-hidden`; das lange Wort steht in Liste, Detail, „Nächste Aufträge“, „Diese Woche“, „Notizen“ und der Liste der Entwürfe. | End-to-End |
| A11 | Das Widget „Diese Woche“ passt auf `tablet-landscape` und `wide` in seine Karte (heute 483 > 472 px und 523 > 518 px, Tagesüberschriften 71 bis 73 px in Spalten von 54 bis 61 px); „Keine Aufträge“ läuft nicht über seinen Tag hinaus. | End-to-End (A10), `/verify` im Browser |
| A12 | `applyTestState('long-words', { now })` schreibt die Beispieldaten und zusätzlich einen Kunden, einen Auftrag am nächsten Tag und eine Notiz mit den langen Wörtern; die Schemas aus `packages/schema` nehmen jeden Datensatz an. | Test |
| A13 | `project-rules/testing.md` nennt `apps/web/e2e/accessibility.spec.ts` mit der Regel „eine neue Ansicht bekommt eine Zeile in der Tabelle der Ansichten“, die Tags, den Zustand `long-words` und das Double von `fetch` für einen einzelnen Fehler; `project-rules/frontend.md` nennt die Regeln zu `NavLink`, Umbruch langer Wörter und dem Scrollbereich auf dem Phone. | Aufruf (`grep`) |
| A14 | Die vorhandenen End-to-End-Specs und Komponententests bleiben auf allen fünf Projekten grün; `make check` ist grün. | Aufruf (`make check`, `make e2e`) |

## Contracts

keine. Keine Datei unter `contracts/`, keine Änderung an Schemas oder Handlern. Der Zustand
`long-words` erweitert nur das Enum `TestState` der Testdaten in `packages/mock-api`.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 17, changed lines: 0
  medium  apps/web/e2e/accessibility.spec.ts  (apps/**)
  medium  apps/web/e2e/accessibility.ts  (apps/**)
  medium  apps/web/e2e/long-words.spec.ts  (apps/**)
  medium  apps/web/e2e/shell.spec.ts  (apps/**)
  medium  apps/web/src/app/NotFoundScreen.module.css  (apps/**)
  medium  apps/web/src/app/NotFoundScreen.tsx  (apps/**)
  medium  apps/web/src/features/widgets/this-week/ThisWeekWidget.module.css  (apps/**)
  medium  apps/web/src/shell/AppShell.module.css  (apps/**)
  medium  apps/web/src/shell/AppShell.test.tsx  (apps/**)
  medium  apps/web/src/shell/Navigation.tsx  (apps/**)
  medium  apps/web/src/styles/global.css  (apps/**)
  low     docs/specs/0014-barrierefreiheit-und-geraete-matrix.md  (docs/**)
  medium  packages/mock-api/src/seed/demo-state.test.ts  (packages/**)
  medium  packages/mock-api/src/seed/demo-state.ts  (packages/**)
  medium  packages/mock-api/src/seed/long-words.ts  (packages/**)
  medium  project-rules/frontend.md  (project-rules/**)
  medium  project-rules/testing.md  (project-rules/**)
```

Stufe: medium
Begründung: UI mit Wirkung für Nutzer (Scrollbereich der Shell auf dem Phone, Navigation) und
Regeln in `project-rules/`. Keine Gate-Datei, kein Workflow, kein Manifest, kein Lockfile, keine
neue Abhängigkeit, keine neue Version des IndexedDB-Schemas. Die geplanten Zeilen brauchen kein
Schlüsselwort aus `keywords` in `harness/risk-matrix.yml` und keinen `gate_marker` (kein
`.skip(`; eine Ansicht, die es auf einem Projekt nicht gibt, wird mit `test.skip(<Bedingung>,
<Grund>)` übersprungen: Das ist ein `gate_marker`, deshalb ohne `test.skip` mit einer Schleife
über die vorhandenen Ansichten). Keine Überschneidung mit 0015 (`README.md`, `docs/assets/`).
Gates: G0 und G1 mit der Freigabe dieser Spec. G2: entfällt (`human_gate_for: ""`); keine
Gate-Datei nach `review-rules.sh`, daher kein Label `needs-human`. Weil medium damit von G2
ausgenommen ist, braucht der Head den Status `verified` = `success` von `/verify`
(`harness/policies/human-approval.md`, „Levels without G2“), unabhängig von
`verify_required_for: high`. Reviews: Code und Sicherheit.
ADR nötig: nein, weil keine neue Abhängigkeit (`@axe-core/playwright` steht seit 0001 in
`apps/web/package.json`), kein Contract, keine Abweichung von `harness/architecture.md`,
`harness/testing.md` oder einem ADR, und der Scrollbereich der Shell ist eine Entscheidung im
Modul `shell` ohne Wirkung auf andere Module. Das Double von `fetch` ersetzt ein System außerhalb
des Repositorys (Netz des Browsers) und folgt T1.4.

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit: `@axe-core/playwright` 4.14.1 mit `axe-core` 4.14.1 steht seit 0001 in `devDependencies` und ist die neueste Version (`pnpm view @axe-core/playwright version` am 2026-12-08); `minimumReleaseAge: 10080` und `trustPolicy: no-downgrade` in `pnpm-workspace.yaml` greifen nicht, kein Manifest, kein Lockfile.
- axe mit den Tags WCAG 2.0 bis 2.2 A/AA und `best-practice`: Erst der Tag `wcag22aa` schaltet `target-size` ein (in axe 4.14 sonst aus); kein Abschalten einer Regel, kein `exclude`. Scans mit `reducedMotion: 'reduce'`, weil axe während der 150-ms-Übergänge Zwischenfarben misst (gemessen: 4,14:1 in `ui-shortcut-help` direkt nach dem Öffnen, nach dem Übergang kein Befund); keine feste Pause (T4.2).
- Ein zentraler Spec mit der Tabelle aller Ansichten statt axe in jedem Feature-Spec; eine neue Ansicht ist eine neue Zeile (Regel in `project-rules/testing.md`).
- Fehler nur für `GET /api/notes` (Issue #16) über `page.addInitScript`, das `window.fetch` für diese Anfrage mit `TypeError('Failed to fetch')` ablehnt: Double des Netzes im Browser (T1.4), der Netzwerk-Simulator gilt für alle Anfragen und reicht dafür nicht (Prototyp: alle fünf Projekte grün, 44 px Touch, 38 px Desktop).
- Korrekturen: `NavLink` mit `end` nur für `/`; unter 600 px scrollt `shell-main` selbst (Offene Frage 1); `overflow-wrap: break-word` und `hyphens: auto` global; Link „Zum Startbildschirm“ als Ziel mit `var(--size-target)`; Woche in „Diese Woche“ mit Container Query für schmale Karten; Testdaten-Zustand `long-words` (Offene Frage 2).

Messung am 2026-12-08 (Stand 83ff01a, Production-Build, Wegwerf-Spec in `apps/web/e2e/`,
danach gelöscht; axe-core 4.14.1, Chromium aus Playwright 1.65.1):

| Ansicht | phone | tablet-portrait | tablet-landscape | desktop | wide |
|---|---|---|---|---|---|
| `/` Start, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/dashboard` Beispieldaten, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/auftraege` Liste, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/auftraege/<id>` Detail, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/briefing` Liste, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/briefing/<id>` Formular Schritt 1, hell und dunkel | 0 | 0 | 0 | 0 | 0 |
| `/bausteine`, hell und dunkel | 1 × `target-size` (`gallery-drawer-open`) | 0 | 0 | 0 | 0 |
| `/gibt-es-nicht` | 0 | 0 | 0 | 0 | 0 |
| Befehlspalette | 0 | 0 | 0 | 0 | 0 |
| Hilfe der Tastenkürzel | 0 (4 × `color-contrast` nur während des Übergangs) | 0 (ebenso) | 0 (ebenso) | 0 (ebenso) | 0 |
| Dialog „Widget hinzufügen“, Dialog „Demo zurücksetzen“, Menü Status, Filter-Drawer, Dialog und Drawer der Bausteine | 0 | 0 | 0 | 0 | 0 |
| Leer: `/dashboard`, `/auftraege`, `/briefing` | 0 | 0 | 0 | 0 | 0 |
| Offline: `/`, `/dashboard`, `/auftraege`, `/briefing` | 0 | 0 | 0 | 0 | 0 |
| Browser ohne Service Worker (`unsupported-browser-screen`) | 0 | 0 | 0 | 0 | 0 |

Weitere Messungen derselben Läufe (außerhalb von axe):

| Prüfung | Befund | Korrektur |
|---|---|---|
| Zielgröße (eigene Messung, 44 px Touch, 24 px Maus) | `not-found-home-link` 148 × 18 px auf allen Projekten; alle anderen Bedienelemente aller Ansichten erfüllen die Größe; `start-retry`, `dashboard-retry`, `orders-retry`, `widget-notes-retry` 44 px Touch, 38 px Maus | `apps/web/src/app/NotFoundScreen.tsx`, `apps/web/src/app/NotFoundScreen.module.css` |
| Tab-Gang | Fokusanzeige überall vorhanden; auf `phone` liegen `widget-network-simulator-latency`, `-error-rate`, `-reset` und `gallery-drawer-open` fokussiert unter der Leiste unten (WCAG 2.4.11) | `apps/web/src/shell/AppShell.module.css` (Prototyp mit eigenem Scrollbereich: axe und Tab-Gang ohne Befund; Prototyp mit `scroll-padding-bottom`: Tab-Gang ohne Befund, `target-size` bleibt) |
| Reduzierte Bewegung | erfüllt: mit `reduce` keine Animation, keine Übergänge; ohne: 3 Übergänge (150 ms) in der Befehlspalette, 3 Animationen (1,6 s) im Skeleton | keine, nur Test |
| Horizontales Überlaufen, Deutsch und Englisch, Beispieldaten | Seite nie breiter als das Fenster; „Diese Woche“ auf `tablet-landscape` 483 > 472 px, auf `wide` 523 > 518 px (Tagesüberschrift 71 bis 73 px in Spalten von 54 bis 61 px, `widget-this-week-day-empty` 56 > 54 px) | `apps/web/src/features/widgets/this-week/ThisWeekWidget.module.css` |
| Lange Wörter (im DOM eingesetzt in Liste, Detail, „Nächste Aufträge“, „Diese Woche“; Notiz und Suchfeld über die Oberfläche) | kein zusätzliches Überlaufen: Liste, Detail und Widgets kürzen mit `ellipsis` oder brechen um; Notiz bricht um | `apps/web/src/styles/global.css` als Absicherung für Text ohne eigene Regel |
| Navigation | `NavLink` mit `end` für jeden Eintrag: „Aufträge“ auf `/auftraege/<id>` und „Briefing“ auf `/briefing/<id>` nicht aktiv | `apps/web/src/shell/Navigation.tsx` |

Ansichten in `apps/web/e2e/accessibility.spec.ts` (je Zeile ein Test, alle fünf Projekte):

| Ansicht | Weg | Fertig, wenn |
|---|---|---|
| Start | `/` | `start-screen` |
| Dashboard | `/dashboard` | `dashboard-grid`, keine `dashboard-widget-loading` |
| Aufträge | `/auftraege` | `orders-scroll` mit `aria-busy="false"` |
| Auftrag | erster `orders-row-link` | `orders-detail-title` |
| Entwürfe | `/briefing` | `briefing-new` |
| Briefing | `briefing-new` | `briefing-form` |
| Bausteine | `/bausteine` | `gallery-screen` |
| Seite nicht gefunden | `/gibt-es-nicht` | `not-found-screen` |
| Befehlspalette | `shell-command-open` | `ui-command` |
| Tastenkürzel | Taste `?` auf `/` | `ui-shortcut-help` |
| Widget hinzufügen | `dashboard-add` | `ui-dialog-close` |
| Demo zurücksetzen | `widget-network-simulator-reset` | `widget-network-simulator-reset-confirm` |
| Status-Menü | erster `orders-status-menu` | `ui-menu` |
| Filter | `orders-filter-open`, wenn sichtbar | `ui-drawer` |
| Dialog und Drawer der Bausteine | `gallery-dialog-open`, `gallery-drawer-open` | `ui-dialog-close`, `ui-drawer` |
| Leer | `demoState: 'empty'`: `/dashboard`, `/auftraege`, `/briefing` | Leerzustand des Bildschirms |
| Offline | `network: { offline: true }`: `/`, `/dashboard`, `/auftraege`, `/briefing` | `*-retry` sichtbar |
| Notizen mit Fehler | `/dashboard` mit Double von `fetch` | `widget-notes-retry` |
| Ohne Service Worker | `serviceWorkers: 'block'` | `unsupported-browser-screen` |

Dateien:

- `apps/web/e2e/accessibility.ts`: neu, `expectNoAxeFindings(page, view)` (AxeBuilder mit den Tags aus A2, Meldung je Befund mit Regel, Ziel, `failureSummary`; `incomplete` als `testInfo.annotations`), `measureTargets(page, minimum)` (Bedienelemente nach Rolle und Element, Radio und Checkbox über ihr `label`, ohne `.visually-hidden`), `walkFocus(page)` (Tab-Gang mit Fokusanzeige und Prüfung über `document.elementFromPoint` gegen `shell-navigation`), `failNotesRead(page)` (Double von `fetch` für `GET /api/notes`)
- `apps/web/e2e/accessibility.spec.ts`: neu, Tabelle der Ansichten; je Ansicht axe hell und dunkel, Zielgrößen, Tab-Gang (A1 bis A3, A5 bis A7); reduzierte Bewegung mit Gegenprobe (A4); Navigation auf Unterseiten (A9)
- `apps/web/e2e/long-words.spec.ts`: neu, `test.use({ demoState: 'long-words' })`; je Ansicht ohne Überlagerung in Deutsch und Englisch (Sprache über `shell-language`), Entwurf mit langem Titel über `briefing-new` und `briefing-field-title`, Suche `?q=<langes Wort>` für die Liste (A10, A11)
- `apps/web/e2e/widget-this-week.spec.ts`: ändern, Fall „arranges the content for the width of the card“ mit der neuen Grenze: unter 30rem untereinander, 30rem bis 40rem zwei Zeilen (4 + 3), ab 40rem eine Zeile (Offene Frage 3)
- `apps/web/e2e/shell.spec.ts`: ändern, Fall „keeps the bottom bar outside the scrolled content on the phone“ (A8: auf `phone` scrollt `shell-main`, letzter Knoten von `shell-main` nach Scrollen über der Leiste, Seite nicht breiter als das Fenster)
- `apps/web/src/shell/Navigation.tsx`: ändern, `end={path === '/'}`
- `apps/web/src/shell/AppShell.test.tsx`: ändern, Fall „marks the entry of a nested path as the current page“ (`/auftraege/<id>`, `/briefing/<id>`, Start nur auf `/`)
- `apps/web/src/shell/AppShell.module.css`: ändern, unter 600 px `.shell` mit `height: 100dvh`, `.main` mit `overflow-y: auto` und `overscroll-behavior: contain`; ab 600 px unverändert (Offene Frage 1)
- `apps/web/src/app/NotFoundScreen.tsx`: ändern, Klasse aus dem neuen CSS-Modul am Link
- `apps/web/src/app/NotFoundScreen.module.css`: neu, Link mit `display: inline-flex`, `align-items: center`, `min-width` und `min-height` `var(--size-target)`
- `apps/web/src/styles/global.css`: ändern, `body` mit `overflow-wrap: break-word` und `hyphens: auto` (`lang` auf `<html>` setzt `changeLanguage`)
- `apps/web/src/features/widgets/this-week/ThisWeekWidget.module.css`: ändern, unter der gemessenen Breite der Karte (`@container`, kein `@media`) Tage in zwei Zeilen oder als Liste, Tagesüberschrift mit Umbruch; `.dayEmpty` mit `overflow-wrap: anywhere`; vorhandenes `styles.test.ts` bleibt grün
- `packages/mock-api/src/seed/long-words.ts`: neu, `createLongWordsData({ now })` mit `buildCustomer`, `buildOrder` (Termin am nächsten Tag 10:00 Europe/Berlin, Titel, Ort und Kundenname mit den langen Wörtern) und `buildNote`
- `packages/mock-api/src/seed/demo-state.ts`: ändern, `TestState` um `long-words`; `replaceAll` schreibt Beispieldaten und `createLongWordsData` mit Marke
- `packages/mock-api/src/seed/demo-state.test.ts`: ändern, Fall „writes the example data and the long words for the state long-words“ (A12)
- `project-rules/testing.md`: ändern, Absatz Barrierefreiheit (Spec, Tags, Regel „neue Ansicht, neue Zeile“, `reducedMotion` bei axe), Zustand `long-words` unter „Named states“, Double von `fetch` für den Fehler einer einzelnen Anfrage, `sources` um `apps/web/e2e/accessibility.ts`
- `project-rules/frontend.md`: ändern, unter „UI“: `NavLink` mit `end` nur für `/`; unter 600 px scrollt `shell-main`, die Leiste liegt außerhalb; Text bricht lange Wörter um (`overflow-wrap`, `hyphens`), einzeilige Texte kürzen mit `ellipsis`; axe in `make e2e`
- `docs/specs/0014-barrierefreiheit-und-geraete-matrix.md`: neu
- `docs/roadmap.md`: ändern, 0015 in Welle 10 (umgeplant in der Freigabe)

Schritte:

1. Zustand `long-words` mit Test (A12); `make test`.
2. `apps/web/e2e/accessibility.ts` und `accessibility.spec.ts` ohne Korrekturen schreiben und auf
   allen fünf Projekten laufen lassen: Die Läufe müssen genau die Befunde der Messung zeigen
   (T2.1). Zeigt ein Lauf einen Befund außerhalb dieser Spec, hält `/implement` an und nennt ihn.
3. Korrekturen: `Navigation.tsx` mit `AppShell.test.tsx` (A9), `NotFoundScreen` (A5),
   `AppShell.module.css` mit Fall in `shell.spec.ts` (A3, A7, A8), `ThisWeekWidget.module.css`
   (A11), `global.css` (A10).
4. `long-words.spec.ts` (A10, A11).
5. Fall reduzierte Bewegung (A4) und Fall Notizen mit Fehler (A6).
6. `project-rules/testing.md`, `project-rules/frontend.md` (A13).
7. `make check`, `make e2e` (A14). PR-Text mit `Closes #16` und der Tabelle der Befunde vorher
   und nachher.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/e2e/accessibility.spec.ts`: has no axe findings on <Ansicht> in the light and the dark colour scheme (eine Zeile der Tabelle je Test) |
| A2 | Aufruf: `grep -nE 'withTags\|disableRules\|exclude' apps/web/e2e/accessibility.ts`; Gegenprobe in einer Arbeitskopie (Link ohne Namen auf `/`) endet ≠ 0 und nennt Regel `link-name` |
| A3 | `apps/web/e2e/accessibility.spec.ts`: has no axe findings on the gallery (Projekt `phone`); `/verify` im Browser: `/bausteine` auf dem Phone |
| A4 | `apps/web/e2e/accessibility.spec.ts`: switches off animations and transitions with reduced motion; runs animations without the setting |
| A5 | `apps/web/e2e/accessibility.spec.ts`: keeps every control of <Ansicht> at the target size |
| A6 | `apps/web/e2e/accessibility.spec.ts`: shows the retry of the notes widget at the target size when only the notes fail |
| A7 | `apps/web/e2e/accessibility.spec.ts`: shows every focused control of <Ansicht> outside the navigation; `/verify` im Browser: Tab durch `/dashboard` auf dem Phone |
| A8 | `apps/web/e2e/shell.spec.ts`: keeps the bottom bar outside the scrolled content on the phone |
| A9 | `apps/web/src/shell/AppShell.test.tsx`: marks the entry of a nested path as the current page; `apps/web/e2e/accessibility.spec.ts`: marks orders and briefing as the current page on their detail paths |
| A10 | `apps/web/e2e/long-words.spec.ts`: keeps <Ansicht> inside the window with long German words (de, en) |
| A11 | `apps/web/e2e/long-words.spec.ts`: keeps the week inside the card of the widget this week; `/verify` im Browser: `/dashboard` auf Tablet quer und Wide |
| A12 | `packages/mock-api/src/seed/demo-state.test.ts`: writes the example data and the long words for the state long-words |
| A13 | Aufruf: `grep -n 'accessibility.spec.ts\|long-words\|wcag22aa' project-rules/testing.md`, `grep -n 'NavLink\|overflow-wrap\|shell-main' project-rules/frontend.md` |
| A14 | Aufruf: `make check`, `make e2e` |

Testdaten-Zustände: `example-data` (Standard), `empty` und `network: { offline: true }` über
`apps/web/e2e/fixtures.ts`; neu `long-words` über dasselbe Fixture. Notizen mit Fehler über das
Double von `fetch`, ohne eigenen Zustand. Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Leiste unten auf dem Phone. Heute ist `shell-navigation` unter 600 px `position: sticky`
  am unteren Rand des Dokuments; Inhalt am unteren Fensterrand liegt darunter (axe
  `target-size` auf `/bausteine`, vier fokussierte Bedienelemente verdeckt). Optionen: (a)
  `shell-main` scrollt unter 600 px selbst, die Leiste liegt außerhalb des Scrollbereichs;
  Prototyp: axe und Tab-Gang ohne Befund; Folge: die Adressleiste mobiler Browser blendet sich
  beim Scrollen nicht mehr aus, Ziehen zum Neuladen entfällt; (b) nur `scroll-padding-bottom`
  in Höhe der Leiste: Tab-Gang ohne Befund, axe `target-size` auf `/bausteine` bleibt, A1 und A3
  sind ohne Ausnahme nicht erfüllbar; (c) Leiste nicht mehr fest, am Ende der Seite: ohne
  Befund, Navigation auf langen Seiten erst nach dem Scrollen erreichbar. Empfehlung: (a). → (a) `shell-main` scrollt selbst (Morten Möller, 2026-12-08)
- [x] Testdaten mit langen Wörtern. Optionen: (a) neuer benannter Zustand `long-words` in
  `packages/mock-api/src/seed/` (Beispieldaten plus Kunde, Auftrag und Notiz mit langen
  Wörtern, Builder aus `builders.ts`); deckt Liste, Detail und alle Widgets, ein Fixture-Wert;
  (b) Daten im Test über die Oberfläche anlegen (Notiz im Widget, Kunde und Auftrag über das
  ganze Briefing mit Absenden): kein Code in der Mock-API, aber fünf Formularschritte je
  Projekt und Sprache; (c) nur Notiz, Entwurfstitel und Suchfeld über die Oberfläche, ohne
  Kunde und Auftrag: Liste, Detail, „Nächste Aufträge“ und „Diese Woche“ bleiben ungeprüft.
  Empfehlung: (a). → (a) Zustand `long-words` in der Mock-API (Morten Möller, 2026-12-08)
- [x] Woche in „Diese Woche“ gegen den Fall „arranges the content for the width of the card“
  aus 0009 (`apps/web/e2e/widget-this-week.spec.ts`: ab 30rem alle 7 Tage in einer Zeile; auf
  `tablet-landscape` und `wide` liegt die Karte über 30rem, das Datum passt nicht in die
  Spalte). Optionen: (a) zwei Zeilen (4 + 3) von 30rem bis 40rem, 7 Spalten ab
  `@container (width >= 40rem)`, Fall aus 0009 an die neue Grenze angepasst; (b) eine Zeile mit
  `overflow-wrap: anywhere` am Datum; (c) Datum ohne Jahr (Änderung in `ThisWeekWidget.tsx`).
  Empfehlung: (a). → (a), `apps/web/e2e/widget-this-week.spec.ts` kommt zu den Dateien
  (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (alle Specs auf allen fünf Geräteprojekten, neu `accessibility.spec.ts` und
  `long-words.spec.ts`)
- betroffene Tests: `apps/web/src/shell/AppShell.test.tsx`,
  `packages/mock-api/src/seed/demo-state.test.ts`,
  `apps/web/src/features/widgets/this-week/styles.test.ts` (unverändert grün)
- Aufrufe: `grep` zu A2 und A13, Gegenprobe zu A2 in einer Arbeitskopie
- Browser: `/bausteine` und `/dashboard` auf dem Phone (Schaltfläche über der Leiste, Tab-Gang
  durch das Widget „Netzwerk-Simulator“, Scrollen mit sichtbarer Leiste), `/dashboard` auf
  Tablet quer und Wide (Woche in der Karte), `/briefing/<id>` und `/auftraege/<id>` (Eintrag in
  der Navigation aktiv), `/gibt-es-nicht` (Link „Zum Startbildschirm“), Betriebssystem auf
  reduzierte Bewegung (Befehlspalette ohne Übergang)

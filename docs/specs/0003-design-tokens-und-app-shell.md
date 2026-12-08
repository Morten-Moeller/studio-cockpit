---
id: "0003"
title: Design-Tokens und App-Shell
status: Review
risk: high
adrs: ["0006", "0007", "0009"]
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-08
pr: ""
note: freigegeben in der Session
---

# Design-Tokens und App-Shell

## Ziel

Die Anwendung bekommt ihr Fundament für alle Ansichten: Design-Tokens für Farben, Abstände und
Typografie in hellem und dunklem Farbschema, eine App-Shell mit Navigation, die sich der
Geräteklasse anpasst, einen Sprachumschalter (Deutsch, Englisch) und Formate für Datum, Zahl und
Währung über `Intl`. Gelöst ist es, wenn der Startbildschirm auf allen fünf Geräteprojekten in der
Shell erscheint, die Navigation auf dem Phone als Leiste unten, auf dem Tablet als Rail und auf
Desktop und Wide als Seitenleiste steht, Sprache und Farbschema umschaltbar sind und ein Neuladen
überstehen, und Touch-Ziele bei `pointer: coarse` mindestens 44 × 44 px groß sind.

## Scope

### Enthalten

- Design-Tokens als CSS-Variablen in `apps/web/src/styles/tokens.css`: Farben für hell und dunkel
  mit `light-dark()`, Abstände, Schriftgrößen, Zeilenhöhen, Radien, Dauer von Übergängen,
  Mindestgröße von Bedienelementen je Zeigerart.
- Globale Regeln in `apps/web/src/styles/global.css`: Grundlage für `html` und `body`,
  sichtbarer Fokus, `prefers-reduced-motion`, Klasse für nur vorgelesenen Text.
- App-Shell als Layout-Route um alle Feature-Routen und den Bildschirm „Seite nicht gefunden“:
  Link „Zum Inhalt springen“, Navigation, ein `<main>` für den Inhalt.
- Navigation in drei Formen nach Breite: Leiste unten (unter 600 px), Rail links (600 bis 1279 px),
  Seitenleiste links (ab 1280 px). Ein Feature meldet seinen Eintrag mit dem Export
  `navigation` in seiner `route.tsx`.
- Sprachumschalter (Deutsch, Englisch) und Auswahl des Farbschemas (System, Hell, Dunkel) in der
  Shell; beide Einstellungen in `localStorage`, nicht über die API.
- Formatfunktionen für Datum, Datum mit Uhrzeit, Zahl und Währung in `apps/web/src/i18n/format.ts`
  und ein Hook, der die Sprache der Seite nimmt.
- Der Startbildschirm zieht in die Shell, bekommt einen Navigationseintrag und nutzt die
  Formatfunktionen.
- `project-rules/frontend.md` nennt die neuen Module. Die Modultabelle in
  `docs/architecture/overview.md` zieht Spec 0004 nach (0002 ändert die Datei in derselben Welle).

### Nicht enthalten

- Gemeinsame UI-Bausteine (Button, Field, Dialog, Drawer, Toast, Skeleton) in `apps/web/src/ui/`
  (Spec 0004). Die Shell nutzt natives HTML (`a`, `select`); 0004 kann die Auswahlfelder später
  durch eigene Bausteine ersetzen.
- Eigene Schriftdateien und eine Icon-Bibliothek; die Shell nutzt die Systemschrift und inline SVG.
- Neue Navigationseinträge für Features, die es noch nicht gibt (Aufträge, Briefing, Dashboard);
  die Specs 0006 bis 0008 melden ihre Einträge selbst an.
- Tastenkürzel und Befehlspalette (Spec 0012), axe in Playwright (Spec 0014),
  Screenshot-Vergleiche.
- Änderungen an `packages/**`, `contracts/**`, `harness/**`, `apps/web/package.json` und
  `pnpm-lock.yaml`.

## Begriffe

Diese Spec verwendet keine Fachbegriffe des Glossars. Technische Begriffe:

| Begriff | Bedeutung hier |
|---|---|
| Design-Token | Eine CSS-Variable in `apps/web/src/styles/tokens.css` für eine Farbe, einen Abstand, eine Schriftgröße oder eine Dauer; CSS-Module nutzen nur Tokens, keine festen Farbwerte (A7.4) |
| Farbschema | Die Wahl zwischen `system`, `light` und `dark`; `system` folgt `prefers-color-scheme` |
| App-Shell | Die Layout-Route, die jede Ansicht umgibt: Navigation, Sprachumschalter, Auswahl des Farbschemas, `<main>` |
| Navigationsform | Leiste unten, Rail oder Seitenleiste, gewählt nach der Breite des Fensters |
| Navigationseintrag | Pfad, Textschlüssel, Icon und Reihenfolge, die ein Feature mit `navigation` in `route.tsx` exportiert |
| Geräteprojekt | Ein Playwright-Projekt mit festem Viewport und fester Eingabeart (Spec 0001) |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Die Navigation steht je Geräteprojekt in ihrer Form: `phone` als Leiste am unteren Rand über die volle Breite; `tablet-portrait` und `tablet-landscape` als Rail am linken Rand über die volle Höhe, höchstens 96 px breit; `desktop` und `wide` als Seitenleiste am linken Rand, mindestens 200 px breit, mit dem Namen der Anwendung. Jede Form zeigt den Eintrag des Startbildschirms mit Icon und Text; auf `/` trägt er `aria-current="page"`. Die Navigation überdeckt den Inhalt nicht, und die Seite scrollt nicht waagerecht. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A2 | Der Startbildschirm unter `/` und der Bildschirm „Seite nicht gefunden“ erscheinen im Inhaltsbereich der Shell; die Seite hat genau ein `<main>`. Von „Seite nicht gefunden“ führt der Navigationseintrag zum Startbildschirm. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A3 | Der Sprachumschalter wechselt zwischen Deutsch und Englisch ohne Neuladen: `lang` an `<html>` wird `en`, der Navigationseintrag heißt „Home“ statt „Start“, der Zeitpunkt der Anlage auf dem Startbildschirm ist im englischen Format. Nach einem Neuladen bleibt Englisch; ein neuer Browser-Kontext startet mit der Sprache des Browsers (`de-DE` → Deutsch). | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A4 | Die Sprache beim Start ist die gespeicherte Wahl, sonst die erste unterstützte Sprache aus `navigator.languages`, sonst Deutsch; ein gespeicherter unbekannter Wert wird ignoriert. | Test |
| A5 | Die Auswahl des Farbschemas bietet System, Hell und Dunkel. Mit System folgt die Seite `prefers-color-scheme` (Hintergrund von `body` hell `rgb(247, 247, 245)`, dunkel `rgb(18, 20, 23)`); Hell und Dunkel gelten unabhängig von der Einstellung des Systems. Die Wahl übersteht ein Neuladen. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A6 | In beiden Farbschemas hat jedes Paar aus Text-Token und Hintergrund-Token einen Kontrast von mindestens 4,5 : 1, Rahmen von Bedienelementen und der Fokusring mindestens 3 : 1 (WCAG 2.2 AA, 1.4.3 und 1.4.11). Farbwerte stehen nur in `tokens.css`; kein anderes CSS der Anwendung enthält Hex-, `rgb()`- oder `hsl()`-Werte. | Test |
| A7 | Bei `pointer: coarse` (`phone`, `tablet-portrait`, `tablet-landscape`) ist jedes Bedienelement der Shell (Navigationseinträge, Sprachumschalter, Auswahl des Farbschemas, „Zum Inhalt springen“ im Fokus) mindestens 44 × 44 px groß; bei `pointer: fine` (`desktop`, `wide`) mindestens 24 × 24 px. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A8 | Der erste Tab-Schritt fokussiert den sichtbaren Link „Zum Inhalt springen“; Enter setzt den Fokus auf den Inhaltsbereich. Navigationseinträge, Sprachumschalter und Auswahl des Farbschemas sind per Tab erreichbar und zeigen im Fokus einen Umriss (`outline-style` nicht `none`). | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A9 | Mit `prefers-reduced-motion: reduce` haben die Navigationseinträge keinen Übergang (`transition-duration` `0s`); ohne die Einstellung haben sie einen. | Bildschirm: End-to-End-Test auf allen Geräteprojekten |
| A10 | `formatDate`, `formatDateTime`, `formatNumber` und `formatCurrency` liefern für Deutsch und Englisch die Ausgabe von `Intl` (zum Beispiel `formatCurrency({ amountMinor: 123450, currency: 'EUR' })`: `1.234,50 €` und `€1,234.50`). Der Startbildschirm formatiert über diese Funktionen; kein Feature ruft `Intl` direkt auf. | Test |
| A11 | Ein Navigationseintrag entsteht durch den Export `navigation` in `apps/web/src/features/<feature>/route.tsx`; die Shell zeigt die Einträge nach `order`. Keine zentrale Datei nennt ein Feature beim Namen. | Test |
| A12 | Alle Texte der Shell (Navigation, „Zum Inhalt springen“, Namen der Auswahlfelder und ihrer Optionen) kommen aus `apps/web/src/shell/messages/de.json` und `en.json`; `make lint` ist erfolgreich. | Test, Aufruf |

## Contracts

keine. Die Shell ruft keine API auf; Sprache und Farbschema liegen in `localStorage`.

## Risiko

Stufe: high
Begründung: `harness/scripts/risk-level.sh --base origin/main --include-working-tree --format
text` ergibt `risk: high`: alle Dateien unter `apps/**` und `project-rules/**` sind medium, die
Spec low. Der Eskalator Schlüsselwörter hebt auf high: hinzugefügte Zeilen enthalten „token“ aus
„Design-Token“, `tokens.css` und `tokens.test.ts`; es geht nicht um Authentifizierung. Kein
anderer Eskalator greift: kein Manifest, kein Lockfile, keine neue Abhängigkeit. Die erste
Einstufung mit `--files-from` prüfte keine Schlüsselwörter.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`); der Pull
Request merged auf die Nachweise der Maschine und braucht dafür den Status `verified` auf dem
Head. Reviews: Code, Sicherheit und Architektur (high).
ADR nötig: ja, wegen der Stufe high (`harness/policies/adr.md`, Bedingung 1):
`docs/adr/0009-design-tokens-app-shell-einstellungen.md` hält die drei Entscheidungen (Tokens mit
`light-dark()`, Navigationseintrag je Feature, Einstellungen in `localStorage`) mit ihren
Alternativen fest. Die Spec führt keine Abhängigkeit, kein Framework und keinen Contract ein
und folgt bestehenden Entscheidungen: ADR 0006 (Sprache und Farbschema als einziger Zustand der
ganzen Anwendung, kein Store), ADR 0007 (CSS Modules mit CSS-Variablen, kein `web.css`), die
Registrierung je Feature-Verzeichnis aus Spec 0001. Keine Abweichung von `harness/architecture.md`
oder `harness/testing.md`; A7.4 wird mit den Tokens erst erfüllt. Dass Features den Typ
`NavigationEntry` aus `apps/web/src/shell/` importieren, ist die Nutzung eines geteilten Moduls
nach A1.6 und wird in `project-rules/frontend.md` ergänzt.

## Umsetzung

Entscheidungen:

- Keine neue Abhängigkeit: Systemschrift, Icons als inline SVG, Formate mit `Intl`, Dunkelmodus
  mit CSS `light-dark()` und `color-scheme`; `apps/web/package.json` und `pnpm-lock.yaml` bleiben
  unverändert.
- Neue Module `apps/web/src/shell/` (App-Shell als Layout-Route, Navigation, Sprachumschalter,
  Farbschema) und `apps/web/src/styles/` (Tokens, globale Regeln). Ein Feature meldet seinen
  Navigationseintrag mit `export const navigation` in `route.tsx`; `apps/web/src/app/router.tsx`
  sammelt ihn mit demselben `import.meta.glob`.
- Sprache und Farbschema (ADR 0006) in `localStorage` (`studio-cockpit.language`,
  `studio-cockpit.color-scheme`), nicht über die API; die Sprache hält die i18n-Instanz, das
  Farbschema das Attribut `data-color-scheme` an `<html>`, beide gesetzt vor dem ersten Rendern.
- Token-Werte wie in der Tabelle unten; die Freigabe der Spec ist die Design-Entscheidung der
  Person (`project-rules/frontend.md`). Umbrüche: Leiste unten unter 600 px, Rail 600 bis
  1279 px, Seitenleiste ab 1280 px.
- Bildschirme rendern kein eigenes `<main>` mehr; das `<main>` gehört der Shell
  (`UnsupportedBrowserScreen` bleibt außerhalb des Routers und behält seins).

Farb-Tokens (hell / dunkel, Kontraste nachgerechnet nach WCAG 2.2):

| Token | Hell | Dunkel | Zweck, Kontrast |
|---|---|---|---|
| `--color-background` | `#f7f7f5` | `#121417` | Hintergrund der Seite |
| `--color-surface` | `#ffffff` | `#1b1e23` | Navigation, Flächen |
| `--color-text` | `#1b1d21` | `#eceef1` | Text, ≥ 14 : 1 auf beiden Flächen |
| `--color-text-muted` | `#5b616b` | `#a3a9b3` | Nebentext, ≥ 5,8 : 1 |
| `--color-border` | `#d4d6da` | `#343941` | Trennlinien (nicht für Bedienelemente) |
| `--color-border-strong` | `#80868f` | `#7a818c` | Rahmen von Bedienelementen, ≥ 3,4 : 1 |
| `--color-accent` | `#2f5bd3` | `#8fb0ff` | Links, aktiver Eintrag, ≥ 5,5 : 1 |
| `--color-accent-soft` | `#e3eafc` | `#24304d` | Hintergrund des aktiven Eintrags; Akzent darauf ≥ 4,9 : 1 |
| `--color-on-accent` | `#ffffff` | `#0f1830` | Text auf Akzent, ≥ 5,9 : 1 |
| `--color-danger` | `#b42318` | `#ff8a7a` | Fehler, ≥ 6,1 : 1 |
| `--color-focus` | `#2f5bd3` | `#8fb0ff` | Fokusring, ≥ 5,5 : 1 |

Weitere Tokens: `--space-1` bis `--space-8` (0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4 rem);
`--font-family` (Systemschrift `system-ui, sans-serif`), `--font-size-sm` 0.875 rem,
`--font-size-md` 1 rem, `--font-size-lg` 1.25 rem, `--font-size-xl` 1.5 rem, `--font-size-2xl`
2 rem; `--line-height-tight` 1.25, `--line-height-normal` 1.5; `--font-weight-normal` 400,
`--font-weight-bold` 600; `--radius-sm` 0.25 rem, `--radius-md` 0.5 rem; `--focus-ring-width`
2 px; `--motion-duration` 150 ms (0 ms bei `prefers-reduced-motion: reduce`);
`--size-target` 24 px, bei `pointer: coarse` 44 px; `--size-rail` 5.5 rem, `--size-sidebar`
15 rem, `--size-bottom-bar` 4 rem.

Dateien:

- `apps/web/index.html`: ändern, `<meta name="color-scheme" content="light dark">`
- `apps/web/src/main.tsx`: ändern, importiert `tokens.css` und `global.css`, setzt Sprache und Farbschema aus `localStorage` vor dem ersten Rendern
- `apps/web/src/styles/tokens.css`: neu, alle Tokens auf `:root`, Farben mit `light-dark()`, `color-scheme` je `data-color-scheme`, Medienabfragen für `pointer: coarse` und `prefers-reduced-motion`
- `apps/web/src/styles/global.css`: neu, Grundlage für `html` und `body`, `:focus-visible`, Klasse `visually-hidden`, Abschalten von Übergängen und Animationen bei reduzierter Bewegung
- `apps/web/src/styles/tokens.test.ts`: neu, Kontraste aus `tokens.css`, keine Farbwerte außerhalb von `tokens.css`
- `apps/web/src/shell/AppShell.tsx`: neu, Layout-Route mit „Zum Inhalt springen“, Navigation, Sprachumschalter, Farbschema, `<main id="content" tabIndex={-1}>` mit `Outlet`
- `apps/web/src/shell/AppShell.module.css`: neu, Raster der drei Navigationsformen nach Breite
- `apps/web/src/shell/AppShell.test.tsx`: neu
- `apps/web/src/shell/Navigation.tsx`: neu, `NavLink` je Eintrag mit Icon und Text, sortiert nach `order`
- `apps/web/src/shell/Navigation.module.css`: neu
- `apps/web/src/shell/navigation.ts`: neu, Typ `NavigationEntry` (`path`, `namespace`, `labelKey`, `icon`, `order`)
- `apps/web/src/shell/LanguageSelect.tsx`: neu, natives `select`, ruft `changeLanguage` aus `i18n.ts`
- `apps/web/src/shell/ColorSchemeSelect.tsx`: neu, natives `select` für System, Hell, Dunkel
- `apps/web/src/shell/PreferenceSelect.module.css`: neu, Aussehen beider Auswahlfelder
- `apps/web/src/shell/colorScheme.ts`: neu, Typ `ColorScheme`, Lesen, Speichern und Anwenden der Wahl
- `apps/web/src/shell/colorScheme.test.ts`: neu, Lesen der Wahl, gesperrter Speicher
- `apps/web/src/shell/classNames.ts`: neu, Helfer für Klassennamen aus CSS-Modulen
- `apps/web/src/shell/messages/de.json`: neu
- `apps/web/src/shell/messages/en.json`: neu
- `apps/web/src/i18n/i18n.ts`: ändern, `initialLanguage` (gespeicherte Wahl, Browser, Rückfall) und `changeLanguage` (i18n, `lang` an `<html>`, `localStorage`)
- `apps/web/src/i18n/i18n.test.ts`: neu
- `apps/web/src/i18n/format.ts`: neu, `formatDate`, `formatDateTime`, `formatNumber`, `formatCurrency` (Betrag als `Money` nach Spec 0002: `amountMinor` ganze Zahl in Cent, `currency`; A2.2; der Typ ist lokal, bis 0002 gemergt ist) und Hook `useFormat`
- `apps/web/src/i18n/format.test.ts`: neu
- `apps/web/src/app/router.tsx`: ändern, Layout-Route mit `AppShell` um Feature-Routen und „Seite nicht gefunden“, sammelt `navigation` aus `features/*/route.tsx`
- `apps/web/src/app/router.test.tsx`: ändern, Routen als Kinder der Layout-Route, Navigationseinträge
- `apps/web/src/app/NotFoundScreen.tsx`: ändern, `div` statt `main`
- `apps/web/src/features/start/route.tsx`: ändern, `export const navigation`
- `apps/web/src/features/start/StartIcon.tsx`: neu, inline SVG mit `aria-hidden`
- `apps/web/src/features/start/StartScreen.tsx`: ändern, `div` statt `main`, Zeitpunkt über `useFormat`
- `apps/web/src/features/start/messages/de.json`: ändern, `navigation.label` „Start“
- `apps/web/src/features/start/messages/en.json`: ändern, `navigation.label` „Home“
- `apps/web/e2e/shell.spec.ts`: neu
- `project-rules/frontend.md`: ändern, Module `shell` und `styles`, Importrichtung, Tokens, Navigationseintrag, `localStorage`-Schlüssel, Formatfunktionen statt `Intl` im Feature
- `project-rules/testing.md`: ändern, Tabelle Areas nennt `apps/web/src/shell/` und `apps/web/src/styles/`
- `docs/specs/0003-design-tokens-und-app-shell.md`: neu
- `docs/adr/0009-design-tokens-app-shell-einstellungen.md`: neu, ADR zu Tokens, Navigationseintrag und Einstellungen
- `docs/adr/README.md`: ändern, Zeile für ADR 0009

Schritte:

1. `tokens.css` und `global.css` mit den Werten aus der Tabelle; `tokens.test.ts` für A6.
2. `i18n.ts` um `initialLanguage` und `changeLanguage` erweitern, `format.ts` mit `useFormat`;
   Tests zu A4 und A10.
3. `colorScheme.ts`; `main.tsx` liest Sprache und Farbschema vor dem ersten Rendern und importiert
   die CSS-Dateien; `index.html` bekommt `color-scheme`.
4. `apps/web/src/shell/`: Typ `NavigationEntry`, `Navigation`, `LanguageSelect`,
   `ColorSchemeSelect`, `AppShell` mit CSS-Modulen und Texten auf Deutsch und Englisch. Elemente,
   die End-to-End-Tests bedienen, tragen `data-testid` mit Präfix `shell-` (`shell-navigation`,
   `shell-nav-link`, `shell-language`, `shell-color-scheme`, `shell-skip-link`, `shell-main`).
5. `router.tsx`: Layout-Route mit `AppShell`; `navigation` aus demselben Glob sammeln, ohne ein
   Feature zu nennen. `router.test.tsx` anpassen.
6. Startbildschirm: `navigation`-Export, `StartIcon`, `div` statt `main`, `useFormat`;
   `NotFoundScreen` mit `div`.
7. Vor dem End-to-End-Test prüfen, dass `matchMedia('(pointer: coarse)')` in den Touch-Projekten
   zutrifft (Chromium mit `hasTouch`); trifft es nicht zu, ist das eine Abweichung vom Plan und
   eine Rückfrage. Dann `apps/web/e2e/shell.spec.ts` für A1 bis A3, A5, A7 bis A9.
8. `project-rules/frontend.md` nachziehen.
9. `make check` und `make e2e`.

Tests:

| Kriterium | Test |
|---|---|
| A1 | `apps/web/e2e/shell.spec.ts`: shows the navigation in the form of the device (alle Geräteprojekte; Erwartung je Projektname: `phone` Leiste unten, `tablet-portrait` und `tablet-landscape` Rail, `desktop` und `wide` Seitenleiste; Lage über `boundingBox()`, keine Überdeckung mit `shell-main`, `scrollWidth` ≤ `innerWidth`) |
| A2 | `apps/web/e2e/shell.spec.ts`: shows the start screen and the not found screen inside the shell (alle Geräteprojekte) |
| A3 | `apps/web/e2e/shell.spec.ts`: switches the language to English and keeps it after a reload; starts a new context in the browser language (alle Geräteprojekte) |
| A4 | `apps/web/src/i18n/i18n.test.ts`: picks the initial language (tabellarisch: gespeichert, Browser, Rückfall, unbekannter gespeicherter Wert) |
| A5 | `apps/web/e2e/shell.spec.ts`: follows the system colour scheme; keeps a chosen colour scheme after a reload (alle Geräteprojekte, `page.emulateMedia({ colorScheme })`); `apps/web/src/shell/AppShell.test.tsx`: stores the chosen colour scheme and sets it on the document |
| A6 | `apps/web/src/styles/tokens.test.ts`: meets the contrast of WCAG 2.2 AA in both colour schemes; keeps colour values in tokens.css |
| A7 | `apps/web/e2e/shell.spec.ts`: gives every control of the shell the minimum target size (alle Geräteprojekte; 44 px bei Touch, 24 px bei Maus) |
| A8 | `apps/web/e2e/shell.spec.ts`: moves the focus to the content with the skip link; reaches every control of the shell with the keyboard (alle Geräteprojekte) |
| A9 | `apps/web/e2e/shell.spec.ts`: switches off transitions for reduced motion (alle Geräteprojekte, `page.emulateMedia({ reducedMotion })`) |
| A10 | `apps/web/src/i18n/format.test.ts`: formats dates, numbers and currency in German and English (tabellarisch); `apps/web/src/features/start/StartScreen.test.tsx` (unverändert): shows the demo status from the mock api |
| A11 | `apps/web/src/app/router.test.tsx`: registers the route of every feature directory; collects the navigation entry of every feature directory; `apps/web/src/shell/AppShell.test.tsx`: shows the navigation entries in their order and marks the current one |
| A12 | `scripts/check-messages.test.ts` (unverändert) und Aufruf `make lint`; `apps/web/src/shell/AppShell.test.tsx`: shows the texts of the shell in German and English |

Testdaten-Zustände: nur `fresh` (neuer Browser-Kontext, leere IndexedDB, leerer `localStorage`).
Contracts: keine neu zu erzeugen.

## Offene Fragen

- [x] Wo speichert die Anwendung die Wahl von Sprache und Farbschema? → In `localStorage`
  (`studio-cockpit.language`, `studio-cockpit.color-scheme`), nicht über die API und nicht in
  IndexedDB; „Demo zurücksetzen“ (Spec 0005) setzt sie nicht zurück. (Morten Möller, 2026-12-08)
- [x] Die Token-Werte (Farbtabelle, Abstände, Schriftgrößen, Systemschrift) sind ein Vorschlag mit
  nachgerechneten Kontrasten. Übernehmen oder eigene Werte nennen? → Übernehmen. (Morten Möller,
  2026-12-08)
- [x] `docs/architecture/overview.md` ändert auch Spec 0002 derselben Welle. → 0002 behält die Datei; die Module `shell` und `styles` trägt Spec 0004 in die Modultabelle ein. (Session, 2026-12-08, Abgleich wave-check)
- [x] `risk-level.sh` ergibt mit dem Arbeitsstand high statt medium (Eskalator Schlüsselwörter,
  „token“ aus Design-Tokens). Mit high weitermachen oder den Ansatz ändern? → Mit high
  weitermachen; Review mit Architektur. `apps/web/src/shell/classNames.ts` ist ein Helfer neben
  geplanten Dateien; `project-rules/testing.md` (Areas) nennt `shell` und `styles`. (Morten
  Möller, 2026-12-08)
- [x] Stufe high verlangt ein ADR (`harness/policies/adr.md`, Bedingung 1). ADR schreiben oder
  ohne ADR weiter? → ADR 0009 „Design-Tokens, App-Shell und Einstellungen im Browser“ mit den drei
  Entscheidungen und ihren Alternativen, Status `accepted`. (Morten Möller, 2026-12-08)

## Verifikationsplan

- make check
- make e2e (alle fünf Geräteprojekte)
- betroffene Tests: `apps/web/src/styles/tokens.test.ts`, `apps/web/src/i18n/i18n.test.ts`,
  `apps/web/src/i18n/format.test.ts`, `apps/web/src/shell/AppShell.test.tsx`,
  `apps/web/src/app/router.test.tsx`, `apps/web/src/features/start/StartScreen.test.tsx`,
  `scripts/check-messages.test.ts`, `apps/web/e2e/shell.spec.ts`, `apps/web/e2e/start.spec.ts`,
  `apps/web/e2e/unsupported-browser.spec.ts`
- Browser: Startbildschirm und „Seite nicht gefunden“ in der Shell auf `phone`, `tablet-portrait`,
  `tablet-landscape`, `desktop` und `wide` (Navigationsform, Sprachumschalter, Farbschema hell und
  dunkel, Tastatur), auf der Vorschau-URL von Vercel

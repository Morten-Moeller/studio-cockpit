# Roadmap: studio-cockpit

Stand: 2026-12-08

Entwurf als Eingabe für `/roadmap`. Die Grundentscheidungen sind Vorschläge; `/roadmap` legt
sie als ADRs an, schlägt die Versionen per `harness/scripts/stack-check.sh` nach und klärt die
offenen Fragen. Versionen stehen deshalb hier bewusst nicht.

## Ziel

Ein öffentliches Portfolio-Projekt für Bewerbungen, das typische Frontend-Painpoints sauber löst
und live klickbar ist: ein Cockpit für Freelance-Fotografen mit frei zusammenstellbarem
Dashboard, langem Auftragsformular, großer Auftragsliste und Foto-Upload. Jede Ansicht
funktioniert auf Phone, Tablet, Desktop und Wide-Screen und mit Maus, Finger oder Tastatur.
Die Anwendung läuft als reine Demo ohne Server-Backend: Das Frontend spricht über HTTP mit einer
API, die im Browser von MSW beantwortet wird; die Daten liegen je Browser in IndexedDB. Ein
Netzwerk-Simulator macht Latenz, Fehler und Offline sichtbar einstellbar. Erkennbar daran, dass
die Demo ohne Registrierung läuft und die End-to-End-Tests jede Ansicht auf allen vier
Geräteklassen prüfen.

## Nutzer

| Nutzer | Was sie damit tun |
|---|---|
| Fotografin (fiktive Persona) | sieht ihre Aufträge, legt einen Auftrag mit Briefing an, stellt ihr Dashboard zusammen, lädt Referenzfotos hoch |
| Besucher der Demo (Recruiter, Tech-Lead) | öffnet den Link auf Handy, Tablet oder Desktop, probiert ohne Konto alles aus, schaltet im Netzwerk-Simulator Latenz und Fehler zu, liest README und Design-Entscheidungen |
| Entwickler, der das Repository klont | startet die Anwendung lokal mit wenigen dokumentierten Befehlen, ohne Datenbank und ohne Konto bei einem Dienst |

## Nicht-Ziele

- Login, Konten, Rechteverwaltung
- Server-Backend und Datenbank; ein echtes Backend steht im README unter „Nächste Schritte“,
  der Vertrag aus den Zod-Schemas ist dafür die Grundlage
- Daten über Geräte hinweg; jeder Browser hat seine eigenen Daten
- echte Rechnungsstellung, Zahlungen, Steuerlogik
- Zusammenarbeit mehrerer Nutzer in Echtzeit (zeigt bereits das Planning Poker)
- Offline-Betrieb als Funktion und PWA (im README unter „Nächste Schritte“); der
  Netzwerk-Simulator zeigt nur den Zustand „offline“
- native App
- echte Kundendaten; die Demo enthält nur erfundene Daten

## Qualitätsziele

- Geräte: fünf Playwright-Projekte für vier Geräteklassen: Phone (390 px, Touch), Tablet (820
  und 1180 px, Touch), Desktop (1440 px, Maus), Wide (2560 px, Maus). Jedes Kriterium, das
  einen Bildschirm nennt, läuft auf allen fünf Projekten.
- Eingabe: Touch-Ziele mindestens 44 × 44 px bei `pointer: coarse`; keine Funktion nur über
  Hover; jede Funktion auch per Tastatur, einschließlich Drag & drop im Dashboard.
- Barrierefreiheit: WCAG 2.2 AA; axe meldet auf keiner Ansicht einen Befund;
  `prefers-reduced-motion` schaltet Animationen ab.
- Performance auf der Demo bei mobiler Emulation: LCP unter 2,5 s, INP unter 200 ms,
  CLS unter 0,1; ein festes Budget für das initiale JavaScript (Wert legt 0013 fest). Der
  Netzwerk-Simulator steht bei der Messung auf „keine Verzögerung“.
- Sprachen: Deutsch und Englisch; Datum, Zahlen und Währung über `Intl`.
- Daten: Jeder Browser bekommt beim ersten Aufruf eigene Beispieldaten in IndexedDB; „Demo
  zurücksetzen“ stellt den Anfangszustand her. Keine Daten verlassen den Browser.
- Netzwerkzustände: Latenz, Fehlerquote und Offline sind im Netzwerk-Simulator einstellbar; jede
  Ansicht zeigt Lade-, Leer- und Fehlerzustand. End-to-End-Tests setzen den Simulator fest, damit
  sie deterministisch laufen.
- Abgabe: ein frischer Klon läuft nach höchstens fünf dokumentierten Befehlen;
  `make check` und `make e2e` sind in der CI grün (`e2e_in_ci: true`).
- Parallelität: zwei Testläufe in zwei Worktrees laufen gleichzeitig grün (T3.6).

## Voraussetzungen vor dem Start

Von der Person einzurichten, bevor `/roadmap` die erste Welle startet:

- [x] GitHub-Repository `Morten-Moeller/studio-cockpit`, öffentlich, als Remote `origin`.
- [x] `make setup` und `harness/scripts/setup-repo.sh` nach dem ersten Push ausgeführt.
- [x] Vercel-Projekt (Hobby) über die Vercel-GitHub-Integration mit dem Repository verbunden:
  Production-Deploy von `main`, Vorschau-Deploy je Pull Request. Keine Vercel-Secrets in der CI.
  Build-Einstellungen für das Monorepo legt 0001 in `vercel.json` fest.
- [x] GitHub-Secret `CLAUDE_CODE_OAUTH_TOKEN`, damit das KI-Review in der CI läuft.
- [x] `harness/config.yml`: `human_gate_for: ""`, `wave_continue: true`, `e2e_in_ci: true`,
  `source_paths` mit `apps` und `packages`.

## Grundentscheidungen

| Thema | Entscheidung (Vorschlag) | ADR |
|---|---|---|
| Stack | pnpm-Monorepo: `apps/web` mit React, Vite, TypeScript, React Router; `packages/schema` mit Zod; `packages/mock-api` mit MSW und IndexedDB | `docs/adr/0001-stack-react-monorepo.md` |
| Vertrag | Zod-Schemas in `packages/schema` sind die einzige Quelle; Frontend und Mock-API validieren damit; OpenAPI wird daraus nach `contracts/api/` erzeugt (`contracts_generate_target`) und ist die Vorlage für ein späteres echtes Backend | `docs/adr/0002-zod-als-vertrag.md` |
| Daten | kein Server-Backend: MSW beantwortet die API im Browser, auch im Production-Build; Daten in IndexedDB mit versioniertem Schema; Netzwerk-Simulator in der Mock-API | `docs/adr/0003-daten-im-browser-mit-msw-und-indexeddb.md` |
| Identität | kein Login, keine Sitzung auf einem Server; Beispieldaten je Browser beim ersten Aufruf, „Demo zurücksetzen“ statt Löschfrist | `docs/adr/0004-demo-ohne-konto.md` |
| Hosting | Vercel Hobby, nur statisches Hosting von `apps/web`; Deploy über die Vercel-GitHub-Integration, Vorschau je Pull Request | `docs/adr/0005-statisches-hosting-auf-vercel.md` |
| Frontend-Zustand | Serverdaten mit TanStack Query (Optimistic Updates, Undo), Filter und Tabs in der URL, sonst lokaler Zustand; kein globaler Store | `docs/adr/0006-zustand-im-frontend.md` |
| UI-Bausteine | UI SDK (`@ui-sdk/react`, `@ui-sdk/core`) ohne Standard-Aussehen, eigenes Styling mit CSS-Variablen; Version exakt gepinnt, da Beta; fehlende Teile (Tabelle, Card, Badge, ggf. Drawer) als eigenes HTML und CSS. Erfahrung aus ADR 0016 des Planning Poker | `docs/adr/0007-ui-bausteine-mit-ui-sdk.md` |
| Drag & drop | dnd-kit mit eigenem Raster auf CSS Grid; Sensoren für Maus, Touch und Tastatur | `docs/adr/0008-drag-and-drop-mit-dnd-kit.md` |

## Specs

Jede Feature-Spec umfasst Mock-API und Ansicht in eigenen Verzeichnissen
(`packages/mock-api/src/<feature>/`, `apps/web/src/features/<feature>/`). Damit Specs einer
Welle getrennte Bereiche ändern, legt 0001 drei Dinge fest:

- Routen im Frontend und Handler der Mock-API werden je Feature-Verzeichnis registriert
  (`import.meta.glob`); keine Spec ändert eine zentrale Routen- oder Handler-Datei.
- Texte liegen je Feature in `apps/web/src/features/<feature>/messages/<sprache>.json`; jede
  Spec legt neue Texte gleich auf Deutsch und Englisch an.
- Alle absehbaren Abhängigkeiten werden in 0001 installiert. Eine Spec, die später eine neue
  braucht, ändert `pnpm-lock.yaml` und läuft allein in ihrer Welle.

Das Datenmodell (Zod-Schemas und IndexedDB-Schema mit Versionsnummer) entsteht in 0002. Braucht
eine spätere Spec eine neue Version des IndexedDB-Schemas, läuft sie allein in ihrer Welle
(`wave_exclusive`). Nach Welle 7 ist die Demo vorzeigbar; die Wellen 8 bis 10 sind Feinschliff.

Am 2026-12-08 umgeplant: 0007 von Welle 4 nach Welle 6, weil 0007 und 0008 beide den
Schreib-Helfer in `apps/web/src/api/http.ts` und 0006 und 0007 beide
`packages/mock-api/src/customers/` ändern würden; an 0007 hängt keine andere Spec. Welle 5
hätte mit 0011 vier Specs gehabt (`parallel_max: 3`), 0011 folgt deshalb in Welle 6, 0012 bis
0015 je eine Welle später.

Am 2026-12-08 erneut umgeplant (Welle 5): 0016 läuft allein in Welle 5. Jedes neue Widget
bricht die Prüfung des Platzhalters in `apps/web/e2e/dashboard.spec.ts`, und das Dashboard zeigt
bei „offline“ nur noch den Fehlerzustand ohne die Karte, die „offline“ wieder abschaltet; beides
behebt 0016 (ADR 0012). Danach können 0009, 0010 und 0011 parallel in Welle 6 laufen und ihre
Fehlerzustände über die Karte im Browser prüfen. 0007 rückt in Welle 7 zu 0012 und 0013.

Am 2026-12-08 umgeplant (Welle 7): 0013 läuft allein in Welle 8. Sein Budget für das initiale
JavaScript (Messung 272 KiB gzip) würde parallel die Pull Requests von 0007 und 0012 blockieren,
und Lazy Routes ändern die `route.tsx` aller Features. 0014 und 0015 folgen in Welle 9.

Am 2026-12-08 umgeplant (Welle 9): 0015 läuft allein in Welle 10 nach dem Merge von 0014, damit
die GIFs den Endstand der Oberfläche zeigen. Rundgang und Aufnahmeskript kommen ins Repository;
damit steigt das Risiko von 0015 auf medium.

| Spec | Titel | Welle | Hängt ab von | Bereiche | Risiko |
|---|---|---|---|---|---|
| 0001 | Grundgerüst: Monorepo, Build, Gates, Playwright mit vier Geräteprojekten, ein Weg vom Bildschirm über MSW nach IndexedDB im Dev- und im Production-Build, Vorschau-Deploy auf Vercel | 1 | – | ganzes Repository | high |
| 0002 | Vertrag und Datenmodell: Zod-Schemas für Auftrag, Kunde, Briefing-Entwurf, Dashboard-Layout, Notiz, Foto; IndexedDB-Schema mit Version; erzeugte OpenAPI | 2 | 0001 | `packages/schema/`, `packages/mock-api/src/db/`, `contracts/api/` | high |
| 0003 | Design-Tokens und App-Shell: Farben, Abstände, Typografie, Dunkelmodus, Sprachumschalter, Formate über `Intl`; Navigation als Leiste unten (Phone), Rail (Tablet), Seitenleiste (Desktop, Wide); `pointer: coarse` | 2 | 0001 | `apps/web/src/shell/`, `apps/web/src/styles/`, `apps/web/src/i18n/` | medium |
| 0004 | Gemeinsame Bausteine auf Basis des UI SDK: Button, Field, Dialog und Drawer mit Fokusführung, Toast mit Rückgängig, Skeleton, Leer- und Fehlerzustand | 3 | 0003 | `apps/web/src/ui/`, `docs/architecture/overview.md` (Module `shell`, `styles`, `ui`) | medium |
| 0005 | Demo-Backend: Beispieldaten je Browser, Zurücksetzen auf den Anfangszustand, Netzwerk-Simulator (Latenz, Fehlerquote, Offline) als Logik in der Mock-API ohne Bedienfeld, Einstellung für End-to-End-Tests, einheitliches Fehlerformat | 3 | 0002 | `packages/mock-api/src/platform/`, `packages/mock-api/src/seed/` | medium |
| 0006 | Auftragsliste: Sortieren, Filtern, Suche mit Debounce, Paginierung über die API, Zustand in der URL, Virtualisierung; Tabelle ab Tablet, Karten auf Phone, Master-Detail auf Wide | 4 | 0004, 0005 | `packages/mock-api/src/orders/`, `apps/web/src/features/orders/` | medium |
| 0007 | Briefing-Formular: mehrere Schritte, bedingte Felder, Validierung mit dem gemeinsamen Schema, Entwurf automatisch über die API gespeichert, nach Neuladen fortsetzbar und in einem zweiten Tab aktuell, Fehlerübersicht, Warnung bei ungespeicherten Änderungen | 7 | 0004, 0005 | `packages/mock-api/src/briefing/`, `packages/mock-api/src/customers/` (`POST`), `apps/web/src/features/briefing/` | medium |
| 0008 | Dashboard-Raster: Widget-Registry mit Lazy Loading, Drag & drop mit dnd-kit für Maus, Touch und Tastatur, Widgets hinzufügen und entfernen, Layout je Breakpoint gespeichert, Container Queries je Widget | 4 | 0004, 0005 | `packages/mock-api/src/layout/`, `apps/web/src/features/dashboard/` | medium |
| 0009 | Widgets „Nächste Aufträge“ und „Diese Woche“ | 6 | 0006, 0008 | `apps/web/src/features/widgets/upcoming-orders/`, `apps/web/src/features/widgets/this-week/` | medium |
| 0010 | Widget „Notizen“: Optimistic Updates mit Rollback bei Fehlern aus dem Netzwerk-Simulator, Rückgängig statt Bestätigungsdialog | 6 | 0008 | `packages/mock-api/src/notes/`, `apps/web/src/features/widgets/notes/` | medium |
| 0016 | Widget „Netzwerk-Simulator“: Karte im Dashboard mit Latenz, Fehlerquote, Offline und „Demo zurücksetzen“; Einstellungen bleiben beim Wechsel der Ansicht und nach Neuladen erhalten; im Anfangslayout jeder Geräteklasse enthalten | 5 | 0005, 0008 | `apps/web/src/features/widgets/network-simulator/`, `apps/web/src/api/demoContext.tsx`, `apps/web/src/main.tsx`, `apps/web/src/features/dashboard/`, `apps/web/e2e/dashboard.spec.ts`, `packages/mock-api/src/node.ts`, `project-rules/` | medium |
| 0011 | Foto-Upload am Auftrag: Drag & drop, Kamera auf Touch-Geräten, Verkleinern im Browser, Fortschritt, Vorschau, Prüfung von Typ und Größe in der Mock-API mit dem gemeinsamen Schema, Speicherung in IndexedDB mit Obergrenze je Auftrag | 6 | 0006 | `packages/mock-api/src/uploads/`, `apps/web/src/features/orders/photos/`, `apps/web/src/features/orders/` (Detailansicht), `apps/web/src/api/http.ts` (`sendForm`) | medium |
| 0012 | Eingabearten: Tastenkürzel und Befehlspalette am Desktop, Wisch-Aktionen in der Liste auf Touch, Menüs per Tap statt Hover | 7 | 0006, 0009 | `apps/web/src/shell/`, `apps/web/src/features/orders/` | medium |
| 0013 | Performance: Code-Splitting prüfen, Bundle-Budget als Gate, Messung der Core Web Vitals in der CI | 8 | 0009, 0010, 0011 | `apps/web/vite.config.ts`, `apps/web/scripts/`, `.github/workflows/`, `apps/web/src/app/router.tsx`, `apps/web/src/features/*/route.tsx` (Lazy Routes), `project-rules/` | high |
| 0014 | Barrierefreiheit und Geräte-Matrix: axe in Playwright auf jeder Ansicht und jedem Geräteprojekt, reduzierte Bewegung, Test mit langen deutschen Wörtern, Befunde beheben | 9 | 0012, 0013 | `apps/web/e2e/`, Korrekturen in `apps/web/src/` | medium |
| 0015 | README und Demo: Live-Link, ein GIF je Geräteklasse, Abschnitt „Design-Entscheidungen“, Abschnitt „Netzwerk-Simulator“, „Nächste Schritte“ mit echtem Backend und PWA | 10 | 0013, 0014 | `README.md`, `docs/assets/`, `apps/web/demo/`, `scripts/` | medium |

## Entschiedene Fragen

Entschieden von der Person am 2026-12-07:

- [x] Name des Projekts und des Repositorys: `studio-cockpit`.
- [x] Grundlage der UI-Bausteine in 0004: UI SDK wie im Planning Poker (ADR 0007).
- [x] Drag & drop in 0008: dnd-kit (ADR 0008).
- [x] Persistenz und Speicher für Fotos: kein Server-Backend, keine Datenbank bei einem Dienst;
  Daten und Fotos in IndexedDB, API über MSW im Browser (ADR 0003). Turso und Vercel Blob
  entfallen.
- [x] Bedienfeld des Netzwerk-Simulators: eigene Karte im Dashboard (0016); die Logik liegt in
  der Mock-API (0005).

## Offene Fragen

Keine.

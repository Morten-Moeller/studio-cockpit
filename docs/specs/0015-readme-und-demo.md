---
id: "0015"
title: README und Demo
status: approved
risk: medium
adrs: []
owner: Morten Möller
created: 2026-12-08
updated: 2026-12-09
pr: ""
note: "freigegeben in der Session"
---

# README und Demo

## Ziel

Besucher der Demo (Recruiter, Tech-Lead) finden im README den Live-Link, sehen je Geräteklasse
ein kurzes GIF der Anwendung und lesen die Design-Entscheidungen, die Bedienung des
Netzwerk-Simulators und die nächsten Schritte (echtes Backend, PWA). Entwickler starten einen
frischen Klon mit höchstens fünf dokumentierten Befehlen (Qualitätsziel „Abgabe“ der Roadmap).
Gelöst ist es, wenn das README auf GitHub den Link auf
`https://studio-cockpit-silk.vercel.app` und vier GIFs zeigt und ein Befehl die GIFs nach einer
Änderung der Oberfläche neu erzeugt.

## Scope

### Enthalten

- `README.md` neu gegliedert: Live-Link und Kurzbeschreibung oben, GIFs je Geräteklasse,
  Abschnitte „Design-Entscheidungen“, „Netzwerk-Simulator“, „Nächste Schritte“, Setup mit
  höchstens fünf Befehlen, die vorhandenen Abschnitte zum Harness und zur Struktur.
- Vier GIFs unter `docs/assets/`: Phone, Tablet, Desktop, Wide.
- Aufnahme-Rundgang mit Playwright (vorhandene Abhängigkeit `@playwright/test`) in eigener
  Konfiguration `apps/web/demo/`, ein Rundgang je Geräteklasse, Video über `recordVideo`.
- Skript `scripts/record-demo.ts`: baut die Anwendung, nimmt einen freien Port, startet den
  Rundgang, wandelt die Videos mit `ffmpeg` in GIFs und prüft Abmessungen und Größe.
- `apps/web/tsconfig.json`: `demo` unter `include`, damit `make typecheck` den Rundgang prüft.

### Nicht enthalten

- Änderungen unter `apps/web/src/` und `apps/web/e2e/` (0014 ist gemerged, f920407; der Rundgang
  liest nur `data-testid` und den Schlüssel des E2E-Setups aus `apps/web/e2e/fixtures.ts`).
- Make-Target für die Aufnahme (`Makefile` ist Gate-Datei, siehe `Entscheidungen`).
- Aufnahme in der CI; `ffmpeg` als Abhängigkeit im Repository oder in der Setup-Action.
- Git LFS, Video-Dateien (MP4, WebM) im Repository, GIFs in englischer Sprache.
- Änderungen an `project-rules/`, `docs/roadmap.md`, `docs/architecture/overview.md`,
  `vercel.json`, `package.json`, `apps/web/package.json`, `pnpm-lock.yaml`.
- Umsetzung von echtem Backend oder PWA; beide stehen nur unter „Nächste Schritte“.

## Begriffe

Diese Spec verwendet keine Fachbegriffe (`docs/domain/glossary.md` ist leer). Technische
Begriffe aus der Roadmap und den Specs 0005 und 0016:

| Begriff | Bedeutung hier |
|---|---|
| Netzwerk-Simulator | Latenz, Fehlerquote und Offline in der Mock-API (0005), bedient über die Karte im Dashboard (0016) |
| Beispieldaten | Anfangszustand `example-data` je Browser |
| Geräteklasse | Phone, Tablet, Desktop, Wide laut Qualitätszielen der Roadmap |
| Rundgang | Playwright-Datei `apps/web/demo/tour.demo.ts`, die je Geräteklasse eine feste Folge von Aktionen ausführt und als Video aufnimmt |
| Demo-GIF | Datei `docs/assets/demo-<klasse>.gif`, aus dem Video des Rundgangs erzeugt |

## Akzeptanzkriterien

| Nr | Kriterium | Prüfung |
|---|---|---|
| A1 | Die erste Zeile nach dem Titel von `README.md` nennt den Live-Link `https://studio-cockpit-silk.vercel.app`; `curl -sI` auf die Adresse liefert `HTTP/2 200`. `README.md` enthält `studio-cockpit.vercel.app` ohne `-silk` nicht (fremdes Projekt). | Aufruf |
| A2 | `docs/assets/` enthält genau `demo-phone.gif` (Breite 360 px), `demo-tablet.gif` (540 px), `demo-desktop.gif` (960 px), `demo-wide.gif` (1280 px); jede Datei ist ein GIF89a mit Endlosschleife, höchstens 12 s lang und höchstens 3 MiB (3 145 728 Byte) groß, zusammen höchstens 10 MiB. | Aufruf (`node scripts/record-demo.ts --check`), Test |
| A3 | `README.md` bindet die vier GIFs mit relativem Pfad ein, je mit Alternativtext, der Geräteklasse, Viewport und Inhalt nennt (englisch wie das README, zum Beispiel „Phone, 390 × 844, touch: order list as cards, swipe action, order detail“). | Aufruf (`grep`), Bildschirm (README auf GitHub im Branch) |
| A4 | Inhalt der GIFs: Phone zeigt Navigation unten, Auftragsliste als Karten, Wisch-Aktion und Detail; Tablet (820 × 1180, Touch) zeigt Rail, Dashboard und das Verschieben eines Widgets per Touch; Desktop (1440 × 900, Maus) zeigt Befehlspalette und Briefing-Formular mit Fehlerübersicht; Wide (2560 × 1440, Maus) zeigt Master-Detail der Auftragsliste und die Karte des Netzwerk-Simulators mit Latenz und Ladezustand. | Bildschirm (`/verify` öffnet die vier GIFs) |
| A5 | `node scripts/record-demo.ts` baut die Anwendung, startet `apps/web/demo/playwright.config.ts` auf einem freien Port, schreibt die vier GIFs nach `docs/assets/` und gibt je GIF Name, Abmessungen, Dauer und Größe aus. Liegt ein GIF über der Grenze aus A2, endet das Skript mit 1 und nennt Datei, Wert und Grenze. | Aufruf, Test |
| A6 | Ohne `ffmpeg` im `PATH` endet `node scripts/record-demo.ts` vor dem Build mit 1 und der Meldung mit dem Installationsbefehl (`brew install ffmpeg`, `sudo apt-get install ffmpeg`). | Test, Aufruf (`PATH` ohne `ffmpeg`) |
| A7 | Der Rundgang setzt je Geräteklasse einen neuen Browser-Kontext mit `demoState: 'example-data'`, Netzwerk-Simulator `{ latencyMs: 0, errorRatePercent: 0, offline: false }` (außer dem gezeigten Latenz-Schritt auf Wide), Sprache `de-DE`, Zeitzone `Europe/Berlin`, helles Farbschema; zwei Aufnahmen hintereinander zeigen dieselbe Folge. | Aufruf (`grep`), Code-Review |
| A8 | `make e2e` und `make perf` führen keine Datei aus `apps/web/demo/` aus (`*.demo.ts` passt zu keinem `testMatch`); `make check` ist grün und prüft `apps/web/demo/` mit `tsc` und ESLint. | Aufruf |
| A9 | Abschnitt „Design decisions“ nennt jedes ADR mit Status `accepted` aus `docs/adr/README.md` (heute 0001 bis 0013) mit Link auf die Datei und einem Satz Begründung, gruppiert nach den gelösten Frontend-Painpoints (Geräteklassen und Eingabe, Formulare, große Listen, Dashboard, Daten ohne Backend, Performance). | Aufruf (Schleife über `docs/adr/0*.md` mit `grep`) |
| A10 | Abschnitt „Network simulator“ nennt Ort (Karte im Dashboard), die Einstellungen mit den englischen Beschriftungen der Oberfläche „Latency“, „Error rate“, „Offline“ und „Reset demo“, die sichtbaren Folgen (Lade-, Fehler- und Offline-Zustand, Rollback der Notizen, gespeicherter Briefing-Entwurf), das Erhalten der Einstellungen nach Neuladen und die feste Einstellung in den End-to-End-Tests. | Aufruf (`grep`), Bildschirm (Gegenprobe auf der Live-Demo) |
| A11 | Abschnitt „Next steps“ nennt das echte Backend mit `contracts/api/openapi.yaml` (aus den Zod-Schemas, ADR 0002) als Vorlage und den Austausch der MSW-Handler, und die PWA (Installation, Offline-Betrieb mit Service Worker); beide mit Verweis auf die Nicht-Ziele der Roadmap. | Aufruf (`grep`) |
| A12 | Abschnitt „Setup“ führt vom frischen Klon zur laufenden Anwendung mit höchstens fünf Befehlen, Klon über HTTPS (`https://github.com/Morten-Moeller/studio-cockpit.git`); in einem leeren Verzeichnis liefern diese Befehle eine Antwort `200` auf `http://localhost:5173/`. | Aufruf (frischer Klon im Scratchpad) |
| A13 | Jeder relative Link und jedes Bild in `README.md` zeigt auf eine vorhandene Datei. | Aufruf (Schleife mit `test -e`) |

## Contracts

keine. Keine Datei unter `contracts/`; `README.md` verweist nur auf `contracts/api/openapi.yaml`.

## Risiko

Ergebnis von `harness/scripts/risk-level.sh --files-from <Dateien unter Umsetzung> --format text`:

```text
risk: medium
files: 11, changed lines: 0
  medium  apps/web/demo/playwright.config.ts  (apps/**)
  medium  apps/web/demo/tour.demo.ts  (apps/**)
  medium  apps/web/tsconfig.json  (apps/**)
  low     docs/assets/demo-desktop.gif  (docs/**)
  low     docs/assets/demo-phone.gif  (docs/**)
  low     docs/assets/demo-tablet.gif  (docs/**)
  low     docs/assets/demo-wide.gif  (docs/**)
  low     docs/specs/0015-readme-und-demo.md  (docs/**)
  low     README.md  (**/*.md)
  low     scripts/record-demo.test.ts  (**/*.test.*)
  medium  scripts/record-demo.ts  ((no pattern))
```

Stufe: medium
Begründung: Die Roadmap schätzt low für `README.md` und `docs/assets/`. Der Rundgang unter
`apps/**` und das Skript `scripts/record-demo.ts` (kein Muster) heben auf medium. Ohne diese
Dateien (nur README, GIFs, Spec) wäre die Stufe low (Gegenrechnung mit `risk-level.sh`); entschieden
ist (a) unter `Offene Fragen`: Rundgang und Skript ins Repository. Keine Gate-Datei (`Makefile` bleibt unverändert), kein Manifest,
kein Lockfile, keine neue Abhängigkeit, kein Schlüsselwort aus `keywords`, kein `gate_marker`.
GIFs sind Binärdateien und zählen nicht als geänderte Zeilen; README unter 200 Zeilen Änderung.
Gates: G0 und G1 mit der Freigabe dieser Spec. G2 entfällt (`human_gate_for: ""`), G3 entfällt
(`verify_required_for: high`); `/verify` läuft trotzdem für A3, A4 und A10. Reviews: Code und
Sicherheit.
ADR nötig: nein, weil keine Abhängigkeit im Repository dazukommt (`ffmpeg` ist ein lokales
Werkzeug nur für die Aufnahme, nicht in Build, Tests oder CI), kein Contract, keine Abweichung
von `harness/architecture.md`, `harness/testing.md` oder `project-rules/`, und die Entscheidung
betrifft nur Dokumentation und ein Werkzeug außerhalb der Anwendung.

## Umsetzung

Entscheidungen:

- Rundgang mit Playwright in eigener Konfiguration `apps/web/demo/` (`testMatch: '*.demo.ts'`, ein Worker, `retries: 0`, `vite preview` auf `E2E_PORT`), außerhalb von `apps/web/e2e/` und `apps/web/src/`; schreibt das E2E-Setup (Schlüssel `studio-cockpit.e2e-setup`, Typen `E2eSetup` und `E2eSetupKey` aus `@studio-cockpit/mock-api/node`) wie `apps/web/e2e/fixtures.ts` selbst in den eigenen Kontext, weil die Fixture `context` den Kontext ohne `recordVideo` anlegt; `apps/web/tsconfig.json` nimmt `demo` in `include` auf. Feste Pausen sind im Rundgang erlaubt (Lesezeit im Video, kein Test).
- GIF aus dem WebM von `recordVideo` mit `ffmpeg` (`fps=10`, `scale=<Breite>:-1:flags=lanczos`, `palettegen=max_colors=128:stats_mode=diff`, `paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, `-loop 0`); `ffmpeg` ist ein lokales Werkzeug (installiert: `ffmpeg` 9.1 über `brew`, 2026-12-09; die Filterkette als ein `-vf` mit `split` läuft damit); keine npm-Abhängigkeit, kein Lockfile. Das Skript übergibt die Argumente als Liste an `execFile`, ohne Shell.
- Kein Make-Target: Aufruf `node scripts/record-demo.ts`, im README unter „Für Entwickler“ dokumentiert. Ein Target `demo-gifs` würde `Makefile` (Gate-Datei) ändern; `review-rules` meldet dann „Gate-Datei geändert“ und `needs-human` setzt G2 zurück. Nachtrag als Target in einer eigenen Änderung möglich.
- Format und Grenzen: Phone 360 px, Tablet (Projekt `tablet-portrait`, 820 × 1180) 540 px, Desktop 960 px, Wide 1280 px breit; höchstens 12 s, höchstens 3 MiB je GIF, 10 MiB zusammen; das Skript bricht darüber ab. Messung am 2026-12-09 (siehe Erhebung): Phone 1,64 MiB bei 9,3 s, Wide 1,14 MiB bei 10 s; Breiten und 10 fps bleiben. Bei Überschreitung sinken Dauer, Scroll-Strecke, Bildrate (8 fps) oder Farben (96), nie die Grenze.
- Rundgang nach 0014: unter 600 px scrollt `shell-main` selbst (nicht das Fenster), der Phone-Rundgang scrollt daher `getByTestId('shell-main')`; die Navigation unten bleibt im Bild. Master-Detail auf Wide öffnet über `orders-row-link` (ein Klick auf `orders-row` öffnet kein Detail). Nach der Wisch-Aktion steht der Toast (`ui-toast`) über dem Detail; der Rundgang nimmt ihn mit `ui-toast-undo` zurück, bevor das Detail öffnet.
- README auf Englisch wie heute (Offene Frage 3): Überschriften „Design decisions“, „Network simulator“, „Next steps“, „Setup“, „For developers“; Begriffe der Oberfläche in den englischen Texten aus `messages/en.json` (zum Beispiel „Latency“, „Error rate“, „Reset demo“). Die GIFs zeigen die Oberfläche auf Deutsch (`de-DE`, wie die End-to-End-Tests).
- Live-Link `https://studio-cockpit-silk.vercel.app` (Homepage des GitHub-Repositorys, Production-Deploy von `main`; `curl -sI` am 2026-12-08: `HTTP/2 200`, Asset `index-vLZt1Su_.js` gleich dem lokalen Build von 83ff01a). `studio-cockpit.vercel.app` gehört zu einem fremden Projekt. Klon-URL im README über HTTPS statt SSH.

Erhebung am 2026-12-08:

- Vercel meldet Deploys als Commit-Status `Vercel`, nicht über die Deployments-API von GitHub
  (`gh api .../deployments` liefert nichts); die URL stammt aus dem Feld `homepage` des
  Repositorys.
- Frischer Klon (lokal, `git clone`, `cd`, `pnpm install`, `make dev`): vier Befehle, `200` auf
  `http://localhost:5173/`. `pnpm install` meldet „Packages awaiting approval: @ui-sdk/core“ ohne
  Fehler (Exit-Code 0). Der SSH-Klon im heutigen README scheitert ohne SSH-Schlüssel bei GitHub.
- Geschätzte Größen vom 2026-12-08 (Phone 0,8 bis 1,5 MiB, Wide 2 bis 3 MiB) ersetzt durch die
  Messung vom 2026-12-09.

Probeaufnahme am 2026-12-09 (Scratchpad, Production-Build von f920407 mit `vite preview`,
`recordVideo` mit `size` gleich Viewport, `example-data`, Simulator 0 ms; Filterkette aus
`Entscheidungen`, 128 Farben):

| Klasse | Rundgang | Video | GIF | Größe |
|---|---|---|---|---|
| Phone 390 × 844 | Liste als Karten, `shell-main` 500 px runter und zurück, Wisch-Aktion, Detail | WebM 678 KiB, 9,3 s | 360 × 779, 10 fps | 1,64 MiB (1 716 333 Byte) |
| Wide 2560 × 1440 | Tabelle, zwei Zeilen, Dashboard, Latenz 1000 ms, zurück zur Liste | WebM 1,8 MiB, 10 s | 1280 × 720, 10 fps | 1,14 MiB (1 191 340 Byte) |
| Wide (Vergleich) | dasselbe Video | | 1280 × 720, 8 fps, 96 Farben | 0,91 MiB |
| Wide (Vergleich) | dasselbe Video | | 960 × 540, 10 fps | 0,63 MiB |

  Folgerung: Scrollen kostet am meisten (Phone mit kleinster Breite ist am größten). Hochgerechnet
  auf 12 s: Phone etwa 2,2 MiB, Wide etwa 1,5 MiB; Tablet (540 px) und Desktop (960 px) liegen
  dazwischen, die Summe bei etwa 7 MiB. Die Grenzen 3 MiB je GIF und 10 MiB zusammen halten mit
  360/540/960/1280 px und 10 fps; Wide bei 1280 px bleibt lesbar (Text der Tabelle auf halber
  Größe), 960 px wäre zu klein. Ausgabe GIF89a mit `-loop 0` geprüft.

Dateien:

- `README.md`: ändern, englisch, Gliederung: Titel, Live-Link, Kurzbeschreibung, Demo-GIFs (Tabelle 2 × 2), Design decisions (ADR 0001 bis 0013, Vorschlag der Zuordnung: Geräteklassen und Eingabe 0008, 0009, 0010; Formulare 0002, 0006; große Listen 0006; Dashboard 0008, 0011; Daten ohne Backend 0003, 0004, 0012; Performance 0013; Grundlage 0001, 0005, 0007), Network simulator, Next steps, Setup (HTTPS-Klon, höchstens fünf Befehle), For developers (Tabelle der Make-Targets aus `make help`: `check`, `test`, `typecheck`, `lint`, `e2e`, `perf`, `dev`, `format`, `contracts`; Aufnahme der GIFs mit Voraussetzung `ffmpeg`), Working in this repository, Structure
- `docs/assets/demo-phone.gif`: neu, erzeugt von `scripts/record-demo.ts`
- `docs/assets/demo-tablet.gif`: neu, erzeugt von `scripts/record-demo.ts`
- `docs/assets/demo-desktop.gif`: neu, erzeugt von `scripts/record-demo.ts`
- `docs/assets/demo-wide.gif`: neu, erzeugt von `scripts/record-demo.ts`
- `apps/web/demo/playwright.config.ts`: neu, `testDir` dieses Verzeichnis, `testMatch: '*.demo.ts'`, `workers: 1`, `retries: 0`, `outputDir` `../../test-results/demo`, `locale` `de-DE`, `timezoneId` `Europe/Berlin`, `colorScheme` `light`, `webServer` mit `vite preview` im Verzeichnis `apps/web` auf `E2E_PORT` (Abbruch mit Hinweis ohne `E2E_PORT`)
- `apps/web/demo/tour.demo.ts`: neu, ein Test je Geräteklasse; `browser.newContext()` mit Viewport, `hasTouch`, `isMobile` und `recordVideo` (`dir` aus `DEMO_VIDEO_DIR`, `size` gleich Viewport), E2E-Setup wie `apps/web/e2e/fixtures.ts` über `context.addInitScript`; Schritte aus A4 über `data-testid` (`shell-navigation`, `shell-nav-link`, `shell-main`, `orders-cards`, `orders-card`, `orders-swipe-label`, `ui-toast-undo`, `orders-row-link`, `orders-table`, `orders-detail`, `dashboard-grid`, `dashboard-move-upcoming-orders`, `ui-command`, `ui-command-input`, `briefing-form`, `briefing-next`, `briefing-error-summary`, `widget-network-simulator-panel`, `widget-network-simulator-latency`); Wisch- und Touch-Ziehen über `Input.dispatchTouchEvent` wie in `apps/web/e2e/orders.spec.ts` und `apps/web/e2e/dashboard.spec.ts`; Befehlspalette mit `ControlOrMeta+k`; Latenz über `selectOption('1000')` (Stufen 0, 250, 500, 1000, 2000, 5000); nach `context.close()` `video.saveAs(<dir>/<klasse>.webm)`
- `apps/web/tsconfig.json`: ändern, `include` um `demo`
- `scripts/record-demo.ts`: neu, reine Funktionen `ffmpegArguments(klasse, eingabe, ausgabe)`, `readGifInfo(bytes)` (Breite, Höhe, Dauer aus den Grafiksteuerblöcken, Schleife aus `NETSCAPE2.0`) und `checkLimits(infos)`; Einstieg: Prüfung `ffmpeg -version`, `pnpm build`, freier Port über `scripts/free-port.ts`, `pnpm --filter @studio-cockpit/web exec playwright test --config demo/playwright.config.ts`, Umwandlung, Tabelle, Exit-Code 1 bei Verstoß; Schalter `--check` prüft nur die vorhandenen GIFs
- `scripts/record-demo.test.ts`: neu, tabellarisch: Argumente je Geräteklasse, Kopf eines kleinen erzeugten GIF, Grenzen je Datei und in Summe, fehlendes `ffmpeg`
- `docs/specs/0015-readme-und-demo.md`: neu

Schritte:

1. `scripts/record-demo.ts` mit Test (A2, A5, A6); `make test`.
2. `apps/web/demo/playwright.config.ts`, `apps/web/demo/tour.demo.ts`, `apps/web/tsconfig.json`
   (A7, A8); `make check`.
3. `ffmpeg -version` prüfen (lokal 9.1, nicht committen), `node scripts/record-demo.ts`; Größen in den
   PR-Text. Bei Überschreitung Bildrate, Farben oder Dauer senken (Entscheidungen).
4. `README.md` (A1, A3, A9 bis A13); Links mit Schleife prüfen.
5. Frischer Klon im Scratchpad mit den Befehlen aus „Setup“ (A12).
6. `make e2e` (A8: keine `*.demo.ts` im Lauf); `/verify` öffnet README und GIFs im Branch auf
   GitHub und die Live-Demo für A10.

Tests:

| Kriterium | Test |
|---|---|
| A1 | Aufruf: `grep -n 'studio-cockpit-silk.vercel.app' README.md`, `curl -sI https://studio-cockpit-silk.vercel.app`, `grep -c 'studio-cockpit.vercel.app' README.md` ist 0 |
| A2 | `scripts/record-demo.test.ts`: reads width, height, duration and loop of a gif; rejects a gif above 3 MiB; rejects a total above 10 MiB; Aufruf `node scripts/record-demo.ts --check` |
| A3 | Aufruf: `grep -nE '!\[[^]]+\]\(docs/assets/demo-(phone\|tablet\|desktop\|wide)\.gif\)' README.md` (vier Treffer); Browser: README im Branch auf GitHub |
| A4 | Browser: `/verify` öffnet die vier GIFs und prüft die genannten Inhalte |
| A5 | `scripts/record-demo.test.ts`: builds the ffmpeg arguments of each device class; Aufruf `node scripts/record-demo.ts` |
| A6 | `scripts/record-demo.test.ts`: stops with the install command without ffmpeg; Aufruf mit `PATH=/usr/bin:/bin` |
| A7 | Aufruf: `grep -nE "example-data\|latencyMs: 0\|de-DE\|Europe/Berlin\|colorScheme" apps/web/demo/`; Code-Review |
| A8 | Aufruf: `make check`; `make e2e` (Liste ohne `*.demo.ts`) |
| A9 | Aufruf: für jede Datei `docs/adr/0[0-9][0-9][0-9]-*.md` außer `0000-template.md` ein Treffer in `README.md` |
| A10 | Aufruf: `grep -nE 'Latency\|Error rate\|Offline\|Reset demo' README.md`; Browser: Live-Demo, Karte im Dashboard |
| A11 | Aufruf: `grep -nE 'openapi.yaml\|PWA' README.md` |
| A12 | Aufruf: Befehle aus „Setup“ in leerem Verzeichnis im Scratchpad, `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173/` ist 200 |
| A13 | Aufruf: Schleife über `grep -oE '\]\(([^)#:]+)\)' README.md` mit `test -e` |

Testdaten-Zustände: Rundgang mit `demoState: 'example-data'` über das E2E-Setup je Kontext (T3.5,
wie `apps/web/e2e/fixtures.ts`). Skript-Test ohne Build und ohne `ffmpeg`: GIF-Bytes im Test
erzeugt, Aufruf von `ffmpeg` über eine übergebene Funktion. Contracts zu erzeugen: keine.

## Offene Fragen

- [x] Rundgang im Repository oder einmalige Aufnahme? Optionen: (a) Rundgang und Skript
  committen (`apps/web/demo/`, `scripts/record-demo.ts`), Stufe medium, GIFs nach jeder Änderung
  der Oberfläche mit einem Befehl neu; (b) nur README und GIFs committen, Rundgang einmalig im
  Scratchpad, Befehle im PR-Text, Stufe low wie in der Roadmap, neue GIFs später von Hand;
  (c) wie (a) plus Make-Target `demo-gifs` (Gate-Datei, `needs-human`). Empfehlung: (a); G2 gilt
  bei medium heute nicht (`human_gate_for: ""`), der Mehraufwand ist ein Sicherheits-Review. → (a) Rundgang und Skript committen (Morten Möller, 2026-12-08)
- [x] Zeitpunkt der Aufnahme gegenüber 0014 (Barrierefreiheit, parallel in Welle 9; ändert
  `apps/web/src/` und `apps/web/e2e/fixtures.ts` möglicherweise). Optionen: (a) 0015 erst nach dem
  Merge von 0014 umsetzen (Welle 9 nacheinander), GIFs zeigen den Endstand; (b) parallel mit der
  heutigen Oberfläche, nach 0014 neu aufnehmen (zweiter Satz GIFs in der Git-Historie, bis
  10 MiB); (c) parallel, README und Rundgang sofort, Aufnahme als letzter Schritt nach dem Merge
  von 0014 (Worker wartet oder endet mit Frage). Empfehlung: (a); 0015 ist klein, und der
  Rundgang importiert `apps/web/e2e/fixtures.ts`. → (a) nach dem Merge von 0014, 0015 in Welle 10 (Morten Möller, 2026-12-08)
- [x] Sprache des README. Optionen: (a) Englisch wie heute, Überschriften „Design decisions“,
  „Network simulator“, „Next steps“; (b) Deutsch mit den Überschriften der Roadmap; (c) Englisch
  mit einem kurzen deutschen Abschnitt am Anfang. Empfehlung: (a); das README ist heute Englisch,
  das Repository öffentlich, die Demo hat Deutsch und Englisch. → (a) Englisch wie heute (Entscheidung in der Session, 2026-12-09)

## Verifikationsplan

- make check (Typprüfung und ESLint von `apps/web/demo/`, `scripts/record-demo.test.ts`)
- `node scripts/record-demo.ts` und `node scripts/record-demo.ts --check` (Größen in den PR-Text)
- make e2e (vorhandene Specs auf allen fünf Geräteprojekten, seit 0014 mit `accessibility.spec.ts` und `long-words.spec.ts`; keine `*.demo.ts` im Lauf)
- Aufrufe: `curl -sI` auf den Live-Link, `grep` zu A1, A3, A7, A9 bis A11, Link-Schleife A13,
  frischer Klon A12
- Browser: README und die vier GIFs im Branch auf GitHub (A3, A4); Live-Demo, Karte
  „Netzwerk-Simulator“ im Dashboard (A10)

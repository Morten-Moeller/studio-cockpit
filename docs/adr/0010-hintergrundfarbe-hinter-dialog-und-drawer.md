# 0010: Hintergrundfarbe hinter Dialog und Drawer als neue Variable in tokens.css

Status: accepted
Datum: 2026-12-08
Spec: docs/specs/0004-gemeinsame-ui-bausteine.md
Ersetzt Grundregeln: keine

## Kontext

Spec 0004 baut Dialog und Drawer auf dem UI SDK (ADR 0007). Hinter beiden liegt ein abgedunkelter
Hintergrund. Seine Farbe ist eine Design-Entscheidung der Person: `light-dark(#1b1d2166,
#00000099)`. ADR 0009 legt fest, dass Farbwerte nur in `apps/web/src/styles/tokens.css` als
`light-dark()`-Paare stehen; `apps/web/src/styles/tokens.test.ts` prüft, dass keine andere
CSS-Datei Farbwerte enthält.

`harness/scripts/risk-level.sh` prüft jede hinzugefügte Zeile zusammen mit ihrem Dateipfad gegen
die Schlüsselwörter aus `harness/risk-matrix.yml`. Der Pfad `tokens.css` enthält „token“. Darum hebt
die eine neue Zeile in `tokens.css` die Stufe der Spec von medium auf high, und
`harness/policies/adr.md`, Bedingung 1, verlangt ein ADR. Der Inhalt der Zeile berührt kein
Geheimnis und keine Authentifizierung.

## Optionen

### Option A: Neue Variable `--color-backdrop` in `tokens.css`

- Vorteile: Folgt ADR 0009; der Wert der Person bleibt genau erhalten, in beiden Farbschemata.
  Dialog und Drawer nutzen dieselbe Variable. A12 der Spec bleibt wie zugesagt.
- Nachteile: Stufe high durch den Dateipfad; der Pull Request braucht dieses ADR, den Status
  `verified` und die Freigabe der Person.

### Option B: Hintergrund mit `color-mix()` aus bestehenden Variablen

- Vorteile: Keine Zeile in `tokens.css`; die Stufe bliebe medium.
- Nachteile: Im dunklen Farbschema lässt sich `#00000099` aus keiner bestehenden Variable mischen;
  der Wert der Person ändert sich. Eine Farbe entstünde außerhalb von `tokens.css`, gegen den Sinn
  von ADR 0009, ohne dass `tokens.test.ts` das bemerkt. A12 der Spec müsste geändert werden.

## Entscheidung

Option A (Entscheidung der Person in der Session, 2026-12-08). `--color-backdrop:
light-dark(#1b1d2166, #00000099)` steht in `tokens.css`; Dialog und Drawer nutzen
`var(--color-backdrop)`. Die Spec 0004 hat die Stufe high.

## Folgen

- Spec 0004 läuft mit Stufe high: ADR-Link im Pull Request, Status `verified` auf dem Head und
  die Freigabe der Person.
- Jede spätere Änderung an `tokens.css` steigt aus demselben Grund auf high. Dass
  `risk-level.sh` den Dateipfad beim Abgleich der Schlüsselwörter mitzählt, ist ein Befund an die
  Harness, keine Regel dieses Projekts.
- `project-rules/frontend.md` nennt `var(--color-backdrop)` als Farbe hinter Dialog und Drawer.

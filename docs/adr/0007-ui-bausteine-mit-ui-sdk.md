# 0007: UI-Bausteine mit dem UI SDK und eigenem Styling

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Spec 0004 baut Button, Field, Dialog, Drawer, Toast und weitere Bausteine mit Fokusführung und
Tastaturbedienung (WCAG 2.2 AA). Das Planning Poker hat das UI SDK im zweiten Frontend erprobt
(dort ADR 0016).

Lookup vom 2026-12-07 (npm-Registry): `@ui-sdk/react` und `@ui-sdk/core` 0.1.0-beta.24 vom
2026-12-03, Peer `react >=19`, `@types/react >=19.2.10`. Seit dem 2026-11-26 erschienen fünf
Betas. Die Komponenten haben kein eigenes Aussehen; Zustände stehen als `data-`-Attribute. Nach
ADR 0016 des Planning Poker fehlen Tabelle, Card und Badge.

## Optionen

### Option A: UI SDK ohne Standard-Aussehen, eigenes CSS mit Design-Tokens

- Vorteile: Fokusführung und Tastatur sind gelöst; das Aussehen ist ganz eigenes CSS und zeigt
  die eigene Arbeit. Erfahrung aus dem Planning Poker.
- Nachteile: Beta ohne zugesagte Stabilität; APIs können sich mit jeder Version ändern.

### Option B: React Aria Components

- Vorteile: stabil, breite Abdeckung, ebenfalls ohne Aussehen.
- Nachteile: Keine eigene Erfahrung; die Person hat das UI SDK gewählt.

### Option C: Eigene Komponenten ohne Bibliothek

- Vorteile: keine Abhängigkeit.
- Nachteile: Dialog, Fokusfalle und Toast barrierefrei selbst zu bauen kostet mehrere Specs und
  birgt Befunde von axe.

## Entscheidung

Option A (Entscheidung der Person in der Session, 2026-12-07). `@ui-sdk/react` und
`@ui-sdk/core` werden auf eine exakte Version gepinnt: die neueste, die `minimumReleaseAge` von
sieben Tagen erfüllt (ADR 0001). Das optionale `@ui-sdk/core/web.css` wird nicht verwendet.
Styling mit CSS Modules und CSS-Variablen aus den Design-Tokens (Spec 0003). Teile, die dem UI
SDK fehlen (Tabelle, Card, Badge, gegebenenfalls Drawer), sind eigenes HTML und CSS in
`apps/web/src/ui/`.

## Folgen

- Dependabot-Updates des UI SDK sind wegen der Beta wie eine Major-Version zu lesen; die
  End-to-End-Tests sind die Prüfung.
- Feature-Code importiert Bausteine aus `apps/web/src/ui/`, nicht direkt aus `@ui-sdk/react`;
  so bleibt eine API-Änderung an einer Stelle (`project-rules/frontend.md`).
- Ob das UI SDK einen Drawer enthält, prüft Spec 0004 am installierten Stand.

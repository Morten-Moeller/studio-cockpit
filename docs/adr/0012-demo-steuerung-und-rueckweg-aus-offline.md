# 0012: Steuerung der Demo im Frontend und Rückweg aus Offline

Status: accepted
Datum: 2026-12-08
Spec: docs/specs/0016-netzwerk-simulator-widget.md
Ersetzt Grundregeln: keine

## Kontext

Spec 0005 gibt mit `startDemo()` ein Objekt `Demo` zurück (`readNetworkSettings`,
`updateNetworkSettings`, `reset`). Die Karte „Netzwerk-Simulator“ (Spec 0016) braucht dieses
Objekt. Ein Widget hat keine Eigenschaften (ADR 0011), und ein Feature darf `main.tsx` nicht
importieren. ADR 0006 verbietet einen globalen Store, `harness/architecture.md` A6.3
veränderlichen Zustand auf Modulebene.

Zweitens gibt es eine Sackgasse: Schaltet eine Besucherin „offline“ ein oder stellt die
Fehlerquote auf 100 %, scheitert das nächste Laden des Dashboard-Layouts. `DashboardScreen` zeigt
dann nur den Fehlerzustand, ohne Karten, also auch ohne die Karte, mit der sich „offline“ wieder
abschalten lässt. Die Einstellung ist gespeichert, deshalb hilft auch Neuladen nicht. ADR 0011
hält in seinen Folgen fest, dass die Widget-Specs keine Datei des Dashboards ändern.

## Optionen

### Zugang zu `Demo`

#### Option A: React-Kontext in `apps/web/src/api/demoContext.tsx`

`main.tsx` stellt `DemoProvider` um den Router, das Widget liest `useDemo()`.

- Vorteile: `features` → `api` und `main.tsx` → `api` sind erlaubte Import-Richtungen; der
  Kontext trägt nur ein unveränderliches Objekt, die Einstellungen liegen im Query-Cache
  (ADR 0006).
- Nachteile: `api/` enthält dann mehr als den HTTP-Client; `project-rules/frontend.md` muss es
  nennen.

#### Option B: neues Modul `apps/web/src/demo/`

- Vorteile: eigener Name für die Steuerung der Demo.
- Nachteile: neue Import-Richtung mit Regeltext und Lint-Regel für ein einziges Objekt.

#### Option C: Getter auf Modulebene, den `main.tsx` befüllt

- Vorteile: am wenigsten Code.
- Nachteile: veränderlicher Modulzustand (A6.3), in Tests schwer zu ersetzen.

### Rückweg aus Offline

#### Option A: Dashboard bleibt bedienbar

`DashboardScreen` zeigt das Raster weiter, wenn das erneute Laden scheitert und ein Layout im
Cache ist. Ohne Layout zeigt es unter dem Fehlerzustand die Karte vom Typ `NETWORK_SIMULATOR`
aus der Registry, nach Typ gesucht.

- Vorteile: Der Rückweg liegt dort, wo die Besucherin „offline“ eingeschaltet hat; die Registry
  bleibt der einzige Weg zu den Widgets.
- Nachteile: Das Dashboard kennt einen Widget-Typ beim Namen; Ausnahme zu den Folgen von
  ADR 0011.

#### Option B: „offline“ übersteht das Neuladen nicht

- Vorteile: keine Änderung am Dashboard.
- Nachteile: widerspricht Spec 0005 (Einstellungen bleiben nach einem neuen Start); innerhalb
  einer Sitzung bleibt die Sackgasse.

#### Option C: Sackgasse mit Hinweis

- Vorteile: kein Code.
- Nachteile: Die Demo lässt sich nur durch Löschen der Browserdaten wieder benutzen.

## Entscheidung

Jeweils Option A. Der Kontext in `api/` hält die Regeln von ADR 0006 und A6.3 ein und braucht keine
neue Import-Richtung. Der Rückweg gehört ins Dashboard, weil nur dort sichtbar ist, dass die
Anwendung nicht mehr lädt. Die Ausnahme ist eng: Das Dashboard sucht genau den Typ
`NETWORK_SIMULATOR` in der Registry und importiert kein Widget-Verzeichnis. Registry und
Import-Richtung aus ADR 0011 bleiben unverändert, ADR 0011 bleibt `accepted`.

## Folgen

- `project-rules/frontend.md`: `api/` enthält `demoContext.tsx`; Query-Schlüssel
  `['network-settings']`; die Rückweg-Karte im Dashboard; Testid-Präfix `widget-<widget>-` und
  Namespace `widgets/<widget>` für Widgets.
- `project-rules/testing.md`: End-to-End-Tests der Widgets in `apps/web/e2e/widget-<widget>.spec.ts`;
  `createDemo` aus `@studio-cockpit/mock-api/node` für Komponententests.
- `docs/architecture/overview.md`: `demoContext.tsx` und die Rückweg-Karte.
- Spätere Widget-Specs (0009, 0010) ändern weiterhin keine Datei des Dashboards; ihre
  Fehlerzustände lassen sich über die Karte „Netzwerk-Simulator“ im Browser prüfen.

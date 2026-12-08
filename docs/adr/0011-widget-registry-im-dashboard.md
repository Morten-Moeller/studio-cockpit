# 0011: Widget-Registry im Feature Dashboard

Status: accepted
Datum: 2026-12-08
Spec: docs/specs/0008-dashboard-raster.md
Ersetzt Grundregeln: keine

## Kontext

Das Dashboard (Spec 0008) zeigt Widgets, die spätere Specs in eigenen Verzeichnissen bauen:
„Nächste Aufträge“ und „Diese Woche“ (0009), „Notizen“ (0010), „Netzwerk-Simulator“ (0016),
jeweils unter `apps/web/src/features/widgets/<widget>/`. Damit diese Specs parallel laufen,
darf keine von ihnen eine zentrale Datei ändern, die die Widgets aufzählt; das gleiche Muster
gilt schon für Routen (`apps/web/src/app/router.tsx` mit `import.meta.glob`) und für die Handler
der Mock-API.

`project-rules/frontend.md` sagt: „Ein Feature importiert kein anderes Feature. `app` importiert
Features nur über `import.meta.glob`.“ Das Dashboard muss die Widgets aber laden und anzeigen.
Jedes Widget soll als eigener Chunk erst geladen werden, wenn es im Layout steht (Qualitätsziel
Performance).

## Optionen

### Option A: Registry im Feature `dashboard`

`apps/web/src/features/dashboard/widgetRegistry.ts` sammelt
`apps/web/src/features/widgets/*/widget.tsx` mit `import.meta.glob`. Ein Widget exportiert
`widget` mit `type` (`WidgetType` aus `@studio-cockpit/schema`) und `component` (`React.lazy`).
Ein Widget importiert nichts aus `dashboard`.

- Vorteile: Registry, Raster und Layout liegen in einem Modul; ein Widget ist eine Datei in
  seinem Verzeichnis; die Abhängigkeit zeigt in eine Richtung (Dashboard → Widgets), wie A1.6
  es verlangt.
- Nachteile: eine benannte Ausnahme von der Regel „ein Feature importiert kein anderes
  Feature“, die `project-rules/frontend.md` nennen muss.

### Option B: Sammlung in `apps/web/src/app/`, Übergabe über einen Kontext

`app` sammelt die Widgets wie die Routen und gibt sie dem Dashboard über einen React-Kontext
oder eine Eigenschaft der Route.

- Vorteile: keine Ausnahme von der Import-Regel.
- Nachteile: Der Kontext müsste in einem Modul liegen, das Dashboard und `app` beide
  importieren dürfen (`shell` oder ein neues gemeinsames Modul); `app` lernt Widget-Typen
  kennen, die nur das Dashboard braucht. Mehr Teile für dasselbe Ergebnis.

### Option C: Gemeinsames Modul `apps/web/src/widgets/` außerhalb von `features/`

- Vorteile: keine Ausnahme; Widgets sind ausdrücklich kein Feature.
- Nachteile: Widgets brauchen Abfragen, Texte und Tests wie ein Feature; ein zweiter Ort mit
  eigenen Regeln für Namespaces, `data-testid` und die Tabelle Areas in
  `project-rules/testing.md`. Die Roadmap plant die Widgets schon unter `features/widgets/`.

## Entscheidung

Option A. Die Registry gehört zu dem Modul, das sie nutzt; ein Widget bleibt ein Feature mit
eigenem Verzeichnis, eigenen Texten und Tests, und spätere Specs fügen nur Dateien in ihrem
Verzeichnis hinzu. Die Ausnahme ist eng: Nur `features/dashboard/widgetRegistry.ts` darf
`features/widgets/*/widget.tsx` laden, und zwar nur über `import.meta.glob`; ein Widget
importiert nichts aus `dashboard`.

## Folgen

- `project-rules/frontend.md`, Abschnitt Structure: Widget-Registry, Form des Exports `widget`
  und die Ausnahme von der Import-Richtung; geprüft durch
  `apps/web/src/features/dashboard/widgetRegistry.test.ts`.
- `docs/architecture/overview.md`: Dashboard mit Registry und Widgets in der Tabelle
  Modulgrenzen.
- Titel der Widgets stehen je `WidgetType` in `apps/web/src/features/dashboard/messages/`.
- 0009, 0010 und 0016 legen je `apps/web/src/features/widgets/<widget>/widget.tsx` an und ändern
  keine Datei des Dashboards.

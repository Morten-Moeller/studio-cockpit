# 0008: Drag & drop mit dnd-kit und eigenem Raster

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Das Dashboard (Spec 0008) lässt Widgets mit Maus, Finger und Tastatur verschieben; das
Qualitätsziel der Roadmap nennt Drag & drop per Tastatur ausdrücklich. Das UI SDK (ADR 0007)
enthält kein Drag & drop.

Lookups vom 2026-12-07 (npm-Registry): `@dnd-kit/core` 6.3.1 und `@dnd-kit/sortable` 10.0.0
(Peer `react >=16.8`); `@dnd-kit/react` 0.5.3 ist die neue API in einer 0.x-Version.

## Optionen

### Option A: dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) mit eigenem Raster auf CSS Grid

- Vorteile: Sensoren für Maus, Touch und Tastatur und Ansagen für Screenreader sind enthalten.
  Das Raster ist eigenes CSS Grid mit Container Queries; das Layout je Breakpoint ist eigene
  Logik und zeigt die eigene Arbeit.
- Nachteile: Größe ändern und Kollisionen im Raster sind selbst zu bauen.

### Option B: react-grid-layout

- Vorteile: Raster, Größe ändern und Layout je Breakpoint sind fertig.
- Nachteile: Keine Bedienung per Tastatur; das Qualitätsziel wäre verfehlt.

### Option C: `@dnd-kit/react` 0.5

- Vorteile: die neue API von dnd-kit.
- Nachteile: 0.x-Version; neben dem UI SDK eine zweite Abhängigkeit ohne zugesagte Stabilität.

## Entscheidung

Option A (Entscheidung der Person in der Session, 2026-12-07): `@dnd-kit/core` 6 und
`@dnd-kit/sortable` 10.

## Folgen

- Spec 0008 baut das Raster und die Regeln für das Verschieben; Größe ändern ist dort eine
  eigene Entscheidung.
- Wisch-Aktionen in der Liste (Spec 0012) nutzen Pointer Events, nicht dnd-kit.

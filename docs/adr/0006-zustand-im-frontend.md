# 0006: Serverdaten in TanStack Query, Ansichtszustand in der URL, kein globaler Store

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Die Demo zeigt Optimistic Updates mit Rollback, Rückgängig, Paginierung über die API und
Filter, die ein Neuladen und das Teilen eines Links überstehen. A7.1 verlangt Serverdaten in
einem Query-Cache und globalen Zustand nur für das, was die ganze Anwendung braucht.

Lookups vom 2026-12-07 (npm-Registry): `@tanstack/react-query` 5.108.6 (Peer React 18 oder 19),
`@tanstack/react-virtual` 3.14.32, React Router 8.5.3.

## Optionen

### Option A: TanStack Query für Serverdaten, URL für Filter und Tabs, sonst lokaler Zustand

- Vorteile: Erfüllt A7.1 und A7.2 direkt. Optimistic Updates, Rollback und Invalidierung sind
  Funktionen der Bibliothek. Zustand in der URL ist teilbar und übersteht ein Neuladen.
- Nachteile: Kein zentraler Ort, an dem der ganze Zustand sichtbar ist.

### Option B: Globaler Store (Redux Toolkit mit RTK Query, oder Zustand)

- Vorteile: Ein Ort für allen Zustand, bekannte Werkzeuge.
- Nachteile: Mehr Code für dieselben Fälle; Zustand, der einer Komponente gehört, liegt dann
  global und widerspricht A7.1.

## Entscheidung

Option A. Serverdaten liegen in TanStack Query 5; ein Schreibzugriff invalidiert die Lesezugriffe,
die er ändert. Filter, Sortierung, Seite und Tabs stehen in der URL (React Router 8). Sprache und
Farbschema sind der einzige Zustand der ganzen Anwendung (Spec 0003). Lange Listen nutzen
`@tanstack/react-virtual` (Spec 0006).

## Folgen

- Kein Paket für einen globalen Store; ein späterer Bedarf braucht ein ADR (A1.7).
- `project-rules/frontend.md` nennt die Regeln für Query-Schlüssel und Invalidierung.

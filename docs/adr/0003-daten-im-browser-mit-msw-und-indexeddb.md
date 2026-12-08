# 0003: Daten im Browser mit MSW und IndexedDB, kein Server-Backend

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: T1.2 (echte Datenbank-Engine im Container), T3.5 (Form des Testdaten-Befehls)

## Kontext

Die Anwendung ist eine reine Demo (`docs/roadmap.md`): Sie zeigt Frontend-Probleme, läuft ohne
Konto und soll keine Kosten, keine Secrets und keine öffentliche Schreib-API haben. Das Frontend
soll trotzdem so gebaut sein wie gegen ein echtes Backend: HTTP-Aufrufe, Latenz, Fehler,
Paginierung über die API.

Lookups vom 2026-12-07 (npm-Registry): MSW 3.0.9 (Node ab 22.12), `idb` 8.0.4,
`fake-indexeddb` 6.2.9, `uuid` 14.0.3.

## Optionen

### Option A: MSW im Browser, auch im Production-Build; Daten in IndexedDB

- Vorteile: Nur statisches Hosting. Jeder Browser hat eigene Daten. Der Code des Frontends ist
  derselbe wie gegen ein echtes Backend. Die Mock-API kann Latenz, Fehler und Offline gezielt
  erzeugen (Netzwerk-Simulator, Specs 0005 und 0016), so sind Lade- und Fehlerzustände in der
  Demo sichtbar. Vorschau-Deploys und End-to-End-Tests brauchen keinen Dienst.
- Nachteile: Keine Daten über Geräte hinweg. Kein Nachweis von Backend-Arbeit. MSW ist für Tests
  gedacht; im Production-Build muss die Anwendung auf den Service Worker warten, bevor sie die
  erste Anfrage sendet.

### Option B: Fastify-API als Vercel Function mit libSQL bei Turso

- Vorteile: Echtes Backend, Daten über Geräte hinweg.
- Nachteile: Zwei Datenbanken, Tokens, Löschfrist mit Cron, Rate Limit, öffentliche Schreib-API;
  Latenz und Fehler sind zufällig und in der Demo nicht vorführbar.

### Option C: Zustand nur im Speicher des Frontends, keine API

- Vorteile: am wenigsten Code.
- Nachteile: Kein HTTP, kein Query-Cache gegen eine API, keine Netzwerkzustände; die Demo
  verliert ihren Zweck.

## Entscheidung

Option A (Entscheidung der Person in der Session, 2026-12-07). `packages/mock-api` hält die
MSW-Handler je Feature-Verzeichnis, den Zugriff auf IndexedDB über `idb` und später Beispieldaten
und Netzwerk-Simulator. Das Schema der IndexedDB hat eine Versionsnummer; jede Änderung ist ein
Upgrade-Schritt im Repository (A4.1). Ids sind UUIDv7 aus `uuid` (A4.2), Datensätze haben
`createdAt` und `updatedAt` (A4.3). Ein Handler öffnet höchstens eine IndexedDB-Transaktion
(A3.3). `apps/web` startet den Worker vor dem ersten Rendern.

Abweichungen von der Testing-Grundlage:

- T1.2: Es gibt keine Datenbank im Container. Tests der Mock-API und der Komponenten laufen in
  Vitest gegen dieselben Handler mit `fake-indexeddb`; die echte IndexedDB des Browsers prüfen die
  End-to-End-Tests in Playwright.
- T3.5: Die Daten liegen im Browser, ein Kommandozeilen-Befehl erreicht sie nicht. Der
  Testdaten-Befehl ist eine Funktion der Mock-API mit benannten Zuständen, die Vitest direkt und
  Playwright über eine Fixture aufruft (Spec 0005). Bis dahin gibt es nur den Zustand `fresh`:
  ein neuer Browser-Kontext mit leerer Datenbank.

## Folgen

- `apps/web/public/mockServiceWorker.js` ist eine von `msw init` erzeugte Datei und wird nicht
  von Hand geändert.
- `project-rules/backend.md` beschreibt die Mock-API; `project-rules/testing.md` nennt die
  Ebenen und die Zustände.
- Die Regeln A5 (Identität) und A6.4 (Logs je Anfrage) haben in diesem Projekt keinen
  Gegenstand; ADR 0004 nennt den Grund.
- Ein echtes Backend ersetzt später `packages/mock-api`; der Vertrag (ADR 0002) bleibt.

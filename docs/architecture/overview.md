# Systemübersicht

studio-cockpit ist eine Demo ohne Server-Backend (ADR 0003). Alles läuft im Browser; Vercel
liefert nur statische Dateien aus (ADR 0005).

## Kontext

| Akteur / System | Rolle | Schnittstelle |
|---|---|---|
| Besucher der Demo | öffnet die Anwendung im Browser, ohne Konto (ADR 0004) | HTTPS, statische Dateien |
| Entwickler | klont das Repository, startet die Anwendung lokal | `make dev`, `make check`, `make e2e` |
| Vercel | liefert den Production-Build aus, Vorschau je Pull Request | GitHub-Integration, `vercel.json` |
| GitHub Actions | führt die Gates aus | `.github/workflows/quality-gates.yml`, `.github/actions/setup/action.yml` |

Es gibt keine fremden Systeme zur Laufzeit. Keine Daten verlassen den Browser.

## Container

| Container | Technik | Verantwortung | Spricht mit |
|---|---|---|---|
| Anwendung (`apps/web`) | React 19, React Router 8, TanStack Query 5, i18next, Vite 8 | Bildschirme, Routen, Texte, HTTP-Client | Mock-API über `fetch` auf `/api/*` |
| Mock-API (`packages/mock-api`) | MSW 3 im Service Worker (`mockServiceWorker.js`), Handler im Hauptthread | beantwortet `/api/*`, im Dev-Server und im Production-Build | IndexedDB über `idb` |
| Datenbank | IndexedDB des Browsers, Datenbank `studio-cockpit`, Schema-Version 2 mit den Stores `meta`, `customers`, `orders`, `briefingDrafts`, `dashboardLayouts`, `notes`, `photos`, `photoContents` | Daten je Browser | – |
| Vertrag (`packages/schema`) | Zod 4 | Schemas und Typen der API (ADR 0002), Endpunkt-Katalog in `src/openapi.ts` | – |
| Erzeugter Vertrag (`contracts/api/openapi.yaml`) | OpenAPI 3.1.0, erzeugt mit `zod-openapi` und `yaml` durch `make contracts` (Spec 0002) | Vorlage für ein späteres echtes Backend; das Gate `make drift` hält die Datei aktuell | – |
| Statisches Hosting | Vercel | liefert `apps/web/dist` aus, Rewrite aller Pfade ohne Datei auf `index.html` | – |

Ablauf einer Anfrage: Ein Bildschirm liest über TanStack Query. `getJson`
(`apps/web/src/api/http.ts`) sendet `fetch`. Der Service Worker von MSW fängt die Anfrage ab, der
Handler des Features liest oder schreibt IndexedDB und antwortet. `getJson` prüft die Antwort
gegen das Schema aus `packages/schema`.

`apps/web/src/main.tsx` wartet auf den Start des Workers, bevor die Anwendung rendert. So trifft
keine Anfrage auf das Netz.

Die Steuerung der Demo läuft ohne `fetch`: `startDemo()` gibt das Objekt `Demo`
(`readNetworkSettings`, `updateNetworkSettings`, `reset`) zurück, `main.tsx` legt es mit
`DemoProvider` aus `apps/web/src/api/demoContext.tsx` um den Router, das Widget
„Netzwerk-Simulator“ liest es mit `useDemo()` (ADR 0012). So wirken Einstellungen und
Zurücksetzen auch bei Offline und Fehlerquote 100 %.

## Modulgrenzen

Abhängigkeitsrichtung der Pakete: `apps/web` → `packages/mock-api` → `packages/schema`.
`apps/web` nutzt `packages/schema` auch direkt. Kein Paket importiert `apps/web`.

| Modul | Inhalt | Nutzt |
|---|---|---|
| `apps/web/src/features/<feature>/` | Bildschirme, `route.tsx`, `messages/`, Tests eines Features | `ui`, `api`, `i18n`, `packages/schema`, aus `shell` nur den Typ `NavigationEntry` |
| `apps/web/src/features/dashboard/` | Dashboard: Raster, Dashboard-Layout je Geräteklasse, Widget-Registry (`widgetRegistry.ts`, ADR 0011), Rückweg-Karte `dashboard-fallback` mit dem Widget des Typs `NETWORK_SIMULATOR` unter dem Fehlerzustand (`FallbackWidget.tsx`, ADR 0012) | wie jedes Feature; Widgets nur über `import.meta.glob` in `widgetRegistry.ts` |
| `apps/web/src/features/widgets/<widget>/` | ein Widget des Dashboards: `widget.tsx` mit `widget` (`type`, `component` mit `React.lazy`), Inhalt, `messages/`, Tests | wie jedes Feature; nichts aus `dashboard` |
| `apps/web/src/app/` | Router, Bildschirm „Seite nicht gefunden“ | `shell`, Features nur über `import.meta.glob` |
| `apps/web/src/shell/` | App-Shell als Layout-Route: Navigation, Sprachauswahl, Auswahl des Farbschemas, Befehlspalette (`CommandPalette`, Einträge nur aus den Navigationseinträgen), Hilfe der Tastenkürzel, Region der Meldungen | `ui`, `i18n` |
| `apps/web/src/styles/` | CSS-Variablen in hellem und dunklem Farbschema (`light-dark()`), globale Regeln, Schicht `@layer ui-sdk`; einmal in `main.tsx` importiert | – |
| `apps/web/src/ui/` | Gemeinsame Bausteine (Button, Field, Dialog, Drawer, Menu, CommandDialog, ShortcutHelp, Tastenkürzel in `shortcuts.ts`, Meldung mit `showToast`, Skeleton, Leer- und Fehlerzustand) auf Basis des UI SDK (ADR 0007), `messages/` mit Namespace `ui` | `@ui-sdk/react`, `@ui-sdk/core` (nur hier), `i18n` |
| `apps/web/src/api/` | HTTP-Client mit Prüfung gegen das Schema; `id.ts` mit `createId(now, random)` für die Ids, die der Client erzeugt (UUIDv7, Spec 0010); `demoContext.tsx` mit `DemoProvider` und `useDemo()` für das Objekt `Demo` (ADR 0012) | `packages/schema`, aus `packages/mock-api` nur den Typ `Demo` |
| `apps/web/src/i18n/` | i18n-Instanz, Texte je Feature und je Modul (`app`, `shell`, `ui`) über `import.meta.glob` | – |
| `packages/mock-api/src/<feature>/` | `handlers.ts`, Datenzugriff und Tests eines Features | `db`, `platform`, `packages/schema` |
| `packages/mock-api/src/db/` | Schema der IndexedDB mit Versionsnummer (`SCHEMA_VERSION` 2), Upgrade-Schritte je Version | `packages/schema` (Typen) |
| `contracts/api/` | erzeugte OpenAPI-Datei, nie von Hand geändert | erzeugt aus `packages/schema/src/openapi.ts` |
| `packages/mock-api/src/platform/` | technischer Code ohne Fachbegriffe (Problem Details) | `packages/schema` |

Routen und Handler werden je Feature-Verzeichnis registriert: eine Datei `route.tsx` oder
`handlers.ts` genügt, keine zentrale Datei nennt ein Feature. `route.tsx` lädt die Bildschirme
über das Feld `lazy` des Route-Objekts: ein Route-Chunk je Bildschirm, nur Pfad, Navigation und
Icon liegen im initialen JavaScript (ADR 0013). Widgets werden ebenso registriert:
eine Datei `apps/web/src/features/widgets/<widget>/widget.tsx` genügt; die Widget-Registry des
Dashboards sammelt sie, keine andere Datei nennt ein Widget-Verzeichnis (ADR 0011). Die
Rückweg-Karte nennt nur den Typ `NETWORK_SIMULATOR` und holt das Widget aus der Registry
(ADR 0012). Ein Feature importiert
kein anderes Feature, außer dieser Registry. Details: `project-rules/frontend.md`, `project-rules/backend.md`.

Abweichungen von Grundregeln: T1.2 und T3.5 (ADR 0003).

## Querschnitt

- Authentifizierung und Autorisierung: keine; ein Nutzer je Browser (ADR 0004).
- Logging: keines; A6.4 hat keinen Gegenstand (ADR 0003).
- Fehlerbehandlung: Die Mock-API antwortet mit Problem Details nach RFC 9457 und `errorCode`
  (`packages/mock-api/src/platform/problem.ts`); die Anwendung macht daraus einen `ApiError`
  (`apps/web/src/api/http.ts`).
- Konfiguration: keine Umgebungsvariablen und keine Secrets; derselbe Build läuft in Vorschau
  und Production (ADR 0005).
- Texte: i18next, Dateien je Feature auf Deutsch und Englisch; Sprache aus dem Browser, Rückfall
  Deutsch (`apps/web/src/i18n/i18n.ts`).
- Versionen des Stacks: `stack` in `harness/config.yml`, `.nvmrc`, `package.json` (ADR 0001).

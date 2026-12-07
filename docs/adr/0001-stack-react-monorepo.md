# 0001: pnpm-Monorepo mit React, Vite und TypeScript

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

studio-cockpit ist eine Tech-Demo für Bewerbungen, die Frontend-Probleme zeigt
(`docs/roadmap.md`). Es gibt kein Server-Backend (ADR 0003). Das Repository braucht eine Stelle
für die Anwendung, eine für den Vertrag (ADR 0002) und eine für die Mock-API, damit Specs einer
Welle getrennte Bereiche ändern.

Lookups vom 2026-12-07:

| Produkt | Linie | Quelle | Stand |
|---|---|---|---|
| Node.js | 26 | `harness/scripts/stack-check.sh --latest nodejs` (endoflife.date) | LTS seit 2026-10-28, Support bis 2029-04-30, neueste Version 26.14.0 |
| React | 19 | `harness/scripts/stack-check.sh --latest react` | keine LTS-Linien, neueste Linie mit Support, neueste Version 19.3.1 |
| pnpm | 12 | `harness/scripts/stack-check.sh --latest pnpm` | keine LTS-Linien, neueste Linie, neueste Version 12.27.0 |
| ESLint | 10 | `harness/scripts/stack-check.sh --latest eslint` | einzige Linie mit Support, neueste Version 10.16.0 |
| Vite | 8 | npm-Registry (`npm view vite version`); endoflife.date führt Vite nicht | neueste Version 8.4.1 |
| TypeScript | 6.0 | npm-Registry | neueste Version 7.0.2; `typescript-eslint` 8.74.0 nennt `typescript >=4.8.4 <6.1.0` |
| React Router | 8 | npm-Registry | neueste Version 8.5.3 |
| Vitest | 5 | npm-Registry | neueste Version 5.1.2 |
| Playwright | 1.65 | npm-Registry (`@playwright/test`) | neueste Version 1.65.2 |
| Node.js auf Vercel | 26.x | vercel.com/docs/functions/runtimes/node-js/node-js-versions | 26.x ist verfügbar und Standard |

## Optionen

### Option A: pnpm-Monorepo mit `apps/web`, `packages/schema`, `packages/mock-api`

- Vorteile: Vertrag und Mock-API sind eigene Pakete mit eigener Abhängigkeitsrichtung
  (`web` → `mock-api` → `schema`); ein späteres echtes Backend ersetzt nur `mock-api`. Die
  Bereiche der Specs sind Verzeichnisse. Ein Lockfile, ein Dependabot-Eintrag.
- Nachteile: Workspace-Konfiguration für TypeScript, ESLint und Vitest über drei Pakete.

### Option B: Ein einzelnes Vite-Projekt

- Vorteile: weniger Konfiguration.
- Nachteile: Die Grenze zwischen Anwendung, Vertrag und Mock-API ist nur eine Konvention; nichts
  hindert die Mock-API daran, Code der Anwendung zu importieren.

### Option C: Next.js

- Vorteile: Routing und Rendering auf dem Server aus einer Hand.
- Nachteile: Ohne Server-Backend (ADR 0003) bleibt vom Framework nur der statische Export; die
  Demo soll Client-Probleme zeigen, kein Server-Rendering.

## Entscheidung

Option A. Node.js 26 (neueste LTS-Linie), pnpm 12, React 19, Vite 8, React Router 8, Vitest 5,
Playwright 1.65, ESLint 10 mit `typescript-eslint`, `eslint-plugin-react-hooks` und
`eslint-plugin-jsx-a11y`, Prettier. TypeScript 6.0 statt 7.0: `typescript-eslint` 8.74.0
unterstützt nur `<6.1.0` (Quelle: `npm view typescript-eslint peerDependencies`, 2026-12-07). Der
Wechsel auf TypeScript 7 folgt, sobald eine Version von `typescript-eslint` die Linie nennt.
`eslint-plugin-jsx-a11y` 6.10.2 nennt als Peer ESLint bis 9; das Planning Poker betreibt es mit
ESLint 10. Meldet das Plugin unter ESLint 10 einen Fehler, hält `implement` an.

Die Pakete werden als TypeScript-Quelltext verwendet (kein eigener Build je Paket); Vite und
Vitest lesen sie direkt.

## Folgen

- `stack` in `harness/config.yml`: `nodejs 26`, `react 19`. TypeScript, Vite und pnpm führt
  endoflife.date nicht oder sie sind kein Laufzeit-Produkt; ihre Linien stehen in
  `project-rules/frontend.md`.
- `.nvmrc`, `engines.node` und `packageManager` in `package.json` und
  `.github/actions/setup/action.yml` nennen dieselben Linien.
- `pnpm-workspace.yaml` setzt `minimumReleaseAge: 10080`, `blockExoticSubdeps: true` und
  `trustPolicy: no-downgrade` (`harness/quality-gates.md`). Eine Version, die jünger als sieben
  Tage ist, wird nicht installiert.
- Alle absehbaren Abhängigkeiten der Roadmap installiert Spec 0001; eine spätere neue
  Abhängigkeit läuft allein in ihrer Welle.

# 0005: Statisches Hosting auf Vercel über die GitHub-Integration

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Die Demo braucht eine öffentliche URL für Bewerbungen und eine Vorschau je Pull Request. Mit
ADR 0003 besteht die Auslieferung nur aus statischen Dateien. Das Vercel-Projekt ist seit
2026-12-07 mit dem Repository `Morten-Moeller/studio-cockpit` verbunden.

Lookup vom 2026-12-07 (vercel.com/docs): Node.js 26.x ist für Builds verfügbar und Standard;
`engines.node` in `package.json` wählt die Linie. Neue Projekte starten mit Vercel
Authentication für Vorschau-Deploys; die Person kann es im Projekt abschalten.

## Optionen

### Option A: Vercel Hobby, Deploy über die GitHub-Integration, Konfiguration in `vercel.json`

- Vorteile: Keine Secrets in der CI. Production-Deploy von `main`, Vorschau-URL je Pull Request.
  Build-Befehl, Ausgabeverzeichnis und Rewrite stehen im Repository.
- Nachteile: Der Deploy ist kein Pflicht-Check des Rulesets; ein fehlgeschlagener Build blockiert
  den Merge nicht.

### Option B: Deploy mit der Vercel-CLI in GitHub Actions

- Vorteile: Der Deploy wäre ein Schritt der CI.
- Nachteile: Drei Secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) und ein
  Workflow, den das Projekt pflegt.

### Option C: GitHub Pages

- Vorteile: Kein weiterer Dienst.
- Nachteile: Keine Vorschau je Pull Request; kein Rewrite für Routen einer Single-Page-App.

## Entscheidung

Option A. `vercel.json` in der Wurzel nennt den Build von `apps/web`, das Ausgabeverzeichnis
`apps/web/dist` und einen Rewrite aller Pfade ohne Datei auf `index.html`. Die Anwendung hat
keine Konfiguration je Umgebung, deshalb gilt A6.2 ohne weitere Maßnahme: derselbe Build läuft
in Vorschau und Production.

## Folgen

- Es gibt keine Umgebungsvariablen und keine Secrets bei Vercel.
- `verify` prüft die Vorschau-URL des Pull Requests, wenn ein Kriterium den Deploy nennt. Das
  setzt voraus, dass Vercel Authentication für Vorschau-Deploys abgeschaltet ist.
- Die Messung der Core Web Vitals (Spec 0013) läuft gegen den Production-Build.

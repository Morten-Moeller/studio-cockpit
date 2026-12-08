# 0009: Design-Tokens, App-Shell und Einstellungen im Browser

Status: accepted
Datum: 2026-12-08
Spec: docs/specs/0003-design-tokens-und-app-shell.md
Ersetzt Grundregeln: keine

## Kontext

Spec 0003 legt das Fundament für alle Ansichten: Design-Tokens in hellem und dunklem Farbschema
(A7.4), eine App-Shell mit Navigation, Sprachumschalter (Deutsch, Englisch) und Auswahl des
Farbschemas. Die Änderung hat die Stufe high, weil das Schlüsselwort „token“ aus „Design-Token“
den Eskalator auslöst (`harness/policies/risk.md`); nach `harness/policies/adr.md`, Bedingung 1,
braucht sie ein ADR. Drei Entscheidungen haben Alternativen und wirken auf jedes spätere Feature.

Bestehende Entscheidungen: ADR 0006 (Sprache und Farbschema sind der einzige Zustand der ganzen
Anwendung, kein globaler Store), ADR 0007 (CSS Modules mit CSS-Variablen, `@ui-sdk/core/web.css`
wird nicht verwendet), Spec 0001 (Routen je Feature-Verzeichnis über `import.meta.glob`, keine
zentrale Datei nennt ein Feature). Keine neue Abhängigkeit ist erlaubt (Spec 0003, Scope).

## Optionen

### Entscheidung 1: Form der Design-Tokens und des Dunkelmodus

#### Option 1A: CSS-Variablen auf `:root` mit `light-dark()` und `color-scheme`

- Vorteile: Eine Datei `tokens.css`, jedes Token nennt beide Werte nebeneinander. Das System-
  Farbschema folgt ohne JavaScript über `color-scheme: light dark`; Hell und Dunkel setzt ein
  Attribut `data-color-scheme` an `<html>`. Native Formularelemente übernehmen das Farbschema.
  Ein Test liest die Paare direkt und rechnet die Kontraste nach.
- Nachteile: `light-dark()` braucht aktuelle Browser (ab Chromium 123, Firefox 120, Safari 17.5);
  ältere Browser zeigen die Farben der Tokens nicht.

#### Option 1B: Zwei Blöcke mit Variablen je Farbschema (`[data-theme='dark']` und Medienabfrage)

- Vorteile: Läuft auch in älteren Browsern.
- Nachteile: Jeder Farbwert steht doppelt in getrennten Blöcken; System, Hell und Dunkel brauchen
  drei Selektoren mit dupliziertem Dunkel-Block. Fehler beim Pflegen eines Paars sind leichter.

#### Option 1C: Tokens in TypeScript (CSS-in-JS oder generiertes CSS)

- Vorteile: Typisierte Token-Namen.
- Nachteile: Neue Abhängigkeit oder ein Generator mit Drift-Gate; widerspricht ADR 0007 (CSS
  Modules) und dem Scope der Spec.

### Entscheidung 2: Wie ein Feature seinen Navigationseintrag meldet

#### Option 2A: Export `navigation: NavigationEntry` in `features/<feature>/route.tsx`

- Vorteile: Derselbe `import.meta.glob` wie für `route`; keine zentrale Datei nennt ein Feature
  (Spec 0001). Ein neues Feature bringt Route, Eintrag und Texte in seinem Verzeichnis mit.
- Nachteile: Features importieren den Typ `NavigationEntry` aus `apps/web/src/shell/`; das ist eine
  neue erlaubte Importrichtung, die `project-rules/frontend.md` nennen muss.

#### Option 2B: Zentrale Liste der Navigation in der Shell

- Vorteile: Reihenfolge und Einträge an einer Stelle sichtbar.
- Nachteile: Die Shell nennt jedes Feature beim Namen; widerspricht der Regel aus Spec 0001 und
  dem Test in `router.test.tsx`.

#### Option 2C: `handle` der Route von React Router

- Vorteile: Kein eigener Export, Daten hängen an der Route.
- Nachteile: `handle` ist untypisiert (`unknown`); die Shell müsste die Routen durchsuchen und
  prüfen. Ein Eintrag ohne Route ist nicht möglich.

### Entscheidung 3: Wo Sprache und Farbschema gespeichert werden

#### Option 3A: `localStorage` (`studio-cockpit.language`, `studio-cockpit.color-scheme`)

- Vorteile: Synchron lesbar vor dem ersten Rendern, kein Flackern von Sprache oder Farbschema.
  Unabhängig von der Mock-API; „Demo zurücksetzen“ (Spec 0005) lässt die Einstellungen stehen.
- Nachteile: Je Browser, nicht je Konto; es gibt kein Konto (ADR 0004).

#### Option 3B: Über die Mock-API in IndexedDB

- Vorteile: Ein Ort für alle Daten der Demo.
- Nachteile: Asynchron und erst nach dem Start des Service Workers lesbar; die Sprache des Hinweises
  „Browser nicht unterstützt“ hinge an einer API, die gerade nicht läuft. Ein Zurücksetzen der Demo
  würde die Einstellungen löschen.

#### Option 3C: Nur aus dem Browser ableiten, nichts speichern

- Vorteile: Kein Zustand.
- Nachteile: Die Wahl übersteht kein Neuladen; erfüllt die Spec nicht.

## Entscheidung

Option 1A, 2A und 3A (Freigabe der Spec 0003 und Beschluss der Person in der Session,
2026-12-08). Farben stehen nur in `apps/web/src/styles/tokens.css` als `light-dark()`-Paare; das
Farbschema wählt `data-color-scheme` an `<html>` über `color-scheme`. Ein Feature meldet seinen
Navigationseintrag mit `export const navigation` in `route.tsx`, `apps/web/src/app/router.tsx`
sammelt ihn mit demselben `import.meta.glob`. Sprache und Farbschema liegen in `localStorage`,
`main.tsx` wendet beide vor dem ersten Rendern an. Keine neue Abhängigkeit.

## Folgen

- `project-rules/frontend.md` nennt die Module `shell` und `styles`, die Importrichtung
  `features` → Typ `NavigationEntry` aus `shell`, die Schlüssel in `localStorage`, Farbwerte nur in
  `tokens.css` und die Formatfunktionen statt `Intl` im Feature.
- `apps/web/src/styles/tokens.test.ts` prüft die Kontraste nach WCAG 2.2 AA und dass kein anderes
  CSS Farbwerte enthält.
- Spec 0004 ersetzt die nativen Auswahlfelder der Shell bei Bedarf durch eigene Bausteine und
  trägt `shell` und `styles` in die Modultabelle von `docs/architecture/overview.md` ein.
- Ein Browser ohne `light-dark()` (vor Chromium 123, Firefox 120, Safari 17.5) zeigt die Seite
  ohne die Farben der Tokens; die Demo richtet sich an aktuelle Browser.

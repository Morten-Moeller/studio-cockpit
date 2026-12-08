# 0002: Zod-Schemas als einzige Quelle des Vertrags

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Frontend und Mock-API tauschen JSON über HTTP aus. A2.1 verlangt einen Vertrag in `contracts/`
oder einen aus dem Code erzeugten und eingecheckten Vertrag; Clients verwenden keine von Hand
geschriebenen Kopien der Typen. Ein späteres echtes Backend (README „Nächste Schritte“) braucht
eine Vorlage.

Lookups vom 2026-12-07 (npm-Registry): Zod 4.6.7; `zod-openapi` 6.0.3 mit Peer `zod ^4.0.0`.

## Optionen

### Option A: Zod-Schemas in `packages/schema`, OpenAPI daraus erzeugt

- Vorteile: Eine Quelle für Typen (`z.infer`), Validierung im Formular (Spec 0007), Validierung
  in der Mock-API und die OpenAPI-Datei. Das Gate `drift` hält die eingecheckte OpenAPI-Datei
  aktuell.
- Nachteile: Die OpenAPI-Datei ist ein abgeleitetes Dokument; ein Backend in einer anderen
  Sprache liest sie, nicht die Schemas.

### Option B: OpenAPI von Hand, TypeScript-Typen daraus erzeugt

- Vorteile: Der Vertrag ist sprachneutral die Quelle.
- Nachteile: Die Validierung im Formular und in der Mock-API braucht dann eine zweite
  Beschreibung derselben Regeln oder einen weiteren Generator.

## Entscheidung

Option A. `packages/schema` hält die Zod-Schemas (Zod 4). Frontend und Mock-API importieren
Schemas und abgeleitete Typen von dort. Spec 0002 erzeugt mit `zod-openapi` 6 die Datei
`contracts/api/openapi.yaml` über ein Make-Target und trägt es als `contracts_generate_target` in
`harness/config.yml` ein. Feldnamen, Enums, Zeiten und Geld folgen A2.2; Fehler folgen A2.3
(RFC 9457 mit `errorCode`).

## Folgen

- Kein Typ einer API-Antwort wird im Frontend von Hand geschrieben; `project-rules/frontend.md`
  nennt die Regel.
- Antworten der API werden im Frontend mit dem Schema geprüft, bevor sie in den Query-Cache
  gehen.
- `contracts/api/` und das Generator-Target entstehen in Spec 0002; bis dahin bleibt
  `contracts_generate_target` leer.

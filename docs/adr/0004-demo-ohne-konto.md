# 0004: Demo ohne Konto, Daten je Browser

Status: accepted
Datum: 2026-12-07
Spec: docs/specs/0001-grundgeruest.md
Ersetzt Grundregeln: keine

## Kontext

Besucher der Demo (Recruiter, Tech-Leads) sollen ohne Registrierung alles ausprobieren. Login
und Rechte sind Nicht-Ziele der Roadmap. Mit ADR 0003 liegen alle Daten in der IndexedDB des
Browsers.

## Optionen

### Option A: Kein Konto, keine Sitzung; Beispieldaten je Browser, „Demo zurücksetzen“

- Vorteile: Kein Cookie, keine Löschfrist, keine personenbezogenen Daten auf einem Server. Jeder
  Besucher hat eigene Daten, weil jeder Browser seine eigene Datenbank hat.
- Nachteile: Daten bleiben, bis der Besucher sie zurücksetzt oder die Browserdaten löscht.

### Option B: Anonyme Sitzung per Cookie auf einem Server

- Vorteile: Daten über Geräte hinweg möglich.
- Nachteile: Braucht ein Server-Backend, das ADR 0003 ausschließt.

## Entscheidung

Option A. Beim ersten Aufruf legt die Mock-API die Beispieldaten an (Spec 0005); „Demo
zurücksetzen“ in der Karte „Netzwerk-Simulator“ (Spec 0016) stellt den Anfangszustand her. Die
Demo enthält nur erfundene Daten.

## Folgen

- Die Regeln A5.1 bis A5.3 (Identität, Eigentum) und A2.5 haben keinen Gegenstand: Es gibt
  einen Nutzer je Browser und keine fremden Ressourcen.
- Keine Daten verlassen den Browser; das README nennt das.
- Eine spätere Spec, die ein Konto einführt, ersetzt dieses ADR.

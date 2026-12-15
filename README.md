# singularity

Notizbuch für **Überstunden und ausgefallene Pausen**: Abweichungen vom Dienstplan festhalten, die Minuten ausrechnen lassen und später im Zeiterfassungssystem des Arbeitgebers nachtragen. Geplant als installierbare Web-App (PWA), die offline funktioniert und alle Daten auf dem Gerät behält.

## Dokumente

- [Fokus (v0.3, gültig)](docs/FOKUS.md): vereinfachter Umfang, Dienstplan, Rechenregeln, Stand
- [Spezialisierung (v0.2)](docs/SPEZIALISIERUNG.md): Ausbauoptionen (Schichtdienst, Urlaub, Überstunden-Beweis)
- [Konzept (v0.1)](docs/KONZEPT.md): Grundlagen, Arbeitszeitgesetz, Datenmodell, Architektur

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm test           # Tests der Rechenlogik
npm run typecheck  # TypeScript-Prüfung
npm run demo       # Beispielwoche ausgeben
npm run build      # App als eine HTML-Datei: apps/web/dist/index.html
npm run e2e        # Rauchtest im Browser (nach dem Build)
```

- [`packages/core`](packages/core): Rechenlogik (Überstunden, Pausen, Hinweise nach ArbZG)
- [`apps/web`](apps/web): App-Oberfläche (React), wird als private Seite in Claude veröffentlicht

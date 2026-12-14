# Arbeitszeit-App – Konzept

> **Status:** Entwurf v0.1 · **Stand:** 14.12.2026
> **Phase:** Generisches Konzept. Die Spezialisierung steht in [SPEZIALISIERUNG.md](SPEZIALISIERUNG.md) (v0.2).

---

## 1. Ziel und Leitprinzipien

Eine App, mit der **Arbeitszeit, Pausen und Überstunden** lückenlos, nachvollziehbar und rechtskonform dokumentiert werden. Im Alltag soll das wenig Aufwand machen (ein Tipp zum Ein- und Ausstempeln), am Monatsende sollen belastbare Auswertungen herauskommen (Monatsnachweis, Überstundenkonto).

**Leitprinzipien**

1. **Erfassen in Sekunden:** Stempeln mit einem Tipp, Nachtragen ohne lange Formulare.
2. **Nachvollziehbar statt manipulierbar:** Jede Änderung wird protokolliert (wer, wann, was, warum).
3. **Regeln sichtbar machen:** Pausen, Höchstarbeitszeit und Ruhezeit werden live geprüft. Die App gibt Hinweise und verbietet nichts.
4. **Rechnen ist Fachlogik:** Alle Berechnungen liegen in einem getesteten Kern, der nicht von der Oberfläche abhängt.
5. **Offline-first und datensparsam:** Die App funktioniert ohne Netz und speichert nur, was nötig ist.

**Bewusst nicht enthalten (Non-Goals)**

- keine Lohnabrechnung (höchstens ein Export dafür)
- keine Überwachung: kein GPS-Tracking, keine Screenshots, keine Aktivitätsmessung
- keine Projekt- oder Kundenabrechnung im MVP

---

## 2. Zielgruppen (vor der Spezialisierung)

| Persona | Kernbedürfnis | Konsequenz für die App |
|---|---|---|
| **A: Arbeitnehmer:in, Selbstnachweis** | Eigene Überstunden belegen, Überblick über das Zeitkonto | Single-User, Daten lokal, PDF/CSV-Export, Feld „angeordnet von“ |
| **B: Arbeitgeber / Teamleitung (KMU)** | Erfassungspflicht erfüllen, Zeiten freigeben, Überblick über das Team | Mehrere Nutzer, Rollen, Server mit Sync, Freigabe-Workflow |
| **C: Schicht- oder Branchenbetrieb** (Pflege, Gastro, Bau, Logistik) | Schichtmodelle, Nacht- und Sonntagsarbeit, Zuschläge, Aufzeichnung nach MiLoG | Schichtplan, Zuschlagsregeln, 7-Tage-Frist |
| **D: Minijob / Teilzeit** | Einfache Aufzeichnung nach § 17 MiLoG | Minimale Oberfläche, Fristwarnung, Monatsliste zum Unterschreiben |

Die Spezialisierung legt fest, welche Persona primär bedient wird. Der fachliche Kern ist für alle gleich.

---

## 3. Begriffe

| Begriff | Definition in der App |
|---|---|
| **Anwesenheit (brutto)** | Zeit vom ersten Kommen bis zum letzten Gehen eines Arbeitstags |
| **Arbeitszeit (netto)** | Anwesenheit abzüglich aller Pausen (§ 2 Abs. 1 ArbZG: „ohne die Ruhepausen“) |
| **Ruhepause** | Unterbrechung von **mindestens 15 Minuten**. Nur sie zählt für die Pausenpflicht nach § 4 ArbZG. |
| **Kurzunterbrechung** | Pause unter 15 Minuten. Sie wird erfasst, erfüllt aber nicht die Pausenpflicht. |
| **Sollarbeitszeit** | Vertraglich geschuldete Arbeitszeit des Tages laut Arbeitszeitmodell |
| **Tagessaldo** | Ist − Soll (Ist enthält Gutschriften, z. B. für Urlaub) |
| **Überstunden** | Arbeit über die *vertragliche* Arbeitszeit hinaus (positiver Saldo) |
| **Mehrarbeit** | Arbeit über die *gesetzliche* Höchstarbeitszeit hinaus (über 8 h je Werktag nach ArbZG) |
| **Zeitkonto** | Laufende Summe aller Salden plus Buchungen (Auszahlung, Kappung, Korrektur) |
| **Arbeitstag** | Ein Zeitabschnitt gehört zu dem Tag, an dem er **beginnt**. Nachtschichten zählen also zum Starttag. |

---

## 4. Funktionsumfang

### 4.1 MVP (Muss)

| ID | Funktion | Beschreibung |
|---|---|---|
| F1 | **Stempeluhr** | Kommen, Pause, Weiter, Gehen. Laufender Timer, mehrere Arbeitsblöcke pro Tag möglich. |
| F2 | **Nachtragen und Korrigieren** | Abschnitte anlegen, ändern, löschen. Bei Änderungen an gestempelten Zeiten fragt die App nach einem Grund. Alles landet im Änderungsprotokoll. |
| F3 | **Pausenprüfung** | Live-Prüfung nach § 4 ArbZG mit Vorwarnung („In 15 min sind 6 h ohne Pause erreicht“). Optional: gesetzliche Pausenkorrektur (siehe 5.2). |
| F4 | **Arbeitszeitmodell** | Wochenstunden und Verteilung auf Wochentage, versioniert mit „gültig ab“ (z. B. Wechsel auf Teilzeit). |
| F5 | **Überstundenkonto** | Tages-, Wochen- und Monatssaldo, Kontostand, Startsaldo, manuelle Buchungen (Auszahlung, Korrektur). |
| F6 | **Regelprüfung** | Höchstarbeitszeit, Ruhezeit und Pausen. Verstöße werden markiert und bleiben dokumentiert. |
| F7 | **Feiertage** | Gesetzliche Feiertage je Bundesland, lokal berechnet. Das Soll ist an diesen Tagen 0. |
| F8 | **Monatsbericht** | PDF zum Unterschreiben und CSV-Export mit allen Abschnitten, Salden und Hinweisen. |
| F9 | **Datensicherung** | Export und Import der gesamten Daten als Datei (JSON). |

### 4.2 Ausbau (Soll)

| ID | Funktion | Beschreibung |
|---|---|---|
| F10 | **Abwesenheiten** | Urlaub, Krankheit, Überstundenabbau, Sonderurlaub, Fortbildung, auch halbe Tage. Urlaubskonto mit Resturlaub. |
| F11 | **Erinnerungen** | „Noch eingestempelt?“, „Pause fällig“, „Gestern nicht erfasst“ |
| F12 | **Monatsabschluss** | Ein abgeschlossener Monat ist gesperrt. Änderungen danach nur über Wiedereröffnen, mit Protokoll. |
| F13 | **Überstunden-Begründung** | Wer hat die Überstunden angeordnet, warum waren sie nötig? Für Persona A wichtig, weil die Darlegungslast im Streitfall beim Arbeitnehmer liegt (BAG, 04.05.2022, 5 AZR 359/21). |
| F14 | **Statistiken** | Verlauf des Zeitkontos, Durchschnitt pro Tag und Woche, Ausgleichszeitraum nach § 3 ArbZG |

### 4.3 Später, je nach Spezialisierung (Kann)

- Mehrbenutzerbetrieb mit Rollen (Mitarbeiter, Teamleitung, Admin) und Freigabe-Workflow
- Schichtplanung, Zuschläge für Nacht-, Sonn- und Feiertagsarbeit
- Projekt- oder Tätigkeitszuordnung
- Export für die Lohnbuchhaltung (z. B. DATEV-Format)
- Terminal-Modus (Tablet am Eingang, NFC/QR)
- Native Funktionen wie Widgets, Geofencing-Erinnerung (nur Erinnerung, kein Tracking)

---

## 5. Fachlogik und Berechnung

### 5.1 Tagesberechnung

```
anwesenheit   = letztesEnde − ersterBeginn
pausen        = Summe aller Pausenabschnitte (inkl. Lücken zwischen Arbeitsblöcken)
netto         = Summe aller Arbeitsabschnitte
soll          = Soll laut Arbeitszeitmodell (0 an Feiertagen und freien Tagen)
gutschrift    = Soll-Gutschrift bei Urlaub, Krankheit usw. (siehe 5.5)
ist           = netto − pausenkorrektur + gutschrift
tagessaldo    = ist − soll
```

Alle Dauern werden in **ganzen Minuten** gerechnet (Integer, keine Kommazahlen). Zeitpunkte werden sekundengenau gespeichert. Gerundet wird standardmäßig **nicht**. Falls eine Rundung gewünscht ist, darf sie nicht zu Lasten der Arbeitnehmer gehen.

### 5.2 Pausenprüfung (§ 4 ArbZG)

**Regeln**

- netto **über 6 h bis 9 h**: mindestens **30 min** Ruhepause
- netto **über 9 h**: mindestens **45 min** Ruhepause
- Nur Pausenblöcke von **mindestens 15 min** zählen.
- Niemand darf **länger als 6 h am Stück** ohne Ruhepause arbeiten.

**Gesetzliche Pausenkorrektur (optional)**

Fehlt Pause, kann die App die fehlende Zeit von der Arbeitszeit abziehen. Abgezogen wird nur so viel, wie nötig ist. Formal: Gesucht ist der **kleinste Abzug `d`**, für den gilt:

```
pflicht(netto − d) ≤ anrechenbarePausen + d

pflicht(n) = 45, wenn n > 9:00
             30, wenn n > 6:00
              0, sonst
```

Beispiele:

| netto | anrechenbare Pause | Abzug | netto nach Korrektur |
|---|---|---|---|
| 6:10 | 0 | 10 min | 6:00 (keine Pausenpflicht mehr) |
| 7:00 | 0 | 30 min | 6:30 |
| 9:10 | 30 | 10 min | 9:00 |
| 9:20 | 30 | 15 min | 9:05 |

**Wichtig:**

- Die Korrektur ändert nur die **Berechnung**. Der Verstoß bleibt als Hinweis dokumentiert.
- Ob die Korrektur standardmäßig aktiv ist, hängt von der Persona ab. Für den **Selbstnachweis (A) ist sie aus**, denn tatsächlich geleistete Arbeit soll nicht kleingerechnet werden. In Arbeitgeber-Szenarien (B, C) ist sie üblich.
- Option: Kurzunterbrechungen unter 15 min auf die Auffüllung anrechnen (Standard: ja).

### 5.3 Weitere Regelprüfungen

| Regel | Grenze | Quelle | Prüfzeitraum | Schwere |
|---|---|---|---|---|
| Tageshöchstarbeitszeit | 8 h, verlängerbar auf 10 h | § 3 ArbZG | Arbeitstag | über 8 h: Info, über 10 h: Verstoß |
| Ausgleichszeitraum | im Schnitt 8 h je Werktag in 6 Monaten oder 24 Wochen | § 3 S. 2 ArbZG | rollierend | Warnung |
| Wochenhöchstarbeitszeit (abgeleitet) | 48 h (6 Werktage × 8 h), höchstens 60 h | § 3 ArbZG | Woche | Warnung |
| Ruhezeit | 11 h ohne Unterbrechung | § 5 ArbZG | zwischen zwei Arbeitstagen | Verstoß |
| Sonn- und Feiertagsarbeit | grundsätzlich verboten, Ausnahmen nach § 10; 15 freie Sonntage pro Jahr; Ersatzruhetag | §§ 9–11 ArbZG | Tag / Jahr | Info |
| Nachtarbeit | Nachtzeit 23–6 Uhr; mehr als 2 h Nachtzeit gilt als Nachtarbeit | § 2 Abs. 3–4, § 6 ArbZG | Arbeitstag | Info |
| Aufzeichnungsfrist | spätestens 7 Tage nach dem Arbeitstag | § 17 MiLoG | Tag | Warnung |

**Regelsätze statt fest einprogrammierter Werte:** Tarifverträge und Betriebsvereinbarungen dürfen abweichen (§ 7 ArbZG). Für Jugendliche (JArbSchG: 30 min Pause ab 4,5 h, 60 min ab 6 h, höchstens 8 h am Tag und 40 h pro Woche) und für Schwangere und Stillende (MuSchG) gelten eigene Regeln. Deshalb liegen alle Grenzwerte in **versionierten, austauschbaren Regelsätzen**. Der Standard ist „ArbZG Erwachsene“.

### 5.4 Überstunden und Zeitkonto

Das Zeitkonto ist ein **Buchungsjournal** (Ledger). Der Kontostand wird immer aus den Buchungen berechnet und nie direkt überschrieben.

```
kontostand(datum) = startsaldo
                  + Σ tagessaldo (bis datum)
                  + Σ manuelle Buchungen (Auszahlung −, Korrektur ±, Kappung −)
```

| Buchungsart | Wirkung | Beispiel |
|---|---|---|
| Tagessaldo | automatisch, täglich | +0:42 |
| Startsaldo | einmalig beim Start | Übertrag aus dem alten System: +12:30 |
| Auszahlung | verringert das Konto | 10 h ausgezahlt mit dem Dezembergehalt |
| Freizeitausgleich | entsteht über die Abwesenheit „Überstundenabbau“ (Ist 0, Soll bleibt) | Gleittag: −8:00 |
| Kappung | automatisch laut Regel, sichtbar gebucht | über +40 h verfällt der Rest am Monatsende |
| Pauschale Abgeltung | monatlicher Freibetrag | „bis 10 h/Monat mit dem Gehalt abgegolten“ |
| Korrektur | manuell, mit Begründung | Fehlbuchung aus dem März |

**Ampelkonto (optional):** Grün bis ±20 h, gelb bis ±40 h, rot darüber. Die Grenzen sind konfigurierbar.

**Vertrauensarbeitszeit:** Es gibt kein Konto, aber die Erfassung ist trotzdem möglich und ggf. Pflicht. Die Regelprüfung bleibt aktiv.

### 5.5 Abwesenheiten und Feiertage

| Typ | Soll | Ist (Gutschrift) | Saldo-Wirkung |
|---|---|---|---|
| Feiertag | 0 | 0 | ±0 |
| Urlaub | Soll | = Soll | ±0, verbraucht Urlaubstag |
| Krankheit | Soll | = Soll | ±0 |
| Überstundenabbau / Gleittag | Soll | 0 | −Soll |
| Fortbildung / Dienstreise | Soll | = Soll oder tatsächliche Zeit | konfigurierbar |
| Halber Urlaubstag | Soll | Soll ÷ 2 + gearbeitete Zeit | Ist − Soll |

**Feiertage** werden lokal je Bundesland berechnet, auch die von Ostern abhängigen (Karfreitag bis Fronleichnam). Regionale Sonderfälle (z. B. Augsburger Friedensfest, Fronleichnam in Teilen Sachsens und Thüringens, Mariä Himmelfahrt in Teilen Bayerns) gibt es als Option. Für 24.12. und 31.12. ist ein halber Tag einstellbar, falls Vertrag oder Tarif das vorsehen.

### 5.6 Sonderfälle

| Fall | Lösung |
|---|---|
| **Schicht über Mitternacht** | Der Abschnitt gehört zum Starttag. Die Höchstarbeitszeit wird im 24-h-Fenster ab Arbeitsbeginn geprüft. |
| **Sommer- und Winterzeit** | Zeitpunkte werden in UTC gespeichert, zusammen mit der IANA-Zeitzone (`Europe/Berlin`). Dauern sind echte Zeitdifferenzen: Eine Nachtschicht von 22 bis 6 Uhr dauert in der Umstellungsnacht real 7 h oder 9 h. |
| **Vergessen auszustempeln** | Erinnerung nach X Stunden. Offene Abschnitte über 12 h werden markiert und müssen korrigiert werden. Es gibt kein automatisches Ausstempeln ohne Bestätigung. |
| **Mehrere Blöcke pro Tag** | Lücken zwischen Blöcken zählen als Pause und werden auf die Pausenpflicht angerechnet, wenn sie mindestens 15 min lang sind. |
| **Überlappende Abschnitte** | Werden beim Speichern abgewiesen, mit klarer Fehlermeldung. |
| **Wechsel des Arbeitszeitmodells** | Versionierung mit `gültigAb`. Vergangene Tage behalten ihr altes Soll. |
| **Falsch gestellte Geräteuhr** | Plausibilitätsprüfung: Zeitpunkte in der Zukunft werden abgewiesen. |

### 5.7 Rechenbeispiel

Grundlage: Vollzeit, 40 h/Woche, Mo–Fr je 8:00 h. Die gesetzliche Pausenkorrektur ist **aktiv**.

| Tag | Erfasst | Anwesenheit | Pausen | Netto | Soll | Saldo | Hinweise |
|---|---|---|---|---|---|---|---|
| Mo | 07:58–12:05, 12:35–17:10 | 9:12 | 0:30 | 8:42 | 8:00 | **+0:42** | – |
| Di | 08:00–14:10 durchgehend | 6:10 | 0:00 | 6:10 → **6:00** | 8:00 | **−2:00** | ⚠ Pause fehlt, mehr als 6 h am Stück (§ 4). Korrektur −10 min. |
| Mi | 10:00–15:00, 15:45–21:30 | 11:30 | 0:45 | 10:45 | 8:00 | **+2:45** | ⚠ über 10 h (§ 3) |
| Do | 07:00–12:00, 12:30–16:00 | 9:00 | 0:30 | 8:30 | 8:00 | **+0:30** | ⚠ Ruhezeit nur 9:30 h seit Mi 21:30 (§ 5) |
| Fr | Urlaub | – | – | (8:00 Gutschrift) | 8:00 | **±0:00** | – |
| **Woche** | | | | **41:57** | **40:00** | **+1:57** | |

Ohne Pausenkorrektur wäre der Dienstag −1:50 und die Woche +2:07.

---

## 6. Datenmodell

```mermaid
erDiagram
    PERSON ||--o{ ARBEITSZEITMODELL : "hat (versioniert)"
    PERSON ||--o{ ZEITABSCHNITT : erfasst
    PERSON ||--o{ ABWESENHEIT : hat
    PERSON ||--o{ KONTOBUCHUNG : "Zeitkonto"
    PERSON ||--o{ REGELHINWEIS : erhaelt
    ARBEITSZEITMODELL }o--|| REGELSATZ : verwendet
    ZEITABSCHNITT ||--o{ AENDERUNGSPROTOKOLL : "wird protokolliert"
    ABWESENHEIT ||--o{ AENDERUNGSPROTOKOLL : "wird protokolliert"
```

| Entität | Wichtige Felder |
|---|---|
| **Person** | `id`, `name`, `bundesland`, `zeitzone`, `eintrittsdatum`, `regelsatzId` |
| **Arbeitszeitmodell** | `id`, `personId`, `gueltigAb`, `wochenstunden`, `sollProWochentag[7]`, `urlaubstageProJahr`, `kontoRegeln` (Ampel, Kappung, Freibetrag) |
| **Regelsatz** | `id`, `name` (z. B. „ArbZG Erwachsene“), `version`, `pausenstufen[]`, `maxTag`, `ruhezeit`, `maxBlockOhnePause`, … |
| **Zeitabschnitt** | `id`, `personId`, `beginn` (UTC), `ende` (UTC oder `null`, solange er läuft), `art` (`ARBEIT` / `PAUSE`), `quelle` (`STEMPEL` / `NACHTRAG` / `IMPORT`), `notiz`, `angeordnetVon?` |
| **Abwesenheit** | `id`, `personId`, `typ`, `von`, `bis`, `halberTag`, `notiz` |
| **Kontobuchung** | `id`, `personId`, `datum`, `minuten` (±), `art` (`START` / `AUSZAHLUNG` / `KAPPUNG` / `KORREKTUR`), `begruendung` |
| **Änderungsprotokoll** | `id`, `entitaet`, `entitaetId`, `aktion`, `vorher`, `nachher`, `zeitpunkt`, `akteur`, `grund` (nur anfügen, nie ändern) |
| **Regelhinweis** | wird berechnet, nicht gespeichert: `datum`, `regel`, `schwere`, `text` |

**Abgeleitete Werte** (Tagessaldo, Kontostand, Hinweise) werden nicht gespeichert, sondern aus den Rohdaten berechnet. Höchstens als Cache. So gibt es nur eine Quelle der Wahrheit.

**Stempeluhr als Zustandsautomat**

```mermaid
stateDiagram-v2
    [*] --> Feierabend
    Feierabend --> Arbeit: Kommen
    Arbeit --> Pause: Pause starten
    Pause --> Arbeit: Pause beenden
    Arbeit --> Feierabend: Gehen
    Pause --> Feierabend: Gehen
```

---

## 7. Bedienkonzept (Screens)

1. **Heute (Startseite):** großer Stempel-Button, laufender Timer, Netto heute, Pause, Restzeit bis zum Soll, Kontostand, nächster Regelhinweis
2. **Woche / Kalender:** Tagesliste mit Ist, Soll und Saldo, farbige Markierung bei Hinweisen, Wischen zum Wechseln der Woche
3. **Tag bearbeiten:** Zeitstrahl der Abschnitte, Abschnitte hinzufügen und ändern, Grund für Änderungen
4. **Zeitkonto:** Kontostand, Verlaufsdiagramm, Buchungsliste, Buchung hinzufügen
5. **Abwesenheiten:** Urlaub und Krankheit eintragen, Resturlaub
6. **Berichte:** Monatsbericht als PDF oder CSV, Zeitraum wählen
7. **Einstellungen:** Arbeitszeitmodell, Bundesland, Regelsatz, Pausenkorrektur, Erinnerungen, Datensicherung

**Skizze „Heute“**

```
+-------------------------------+
|  Mo, 14. Dez         [Arbeit] |
|                               |
|            4:12 h             |
|      eingestempelt 07:58      |
|                               |
|   [  Pause  ]   [  Gehen  ]   |
|                               |
|  Netto heute    4:12 / 8:00   |
|  Pause          0:00 (30 min) |
|  Zeitkonto      +12:35 h      |
|                               |
|  (i) Pause bis spätestens     |
|      13:58 (6 h am Stück)     |
+-------------------------------+
```

---

## 8. Rechtlicher Rahmen (Deutschland)

> Dieser Abschnitt ist eine fachliche Grundlage für das Produkt und **keine Rechtsberatung**.

| Thema | Inhalt | Folge für die App |
|---|---|---|
| **Erfassungspflicht** | EuGH, 14.05.2019 (C‑55/18): Die Mitgliedstaaten müssen ein System zur Zeiterfassung vorschreiben. BAG, 13.09.2022 (1 ABR 22/21): Arbeitgeber müssen Beginn, Ende und Dauer der Arbeitszeit erfassen (§ 3 Abs. 2 Nr. 1 ArbSchG). | Beginn, Ende und Dauer jedes Abschnitts werden erfasst. |
| **ArbZG** | Höchstarbeitszeit, Pausen, Ruhezeit, Sonntagsruhe (§§ 3–5, 9–11) | Regelprüfung (5.2, 5.3) |
| **Aufbewahrung** | mindestens 2 Jahre (§ 16 Abs. 2 ArbZG, § 17 MiLoG) | Löschung frühestens nach Ablauf, Aufbewahrungsfrist einstellbar |
| **MiLoG § 17** | Minijobs und Branchen nach § 2a SchwarzArbG (z. B. Bau, Gastronomie, Logistik, Gebäudereinigung): Aufzeichnung spätestens am 7. Tag nach dem Arbeitstag | Fristwarnung (Regelsatz „MiLoG“) |
| **Überstunden vor Gericht** | Arbeitnehmer müssen geleistete Überstunden **und** deren Anordnung oder Duldung darlegen (BAG, 04.05.2022, 5 AZR 359/21). | Feld „angeordnet von“, Notizen, unveränderliches Protokoll |
| **Mitbestimmung** | Ein elektronisches Erfassungssystem ist mitbestimmungspflichtig (§ 87 Abs. 1 Nr. 6 BetrVG). Das gilt für das „Wie“, nicht für das „Ob“. | Für Persona B: Konfiguration dokumentierbar, keine Leistungs- oder Verhaltenskontrolle |
| **Geplante ArbZG-Reform** | Eine gesetzliche Pflicht zur elektronischen Erfassung und eine wöchentliche statt tägliche Höchstarbeitszeit sind politisch angekündigt bzw. in Arbeit. | **Vor der Umsetzung den aktuellen Gesetzesstand prüfen.** Das Design mit austauschbaren Regelsätzen fängt Änderungen ab. |

---

## 9. Datenschutz und Sicherheit

- **Datensparsamkeit:** nur Zeiten, Abwesenheitsart und Notizen. Keine Standortdaten, keine Gesundheitsdiagnosen (bei Krankheit nur „krank“).
- **Lokal zuerst:** Im Single-User-Betrieb bleiben alle Daten auf dem Gerät. Es gibt keinen Server und keinen Auftragsverarbeiter.
- **Im Mehrbenutzerbetrieb (B/C):** Rechtsgrundlage ist Art. 6 Abs. 1 lit. b/c DSGVO. Dazu kommen Rollen- und Rechtekonzept (Mitarbeiter sehen nur eigene Daten), Hosting in der EU, Verschlüsselung bei Übertragung und Speicherung, Löschkonzept nach Ablauf der Aufbewahrungsfrist, Auskunft per Export (Art. 15 DSGVO).
- **Integrität:** Das Änderungsprotokoll ist nur fortschreibbar. Optional lässt sich eine Hash-Kette über die Protokolleinträge bilden, damit nachträgliche Manipulation erkennbar wird.
- **Gerätesperre:** optional eine PIN oder biometrische Entsperrung für die App.

---

## 10. Technische Architektur

### 10.1 Empfehlung

**Progressive Web App (PWA), offline-first, TypeScript.** Die Fachlogik steckt in einem eigenen Paket.

```
singularity/
├── packages/
│   └── core/          Fachlogik: Berechnung, Regelsätze, Feiertage, Zeitkonto
│                      reines TypeScript, ohne UI- und Speicher-Abhängigkeiten
├── apps/
│   └── web/           PWA (React + Vite), installierbar auf Smartphone und Desktop
│                      Speicherung lokal in IndexedDB (z. B. Dexie)
└── docs/              Konzept, Architekturentscheidungen (ADRs)

später, falls Persona B/C:
├── apps/server/       API + Sync (z. B. Node/Fastify + PostgreSQL)
```

**Warum so?**

- **Ein Code für Handy und Desktop.** Installierbar, offline nutzbar, kein App Store nötig.
- **Der Kern ist unabhängig.** Dieselbe Rechenlogik kann später in einer nativen App (z. B. Capacitor oder React Native) oder auf einem Server laufen.
- **Gut testbar.** Die rechtlichen Beispiele werden direkt zu Unit-Tests.

### 10.2 Alternativen

| Option | Vorteile | Nachteile | Sinnvoll, wenn … |
|---|---|---|---|
| **PWA** (Empfehlung) | ein Code, sofort nutzbar, offline | eingeschränkte Push-Mitteilungen auf iOS (nur installierte PWA), kein Geofencing, keine Widgets | Persona A oder D, schneller Start |
| **PWA + Capacitor** | wie PWA plus App Stores, native Mitteilungen, Widgets | Pflege für die App Stores | Erinnerungen sind kritisch |
| **Native (Flutter / React Native)** | beste Integration ins System (NFC, Widgets) | höherer Aufwand | Terminal-, NFC- oder Branchen-App (C) |
| **Web-App + Server (SaaS)** | zentrale Daten, Team-Funktionen | Betrieb, Datenschutz, Kosten | Persona B |

### 10.3 Technische Eckpunkte

- **Zeit:** UTC-Zeitpunkte plus IANA-Zeitzone, eine Bibliothek mit Zeitzonen-Unterstützung (z. B. Temporal-API mit Polyfill). Dauern als Integer in Minuten.
- **Persistenz:** über ein Repository-Interface, damit sich IndexedDB später durch eine Sync-Lösung ersetzen lässt.
- **Validierung:** Schemas (z. B. Zod) für gespeicherte Daten und für Import und Export.
- **Versionierte Datenmigrationen** von Anfang an.

---

## 11. Qualitätssicherung

- **Unit-Tests für den Kern** (z. B. Vitest), tabellengetrieben aus den Beispielen in 5.2 und 5.7. Abdeckungsziel für `core`: mindestens 95 %.
- **Property-Based Tests** (z. B. fast-check) für Invarianten:
  - netto ≤ anwesenheit
  - Kontostand = Summe der Buchungen
  - Pausenkorrektur ≥ 0 und minimal
  - Ergebnis unabhängig von der Reihenfolge der Eingaben
- **Zeitumstellung:** eigene Tests für die letzten Sonntage im März und Oktober
- **Feiertage:** Tests gegen bekannte Daten mehrerer Jahre und aller 16 Bundesländer
- **E2E-Tests** (Playwright) für den Ablauf Stempeln, Pause, Gehen, Bericht
- **Barrierefreiheit:** WCAG 2.2 AA, große Touch-Ziele, Bedienung per Tastatur

---

## 12. Roadmap

| Phase | Inhalt | Ergebnis |
|---|---|---|
| **0: Konzept** | dieses Dokument | ✅ |
| **1: Spezialisierung** | Zielgruppe, Plattform, Regelsätze, Arbeitszeitmodelle und Zusatzfunktionen festlegen | ✅ [SPEZIALISIERUNG.md](SPEZIALISIERUNG.md) |
| **2: Kern** | `packages/core`: Tagesberechnung, Pausenprüfung und -korrektur, Regelprüfung, Zeitkonto, Feiertage, mit Tests | getestete Bibliothek |
| **3: MVP-App** | PWA mit F1 bis F9 | nutzbare App im Alltag |
| **4: Ausbau** | F10 bis F14 (Abwesenheiten, Erinnerungen, Monatsabschluss, Statistiken) | Version 1.0 |
| **5: Spezialisierung** | je nach Phase 1: Team und Sync, Schicht und Zuschläge, native App, Lohn-Export | Version 2.x |

---

## 13. Offene Fragen für die Spezialisierung

> Beantwortet in [SPEZIALISIERUNG.md](SPEZIALISIERUNG.md), Abschnitt 1.

1. **Zielgruppe:** Für wen ist die App primär? Persona A (Selbstnachweis), B (Team/KMU), C (Branche, welche?) oder D (Minijob)?
2. **Plattform:** PWA, App Store (Capacitor/nativ) oder Desktop?
3. **Datenhaltung:** nur lokal, Cloud-Sync oder selbst gehostet?
4. **Arbeitszeitmodelle:** feste Zeiten, Gleitzeit (mit Kernzeit?), Schicht, Teilzeit, Vertrauensarbeitszeit?
5. **Rechtsrahmen:** Bundesland? Gilt ein Tarifvertrag oder eine Betriebsvereinbarung mit abweichenden Regeln?
6. **Überstundenregeln:** Kappung, pauschale Abgeltung, Ampelgrenzen, Auszahlung?
7. **Zusatzfunktionen:** Projektzuordnung, Zuschläge, Urlaubsverwaltung, Lohn-Export, Terminal-Modus?
8. **Sprache und Name:** nur Deutsch oder mehrsprachig? Arbeitstitel der App?

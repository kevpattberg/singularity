# Arbeitszeit-App – Spezialisierung (Konzept v0.2)

> **Status:** in Teilen überholt durch [FOKUS.md](FOKUS.md) (v0.3, vereinfacht). Dieses Dokument bleibt als Ausbauoption. · **Stand:** 14.12.2026
> **Basis:** [KONZEPT.md](KONZEPT.md) (v0.1). Dieses Dokument beschreibt nur, was sich durch die Spezialisierung **ändert oder dazukommt**. Abschnittsnummern wie „K 5.2“ verweisen auf das Basiskonzept.

---

## 1. Entscheidungen

| Frage | Entscheidung |
|---|---|
| Zielgruppe | **Selbstnachweis** (Persona A): Arbeitnehmer:innen dokumentieren ihre eigenen Zeiten |
| Plattform | **PWA** für Smartphone und PC, installierbar, offline |
| Arbeitszeitmodelle | **Feste Zeiten / Vollzeit** und **Schichtdienst** (inkl. Nachtschicht) |
| Zusatzfunktionen | **Urlaub & Krankheit** und **Überstunden-Beweis** (beide ins MVP) |

**Produktversprechen in einem Satz:**
*„Meine Arbeitszeit lückenlos und glaubwürdig festhalten, damit ich jederzeit weiß, wo mein Zeitkonto steht, und meine Überstunden im Zweifel belegen kann.“*

---

## 2. Was daraus folgt

| Thema | Konsequenz | Basis |
|---|---|---|
| Nutzer | Eine Person pro Gerät. Kein Login, keine Rollen, keine Freigaben. | K 2 |
| Datenhaltung | **Nur lokal** (IndexedDB). Kein eigener Server, keine Analyse-Tools, kein Tracking. | K 9, K 10 |
| Risiko Datenverlust | Wird zum Hauptrisiko. Gegenmaßnahmen siehe Abschnitt 7. | neu |
| Pausenkorrektur | **Standardmäßig aus.** Tatsächlich geleistete Arbeit wird nicht kleingerechnet. Fehlende Pausen werden als Hinweis dokumentiert. | K 5.2 |
| Ton der Hinweise | Neutral und sachlich, ohne Schuldzuweisung. Verstöße entstehen im Schichtdienst meist durch die Planung, nicht durch die Person selbst. | K 5.3 |
| Soll und Plan | Im Schichtdienst gibt es zwei Bezugsgrößen: **Vertragssoll** (für das Zeitkonto) und **Dienstplan** (für die Planabweichung). Siehe Abschnitt 3. | neu |
| Beweiswert | Zeitnahe Erfassung, Begründung bei Mehrarbeit, unveränderliches Protokoll, Teilen mit Dritten. Siehe Abschnitt 5. | K 4.2 F13 |

---

## 3. Arbeitszeitmodelle

### 3.1 Zwei Bezugsgrößen: Vertrag und Plan

| Größe | Bedeutung | Wofür |
|---|---|---|
| **Vertragssoll** | Wochenstunden laut Arbeitsvertrag, verteilt auf die Tage | **Zeitkonto** (Saldo, Überstunden) |
| **Plan** | Was für diesen Tag vorgesehen war: Schicht laut Dienstplan oder feste Zeiten | **Planabweichung** pro Tag, Gutschrift bei Abwesenheit |

Die **Planabweichung** (Ist − Plan) ist der Kern des Überstunden-Beweises. Sie zeigt tagesgenau, wann länger gearbeitet wurde als vorgesehen, z. B. „Frühschicht geplant bis 14:30, tatsächlich bis 15:40“.

Das **Zeitkonto** zeigt, ob über Woche und Monat mehr gearbeitet wurde als vertraglich geschuldet.

### 3.2 Modell „Feste Zeiten“

- Eingabe: Wochenstunden und Verteilung auf die Wochentage (Standard: gleichmäßig auf Mo–Fr)
- Plan = Vertragssoll. Die beiden Größen fallen zusammen, ein Dienstplan ist nicht nötig.
- Optional: übliche Zeiten (z. B. 08:00–16:30) als Vorschlag beim Nachtragen

### 3.3 Modell „Schichtdienst“

**Schichtvorlagen** (vorbefüllt, frei änderbar):

| Vorlage | Kürzel | Beginn | Ende | geplante Pause | geplant netto |
|---|---|---|---|---|---|
| Frühdienst | F | 06:00 | 14:30 | 0:30 | 8:00 |
| Spätdienst | S | 14:00 | 22:30 | 0:30 | 8:00 |
| Nachtdienst | N | 22:00 | 06:30 (+1) | 0:30 | 8:00 |
| Frei | – | – | – | – | 0:00 |

**Dienstplan erfassen**

- Monatsansicht. Antippen eines Tages und dann einer Vorlage trägt die Schicht ein. Auch abweichende Einzelzeiten sind möglich.
- Optional: **Rhythmus** für wiederkehrende Muster (z. B. `F F S S N N – – – –`) mit Startdatum, als Vorschlag für die Folgemonate
- Ein Dienstplanwechsel wird mit Zeitpunkt protokolliert. Kurzfristige Änderungen durch den Arbeitgeber sind so später nachvollziehbar.

**Vertragssoll im Schichtdienst**

- Standard: Wochenstunden ÷ 5 an jedem Werktag Mo–Fr. Fällt ein Feiertag auf Mo–Fr, sinkt das Soll (abschaltbar).
- Dadurch schwanken die Tagessalden stark (freier Dienstag −8:00, Samstagsschicht +8:00). Die Startseite zeigt deshalb im Schichtmodell vorrangig **Wochen- und Monatssaldo**.

**Besonderheiten der Regelprüfung im Schichtdienst**

| Thema | Umsetzung |
|---|---|
| Nachtschicht über Mitternacht | gehört zum Starttag (K 5.6) |
| **Ruhezeit zwischen Schichten** | Prüfung bei jedem Schichtwechsel, besonders Spät auf Früh („Quick Return“). Warnung schon beim **Eintragen des Dienstplans**, nicht erst im Nachhinein. |
| Ruhezeit-Grenze | Standard 11 h (§ 5 Abs. 1 ArbZG). Einstellbar auf 10 h für Bereiche nach § 5 Abs. 2 ArbZG (z. B. Krankenhäuser, Pflege, Gastronomie) oder bei abweichendem Tarifvertrag. |
| Nachtarbeit | Info-Hinweis, wenn mehr als 2 h in die Nachtzeit 23–6 Uhr fallen (§ 2 Abs. 4 ArbZG). Die Monatsübersicht zählt die Nachtstunden mit. |
| Sonn- und Feiertagsarbeit | Info-Hinweis mit Stunden. Jahreszähler für freie Sonntage (mindestens 15, § 11 Abs. 1 ArbZG). |

---

## 4. Urlaub und Krankheit

### 4.1 Abwesenheitsarten

| Typ | Gutschrift (Ist) | Zählt als Urlaubstag | Hinweis |
|---|---|---|---|
| Urlaub (ganz / halb) | **Plan des Tages** (Standard) oder Wochenstunden ÷ 5 | ja, nur an Tagen mit Plan > 0 | Gutschrift-Regel einstellbar |
| Krankheit | **Plan des Tages** | nein | keine Diagnose, nur „krank“. Optional: AU vorhanden ja/nein |
| Kind krank | Plan des Tages oder 0 (einstellbar) | nein | |
| Überstundenabbau / Gleittag | 0 (Plan bleibt) | nein | verringert das Zeitkonto |
| Sonderurlaub | Plan des Tages | nein | |
| Fortbildung / Dienstreise | Plan des Tages oder tatsächliche Zeit | nein | |

**Warum „Plan des Tages“?** Wer krank ist, soll im Zeitkonto so dastehen, als hätte er wie geplant gearbeitet. Das entspricht dem Lohnausfallprinzip. Im Schichtdienst ist das die geplante Schicht, bei festen Zeiten das Tagessoll.

### 4.2 Urlaubskonto

- Anspruch pro Jahr in Tagen (Hinweis: gesetzliches Minimum bei einer 5-Tage-Woche sind 20 Tage, § 3 BUrlG)
- Übertrag aus dem Vorjahr, optional mit Verfallsdatum (Hinweis: Urlaub verfällt nur, wenn der Arbeitgeber rechtzeitig darauf hingewiesen hat. Die App weist darauf hin, prüft es aber nicht.)
- Anzeige: Anspruch, Übertrag, genommen, geplant, Rest
- Geplanter Urlaub kann im Voraus eingetragen werden und zählt erst ab dem Tag selbst als genommen.

---

## 5. Überstunden-Beweis

### 5.1 Ausgangslage

Wer vor Gericht Überstundenvergütung verlangt, muss darlegen,

1. **an welchen Tagen und zu welchen Zeiten** über die Sollzeit hinaus gearbeitet wurde, und
2. dass die Überstunden vom Arbeitgeber **angeordnet, gebilligt oder geduldet** wurden oder **zur Erledigung der Arbeit notwendig** waren

(BAG, 04.05.2022, 5 AZR 359/21). Die App sammelt genau diese Angaben, und zwar zeitnah und mit möglichst wenig Aufwand.

> Hinweis: Die App ist ein Hilfsmittel zur Dokumentation, **keine Rechtsberatung** und keine Garantie, dass ein Gericht die Aufzeichnungen anerkennt.

### 5.2 Mehrarbeits-Nachweis pro Tag

Endet ein Tag mit einer **Planabweichung von mindestens 15 min** (Schwelle einstellbar), fragt die App direkt beim Ausstempeln nach:

```
+-------------------------------------+
|  1:15 h länger als geplant          |
|  Plan  06:00 - 14:30 (Frühdienst)   |
|  Ist   05:55 - 15:40                |
|                                     |
|  Anlass                             |
|  [Personalausfall] [Übergabe]       |
|  [Notfall] [Anweisung] [Sonstiges]  |
|                                     |
|  Art                                |
|  (o) angeordnet   ( ) gebilligt     |
|  ( ) geduldet     ( ) notwendig     |
|                                     |
|  durch: [Schichtleitung        ]    |
|  Notiz: [Kollegin krank, ...   ]    |
|                                     |
|  [ Später ]           [ Speichern ] |
+-------------------------------------+
```

- **Art** übernimmt die vier Kategorien aus der Rechtsprechung.
- **„durch“** merkt sich frühere Eingaben (Autovervollständigung).
- **„Später“** lässt den Tag als „Begründung offen“ markiert. Die Woche zeigt offene Begründungen an.
- Der Zeitpunkt der Begründung wird gespeichert. Eine Begründung direkt nach Schichtende wirkt glaubwürdiger als eine Wochen später.

### 5.3 Glaubwürdigkeit der Daten

| Maßnahme | Wirkung | Ehrliche Einordnung |
|---|---|---|
| **Erfassungsart pro Abschnitt:** „live gestempelt“ oder „nachgetragen am … (Verzögerung X)“ | Zeigt, wie zeitnah erfasst wurde | Die stärkste Maßnahme, die die App selbst bieten kann |
| **Änderungsprotokoll** (nur anfügen) | Jede Änderung mit altem und neuem Wert, Zeitpunkt und Grund | Macht Korrekturen transparent, statt sie zu verstecken |
| **Hash-Kette** über das Protokoll (SHA-256) | Nachträgliche Eingriffe in die Datenbank werden erkennbar | Schützt nur gegen versehentliche oder fremde Änderungen. Gegenüber Dritten beweist sie nichts, weil die Daten auf dem eigenen Gerät liegen. |
| **Bericht teilen** (z. B. wöchentlich per E-Mail an sich selbst oder an Vorgesetzte) | Erzeugt einen **Zeitstempel bei Dritten** (Mailserver, Empfänger) | Bringt echten Beweiswert für den Stand zu einem Zeitpunkt. Die App erinnert daran, erzwingt es aber nicht. |
| **Monatsabschluss** | Sperrt den Monat. Spätere Änderungen nur über Wiedereröffnen, mit Protokoll. | Zeigt, dass die Daten nach Monatsende stabil waren |

### 5.4 Beweisbericht (PDF)

Ein Bericht für einen frei wählbaren Zeitraum (Standard: Monat):

1. **Kopf:** Name, Zeitraum, Arbeitszeitmodell, Vertragssoll, Erstellungszeitpunkt
2. **Tagestabelle:** Datum, Plan (Schicht), Ist-Zeiten, Pausen, Netto, Planabweichung, Saldo, Erfassungsart, Hinweise
3. **Mehrarbeits-Nachweise:** pro Tag Anlass, Art, durch wen, Notiz, Zeitpunkt der Begründung
4. **Zusammenfassung:** Summe Ist, Soll, Saldo, Kontostand, Summe Planabweichung, Nachtstunden, Sonntags- und Feiertagsstunden, Urlaub, Krankheit
5. **Änderungsprotokoll** für den Zeitraum
6. **Regelhinweise** (Pausen, Ruhezeit, Höchstarbeitszeit)
7. **Prüfsumme** des Berichts und Unterschriftszeile

Zusätzlich gibt es einen CSV-Export mit denselben Daten für die eigene Auswertung.

---

## 6. Rechenbeispiel Schichtdienst

**Grundlage:** Vertrag 40 h/Woche → Vertragssoll Mo–Fr je 8:00. Schichtvorlagen wie in 3.3. Pausenkorrektur **aus** (Standard).

| Tag | Plan | Ist | Pause | Netto | Plan-abw. | Soll | Saldo | Hinweise |
|---|---|---|---|---|---|---|---|---|
| Mo | F 06:00–14:30 | 05:55–10:00, 10:30–15:40 | 0:30 | 9:15 | **+1:15** | 8:00 | +1:15 | ⚠ Pause 30 statt 45 min (§ 4). Nachweis: Personalausfall, angeordnet durch Schichtleitung |
| Di | S 14:00–22:30 | 14:00–18:00, 18:30–22:30 | 0:30 | 8:00 | ±0 | 8:00 | ±0 | – |
| Mi | F 06:00–14:30 | 06:00–10:00, 10:30–14:30 | 0:30 | 8:00 | ±0 | 8:00 | ±0 | ⚠ Ruhezeit nur 7:30 h seit Di 22:30 (§ 5). Warnung bereits beim Eintragen des Plans. |
| Do | N 22:00–06:30 | 22:00–02:00, 02:30–06:30 | 0:30 | 8:00 | ±0 | 8:00 | ±0 | ⓘ Nachtarbeit (6:30 h in der Nachtzeit) |
| Fr | N 22:00–06:30 | 22:00–02:00, 02:30–06:30 | 0:30 | 8:00 | ±0 | 8:00 | ±0 | ⓘ Nachtarbeit. Ruhezeit seit Fr 06:30: 15:30 h ✓ |
| Sa | frei | – | – | – | – | 0:00 | – | – |
| So | frei | – | – | – | – | 0:00 | – | – |
| **Woche** | **40:00** | | | **41:15** | **+1:15** | **40:00** | **+1:15** | |

Läge die fünfte Schicht am Samstag statt am Freitag, wäre der Freitag −8:00 und der Samstag +8:00. Wochensaldo und Planabweichung blieben bei +1:15. Das ist der Grund, warum die Planabweichung für den Überstunden-Beweis aussagekräftiger ist als der Tagessaldo.

---

## 7. Datensicherheit bei rein lokaler Speicherung

Bei einer Beweis-App ist Datenverlust der schlimmste Fall. Deshalb:

| Risiko | Gegenmaßnahme |
|---|---|
| Der Browser löscht Website-Daten (Safari: nach 7 Tagen ohne Nutzung bei **nicht installierten** Websites; Speicherdruck) | Beim Onboarding **„Zum Home-Bildschirm hinzufügen“** mit Anleitung. Dauerhaften Speicher anfordern (`navigator.storage.persist()`) und den Status in den Einstellungen anzeigen. |
| Handy verloren oder defekt | **Backup-Erinnerung** (Standard: wöchentlich). Export als Datei (JSON, optional mit Passwort verschlüsselt). Wiederherstellung per Import. |
| Wechsel auf ein neues Gerät | Export auf dem alten Gerät, Import auf dem neuen. Das Protokoll wandert mit, und die Hash-Kette wird beim Import geprüft. |
| Fremder Zugriff auf das entsperrte Handy | optionale App-PIN |

Eine spätere Option (nicht im MVP): verschlüsseltes Backup in einen eigenen Cloud-Speicher, ohne eigenen Server.

---

## 8. Datenmodell: Ergänzungen

Ergänzt das Modell aus K 6:

| Entität | Felder | Neu oder geändert |
|---|---|---|
| **Arbeitszeitmodell** | `typ` (`FEST` / `SCHICHT`), `wochenstunden`, `sollVerteilung[7]` (nur bei `FEST`), `feiertagMindertSoll`, `urlaubsGutschrift` (`PLAN` / `DURCHSCHNITT`), `mehrarbeitSchwelleMin` | geändert |
| **Schichtvorlage** | `id`, `name`, `kuerzel`, `beginn` (HH:MM), `ende` (HH:MM, ggf. Folgetag), `geplantePauseMin`, `farbe`, `archiviert` | neu |
| **Dienstplaneintrag** | `datum`, `schichtvorlageId` **oder** `beginn` / `ende` / `pause` (individuell), `frei`, `erfasstAm` | neu |
| **Schichtrhythmus** | `muster[]` (Vorlagen-IDs oder frei), `startdatum` | neu |
| **Zeitabschnitt** | zusätzlich `erfasstAm`, `erfassungsart` (`LIVE` / `NACHTRAG`) | geändert |
| **Mehrarbeitsnachweis** | `datum`, `anlass`, `art` (`ANGEORDNET` / `GEBILLIGT` / `GEDULDET` / `NOTWENDIG`), `durch`, `notiz`, `erfasstAm` | neu |
| **Urlaubskonto** | `jahr`, `anspruchTage`, `uebertragTage`, `uebertragVerfaelltAm?` | neu |
| **Abwesenheit** | `typ` erweitert (`KIND_KRANK`, `SONDERURLAUB` …), `auVorhanden?` | geändert |
| **Änderungsprotokoll** | zusätzlich `hash`, `vorherigerHash` | geändert |
| **Monatsabschluss** | `monat`, `abgeschlossenAm`, `pruefsumme`, `wiedereroeffnetAm?`, `grund?` | neu |

Die Felder für Mehrbenutzerbetrieb (Rollen, Freigaben) entfallen.

---

## 9. Bedienkonzept: Anpassungen

**Navigation (untere Leiste, 4 Punkte):** Heute · Woche · Plan · Mehr (Zeitkonto, Urlaub, Berichte, Einstellungen)

**Skizze „Heute“ im Schichtdienst**

```
+-------------------------------+
|  Mo, 14. Dez     [Frühdienst] |
|  Plan 06:00 - 14:30           |
|                               |
|            6:35 h             |
|      eingestempelt 05:55      |
|                               |
|   [  Pause  ]   [  Gehen  ]   |
|                               |
|  Netto     6:05 / 8:00 Plan   |
|  Pause     0:30 (ok)          |
|  Woche     6:05 / 40:00       |
|  Konto     +14:05 h           |
|                               |
|  Morgen: Spätdienst 14:00     |
+-------------------------------+
```

**Onboarding (einmalig, unter 2 Minuten)**

1. Bundesland (für die Feiertage)
2. Modell: feste Zeiten oder Schichtdienst
3. Wochenstunden (und bei festen Zeiten die Verteilung)
4. Bei Schichtdienst: Schichtvorlagen prüfen und anpassen
5. Startwerte: aktueller Überstundensaldo, Resturlaub
6. App installieren und dauerhaften Speicher aktivieren, Backup-Rhythmus wählen

---

## 10. MVP-Umfang (angepasst)

| ID | Funktion | Status gegenüber K 4 |
|---|---|---|
| F1 | Stempeluhr | unverändert |
| F2 | Nachtragen / Korrigieren mit Protokoll | **+ Erfassungsart, Hash-Kette** |
| F3 | Pausenprüfung | **Korrektur standardmäßig aus** |
| F4 | Arbeitszeitmodell | **+ Schichtdienst: Vorlagen, Dienstplan, Rhythmus** |
| F5 | Zeitkonto | **+ Planabweichung** |
| F6 | Regelprüfung | **+ Ruhezeit-Warnung schon bei der Planung, Nachtarbeit, Sonntagszähler** |
| F7 | Feiertage | unverändert |
| F8 | Monatsbericht | **→ Beweisbericht (5.4)** |
| F9 | Datensicherung | **+ Backup-Erinnerung, dauerhafter Speicher, Verschlüsselung** |
| F10 | Urlaub & Krankheit | **vorgezogen ins MVP** |
| F13 | Überstunden-Begründung | **vorgezogen ins MVP (5.2)** |

**Danach (v1.0):** F12 Monatsabschluss, Bericht teilen, F11 Erinnerungen (Push, soweit die PWA es auf dem Gerät erlaubt), F14 Statistiken.

**Entfällt:** Mehrbenutzerbetrieb, Server, Freigaben, Lohn-Export, Terminal-Modus.

---

## 11. Technik: konkrete Festlegungen

| Bereich | Festlegung | Begründung |
|---|---|---|
| Sprache | TypeScript (strict) | Typsicherheit für die Rechenlogik |
| Struktur | Monorepo mit `packages/core` und `apps/web` (K 10.1) | Kern ohne UI-Abhängigkeiten, gut testbar |
| UI | React + Vite | verbreitet, schnell, gute PWA-Werkzeuge |
| PWA | Service Worker über `vite-plugin-pwa` | Offline-Fähigkeit, Installierbarkeit |
| Speicher | IndexedDB über Dexie, hinter einem Repository-Interface | robust, austauschbar |
| Zeit | Temporal-API (mit Polyfill) | Zeitzonen und Sommerzeit korrekt |
| Validierung | Zod | Import/Export und Migrationen absichern |
| Hash | Web Crypto (SHA-256) | im Browser vorhanden, keine Abhängigkeit |
| PDF | MVP: druckoptimierte Berichtsseite („Als PDF sichern“). Später bei Bedarf eine eigene PDF-Erzeugung für das Teilen als Datei. | schnell umsetzbar, keine schwere Bibliothek |
| Tests | Vitest (+ fast-check) für `core`, Playwright für E2E | K 11 |
| Hosting | statisch (z. B. GitHub Pages), ohne Backend und ohne Tracking | Daten verlassen das Gerät nie |

---

## 12. Nächste Schritte

| Schritt | Inhalt |
|---|---|
| **1. Kern** (`packages/core`) | Tagesberechnung, Pausenprüfung, Ruhezeit, Höchstarbeitszeit, Nachtarbeit, Feiertage (16 Bundesländer), Plan- und Soll-Ermittlung (fest und Schicht), Abwesenheits-Gutschriften, Zeitkonto, Urlaubskonto. Mit Tests aus den Beispielen in K 5.7 und Abschnitt 6. |
| **2. App-Gerüst** (`apps/web`) | PWA, Speicher, Onboarding, Navigation |
| **3. Screens** | Heute (Stempeluhr), Tag bearbeiten, Woche, Dienstplan, Zeitkonto, Urlaub |
| **4. Beweis** | Mehrarbeits-Nachweis, Protokoll mit Hash-Kette, Beweisbericht, Backup |

**Noch offen (kann während der Umsetzung geklärt werden):**

- Bundesland und konkrete Schichtzeiten als Voreinstellung
- Gilt ein Tarifvertrag (z. B. TVöD, TV-L, AVR) mit abweichender Ruhezeit oder eigener Soll-Berechnung?
- Arbeitstitel der App

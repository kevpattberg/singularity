# Vereinfachter Fokus: Notizen zu Überstunden und Pausen (v0.3)

> **Status:** gültig · **Stand:** 15.12.2026
> **Basis:** [KONZEPT.md](KONZEPT.md) (v0.1), [SPEZIALISIERUNG.md](SPEZIALISIERUNG.md) (v0.2). Wo sich die Dokumente widersprechen, gilt dieses.

---

## 1. Worum es geht

Die App ist **keine vollständige Zeiterfassung**. Die Arbeitszeit wird weiter im System des Arbeitgebers erfasst.

Die App ist ein **Notizbuch für Abweichungen vom Dienstplan**: Überstunden und ausgefallene Pausen. Sie rechnet die Minuten aus und zeigt, was im System noch nachgetragen werden muss.

**Ablauf**

1. Den Dienstplan einmal hinterlegen. Die Vorlagen aus dem Screenshot sind schon eingetragen (Abschnitt 2).
2. Nach dem Dienst nur eingeben, **was anders war**, z. B. „Ende 16:10“ oder „Pause ausgefallen“.
3. Die App zeigt die **Positionen zum Nachtragen** mit Uhrzeiten, z. B. „Pause ausgefallen 12:00–12:30: +0:30“.
4. Nach dem Nachtragen im System den Tag **abhaken**. Die Übersicht zeigt immer, wie viel noch offen ist.

---

## 2. Dienstplan (Voreinstellung)

| Kürzel | Dienst | Ablauf | Normalarbeitszeit |
|---|---|---|---|
| **TD** | Tagdienst (Mo, Di, Do, Fr) | 07:15–12:00 Arbeit · 12:00–12:30 Pause · 12:30–15:30 Arbeit | **7:45 h** |
| **TDL** | Tagdienst lang (Mi) | 07:15–12:00 Arbeit · 12:00–12:30 Pause · 12:30–16:00 Arbeit · 16:00–16:15 Pause · 16:15–17:00 Arbeit | **9:00 h** |
| **ITW** | ITW (bei Bedarf) | 07:00–12:00 Arbeit · 12:00–12:30 Pause · 12:30–15:30 Arbeit · 15:30–07:00 (+1) Bereitschaft | **8:00 h** + 15:30 h Bereitschaft |
| **FREI** | dienstfrei (Sa, So, ÜF) | – | 0:00 h |

**Wochenplan:** Mo TD · Di TD · Mi TDL · Do TD · Fr TD · Sa/So frei → **40:00 h**.
Weicht ein Tag ab (z. B. ITW am Donnerstag), wird der Dienst in der Notiz angegeben.

---

## 3. Eingabe pro Tag

Alle Felder sind optional. Was fehlt, gilt als wie geplant.

| Feld | Beispiel | Bedeutung |
|---|---|---|
| `datum` | 2026-12-16 | Tag des Dienstbeginns |
| `dienst` | ITW | nur wenn der Dienst vom Wochenplan abweicht |
| `beginn` | 06:50 | tatsächlicher Beginn |
| `ende` | 17:20 | tatsächliches Ende |
| `pausen` | `[null, 0]` | genommene Minuten je geplanter Pause. `0` = ausgefallen, `null` = wie geplant. Hier: Mittagspause normal, 16:00-Pause ausgefallen. |
| `weiterePausen` | 13:00, 30 min | ungeplante Pause, z. B. wenn die Pause verschoben war oder beim Einspringen am freien Tag |
| `grund` | OP überzogen | Freitext, wird für den Nachtrag oft verlangt |
| `nachgetragenAm` | 2026-12-17 | fehlt = noch offen |

---

## 4. Rechenregeln

**Überstunden** = tatsächliche Normalarbeitszeit − geplante Normalarbeitszeit (in ganzen Minuten).

- Zeit **vor dem geplanten Beginn** und **nach dem geplanten Ende** ist Arbeit.
- Eine **ausgefallene oder verkürzte Pause** wird zu Arbeit: Die genommenen Minuten liegen am Anfang der geplanten Pause, der Rest ist Arbeit.
- **Bereitschaft** zählt nicht als Normalarbeitszeit. Wer bei ITW über 07:00 hinaus bleibt, macht ab 07:00 Überstunden.
- **Ende ohne Tagesangabe:** Die App nimmt den Tag, der am besten zum geplanten Ende passt. Bei ITW wird „08:30“ als 08:30 am Folgetag gelesen. Mit „+0“ oder „+1“ lässt sich der Tag festlegen.
- **Minusstunden** (später gekommen, früher gegangen) werden negativ gerechnet.

**Positionen zum Nachtragen.** Die Abweichung wird in einzelne Positionen zerlegt, jeweils mit Uhrzeiten und Minuten. Die Summe der Positionen ist immer gleich den Überstunden des Tages (per Eigenschaftstest mit 2000 Zufallsfällen geprüft).

| Position | Beispiel |
|---|---|
| Früher begonnen | 06:45–07:15: +0:30 |
| Später begonnen | 07:15–07:45: −0:30 |
| Länger geblieben | 15:30–16:10: +0:40 |
| Früher gegangen | 14:00–15:30: −1:30 |
| Pause ausgefallen | 12:00–12:30: +0:30 |
| Pause verkürzt, gearbeitet | 12:10–12:30: +0:20 |
| Zusätzliche Pause | 14:00–14:15: −0:15 |
| Dienst am freien Tag | 08:00–14:30: +6:00 |

**Gesetzliche Hinweise (Arbeitszeitgesetz).** Sie dienen nur zur Information:

- **Pause unterschritten:** mehr als 6 h Arbeit erfordern 30 min, mehr als 9 h erfordern 45 min. Es zählen nur Pausen ab 15 min (§ 4 ArbZG). Bei ITW wird die Arbeit vor und nach der Bereitschaft getrennt geprüft.
- **Mehr als 6 h am Stück** ohne Pause ab 15 min (§ 4 ArbZG).
- **Mehr als 10 h** Normalarbeitszeit (§ 3 ArbZG).

**Bewusst nicht enthalten:** Ruhezeit zwischen zwei Diensten, Korrektur der Zeitumstellung in Bereitschaftsnächten, geteilte Dienste, tarifliche Sonderregeln für Bereitschaft.

---

## 5. Was gegenüber v0.2 wegfällt

| Thema | Status |
|---|---|
| Stempeluhr, vollständige Zeiterfassung | **entfällt.** Erfasst wird nur die Abweichung. |
| Zeitkonto gegen den Vertrag | **entfällt.** Das Konto führt das System des Arbeitgebers. Die App zeigt nur notierte und noch offene Überstunden. |
| Urlaub und Krankheit | **zurückgestellt.** Für Abweichungs-Notizen nicht nötig. |
| Beweisbericht, Hash-Kette, Monatsabschluss | **zurückgestellt** |
| Grund für Überstunden | **bleibt** als Freitext |
| Lokal, PWA, kein Server | **bleibt** |

---

## 6. Stand der Umsetzung

**Rechenlogik** in `packages/core` (TypeScript, ohne UI-Abhängigkeiten):

| Datei | Inhalt |
|---|---|
| `src/zeit.ts` | Uhrzeiten lesen und formatieren, Tag am Folgetag auflösen, Wochentag |
| `src/dienste.ts` | Dienstvorlagen, Wochenplan, Dienst an einem Datum |
| `src/standard.ts` | Voreinstellung TD, TDL, ITW und Wochenplan |
| `src/tag.ts` | Tagesberechnung: Überstunden, ausgefallene Pausen, Positionen |
| `src/regeln.ts` | gesetzliche Hinweise |
| `src/notizen.ts` | Notizen, Summen gesamt / offen / nachgetragen, nach Monat |

**App** in `apps/web` (React, gebaut als eine einzige HTML-Datei, veröffentlicht als private Seite in Claude):

| Bereich | Umsetzung |
|---|---|
| Startseite | offene Überstunden groß, ausgefallene Pausen, heutiger Dienst |
| Schnelleingabe | „Länger geblieben“ (Fokus auf Ende), „Pause ausgefallen“, „Anderer Tag“, am freien Tag „Eingesprungen“ |
| Formular | Datum, Dienst, Beginn/Ende, je Pause genommen / verkürzt / ausgefallen, zusätzliche Pausen, Grund mit Vorschlägen, Live-Ergebnis mit Positionen und Hinweisen |
| Liste | nach Monat, Filter offen/alle, Abhaken = „im System nachgetragen“ mit Rückgängig, Löschen mit Bestätigung und Rückgängig |
| Export | „Kopieren“ als Text zum Nachtragen, CSV-Datei (Semikolon, für Excel) |
| Speicher | in Claude privat je Person (`data/users/<id>/lists/notizen`), auf allen Geräten gleich; außerhalb von Claude nur im Browser (mit Hinweis) |
| Darstellung | Handy zuerst, heller und dunkler Modus |

```bash
npm install
npm test           # Rechenlogik und App-Logik
npm run typecheck
npm run demo       # Beispielwoche in der Konsole
npm run build      # apps/web/dist/index.html
npm run e2e        # Rauchtest im Browser (nach dem Build)
```

---

## 7. Nächste Schritte

1. **Dienstplan in der App bearbeiten:** Zeiten der Vorlagen und den Wochenplan ändern, weitere Dienste anlegen
2. **Ruhezeit-Hinweis** nach ITW, falls am Folgetag direkt ein Dienst folgt
3. **Erinnerung**, abends offene Tage nachzutragen

# Spieleabend-Apps

Zwei kleine Android-Apps (ohne Internet, ohne Werbung):

| App | Wofür | Download |
|---|---|---|
| **Startspieler** | Alle legen einen Finger aufs Handy, einer wird ausgelost und fängt an. | [`dist/Startspieler-1.0.apk`](dist/Startspieler-1.0.apk) |
| **Compile Decks** | Für das Kartenspiel *Compile*: auswählen, mit welchen Decks (Protokollen) ihr spielt, und sie zufällig an die Spieler verteilen. | [`dist/CompileDecks-1.0.apk`](dist/CompileDecks-1.0.apk) |

## Installieren

1. Die APK aufs Handy laden, z.B. im Handy-Browser:
   * Startspieler: https://github.com/kevpattberg/singularity/raw/claude/fervent-archimedes-ugcqjz/dist/Startspieler-1.0.apk
   * Compile Decks: https://github.com/kevpattberg/singularity/raw/claude/fervent-archimedes-ugcqjz/dist/CompileDecks-1.0.apk
2. Die APK antippen. Android fragt beim ersten Mal, ob der Browser/Dateimanager
   „unbekannte Apps installieren“ darf → erlauben.
3. Falls Play Protect warnt (App nicht aus dem Play Store): „Trotzdem installieren“.

Beide Apps laufen ab Android 5.0 und brauchen nur eine Berechtigung (Vibration).

---

# Compile Decks

![Compile Decks](docs/compile-decks.png)

## So funktioniert's

1. **Spieler:** Anzahl (1–4, Standard 2) und Decks pro Spieler (1–4, Standard 3) einstellen, optional Namen eintragen.
2. **Eure Decks:** Für jede Box gibt es einen Schalter (ganze Box an/aus) und darunter jedes Deck einzeln zum
   An- und Abwählen (abgewählte sind durchgestrichen). Beim ersten Start sind **Main 1, Main 2 und Aux 1** aktiv.
3. **Auslosen:** Die Decks werden wie an einem Spielautomaten nacheinander aufgedeckt, abwechselnd für jeden Spieler.
   Außerdem wird ausgelost, wer **beginnt** (Schild „BEGINNT“ an der Karte).
4. **Neu auslosen** oder **Decks ändern**. Die Auswahl und die Namen bleiben gespeichert.

Kein Deck wird doppelt vergeben. Gemischt wird mit `SecureRandom` (Fisher-Yates). Ein Test mit 16 000 Auslosungen
bestätigt die Gleichverteilung. Sind weniger Decks ausgewählt als nötig, ist „Auslosen“ gesperrt und die App sagt, wie viele fehlen.

Unter **Eigene Decks** lassen sich weitere Protokolle von Hand hinzufügen (z.B. für künftige Boxen oder Promos).
Zum Löschen lange drücken.

## Enthaltene Boxen

| Box | Decks |
|---|---|
| Main 1 | Darkness, Death, Fire, Gravity, Life, Light, Metal, Plague, Psychic, Speed, Spirit, Water |
| Main 2 | Chaos, Clarity, Corruption, Courage, Fear, Ice, Luck, Mirror, Peace, Smoke, Time, War |
| Main 3 | Ambush, Envy, Fulcrum, Gluttony, Greed, Lust, Momentum, Nova, Overwhelm, Pride, Sloth, Wrath |
| Aux 1 | Apathy, Hate, Love |
| Aux 2 | Assimilation, Diversity, Unity |
| Aux 3 | Flexible, Inert, Rigid |

Die Liste stammt aus Händler- und Verlagsangaben (Stand Dezember 2026). Die Namen sind englisch, wie auf den Karten.
Inoffizielles Hilfsmittel, *Compile* ist ein Spiel von Michael Yang.

---

# Startspieler

![Screenshots](docs/screenshots.png)

## Konzept

### Ablauf

1. **Start:** Dunkler Bildschirm mit pulsierendem Kreis und dem Hinweis „Alle legen einen Finger auf den Bildschirm“.
   Oben wählt man den Modus (antippen = nächster Modus, wird gespeichert).
2. **Finger auflegen:** Jeder Finger bekommt einen eigenen farbigen, „atmenden“ Kreis und eine kurze Vibration.
   Der Kreis folgt dem Finger.
3. **Countdown:** Sobald mindestens 2 Finger liegen (bei 3 Teams: 3), läuft um jeden Finger ein Ring voll.
   Ändert sich etwas (Finger dazu oder weg), beginnt der Countdown von vorn. Erst wenn sich
   **2,5 Sekunden** lang nichts geändert hat, wird ausgelost. So kann niemand im letzten Moment „reinspringen“.
4. **Auslosung:** Kräftige Vibration, dann das Ergebnis (siehe Modi). Finger, die jetzt noch dazukommen, werden ignoriert.
5. **Neue Runde:** Wenn alle losgelassen haben, bleibt das Ergebnis noch ca. 2 Sekunden sichtbar und blendet dann aus.

### Modi

| Modus | Ergebnis |
|---|---|
| **Startspieler** | Der Bildschirm füllt sich mit der Farbe des Gewinners, sein Kreis wächst und pulsiert, die anderen verschwinden. Großer Text „Fängt an!“. |
| **Reihenfolge** | Jeder Finger bekommt eine Nummer (1, 2, 3 …), Nr. 1 pulsiert. Die Nummern erscheinen nacheinander. |
| **2 Teams / 3 Teams** | Die Kreise färben sich in Teamfarben und bekommen die Buchstaben A/B/C (auch farbenblind lesbar). Die Teams sind so gleich groß wie möglich. Oben steht eine Übersicht. |

### Fairness

* Zufall aus `SecureRandom` (kryptografischer Zufallsgenerator), Mischen per Fisher-Yates.
  Jeder Finger hat exakt dieselbe Chance, egal wann oder wo er aufgelegt wurde.
* Geprüft mit einem automatischen Test: 4000 Runden mit 4 Fingern, Verteilung z.B. 1014 / 1008 / 997 / 981.

### Gestaltung

* Vollbild, fast schwarzer Hintergrund, 10 kräftige, gut unterscheidbare Farben (pro Runde neu gemischt).
* Kreise sind größer als eine Fingerkuppe, damit man die Farbe trotz Finger sieht.
* Nummern/Buchstaben stehen neben dem Finger zur Bildschirmmitte hin und sind zu der Seite gedreht,
  von der der Spieler vermutlich greift (oben, unten, links, rechts). So kann man sie auch von gegenüber lesen.
* Bildschirm bleibt an, solange die App offen ist. Hochformat ist fest eingestellt, damit sich beim Herumreichen nichts dreht.

---

# Technik (beide Apps)

* Java, **keine Bibliotheken**, Oberfläche komplett im Code. Die APKs sind jeweils ca. 70 KB groß.
* `minSdk 21` (Android 5.0), `targetSdk 35` (Android 15).

```
app/                    Startspieler
  src/main/java/app/startspieler/
    MainActivity.java     Vollbild, Bildschirm an, Systemleisten ausblenden
    ChooserView.java      Multitouch, Ablauf, Auslosung, Zeichnen & Animation
  src/test/               Robolectric-Tests (Ablauf, Zufallsverteilung, 6000 zufällige Touch-Schritte, Screenshots)
decks/                  Compile Decks
  src/main/java/app/compiledecks/
    Catalog.java          Alle Boxen und Protokolle
    Draw.java             Zufällige Zuteilung
    MainActivity.java     Oberfläche (Auswahl + Ergebnis mit Animation)
    FlowLayout.java, ToggleView.java
  src/test/               Robolectric-Tests (Katalog, Zuteilung, Gleichverteilung, Bedienung, Screenshots)
tools/build-apk.sh      Bauen ohne Android Studio (nur Debian/Ubuntu-Pakete)
tools/make_icons*.py    Erzeugen die PNG-Icons
keystore/               Signaturschlüssel (siehe unten)
dist/                   Fertige APKs
```

## Selbst bauen

**Android Studio:** Projektordner öffnen → ▶ Run.

**Kommandozeile mit Android SDK:**

```bash
./gradlew testDebugUnitTest assembleRelease
# → app/build/outputs/apk/release/app-release.apk      (Startspieler)
# → decks/build/outputs/apk/release/decks-release.apk  (Compile Decks)
```

**Ohne Android SDK (Debian/Ubuntu):**

```bash
sudo apt install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner zip openjdk-17-jdk
./tools/build-apk.sh app     # → build/nogradle/app/Startspieler-<version>.apk
./tools/build-apk.sh decks   # → build/nogradle/decks/CompileDecks-<version>.apk
```

**GitHub Actions:** Bei jedem Push werden die Tests ausgeführt und beide APKs gebaut. Sie liegen dann unter
*Actions → Lauf → Artifacts → `APKs`*.

### Signatur

`keystore/debug.keystore` (Passwort `android`) ist **absichtlich** eingecheckt: Es ist ein öffentlicher
Debug-Schlüssel (für beide Apps), damit APKs aus Android Studio, GitHub Actions und `build-apk.sh` sich gegenseitig
aktualisieren können. Für eine Veröffentlichung im Play Store einen eigenen Schlüssel erzeugen und **nicht** einchecken.

## Bekannte Grenzen (Startspieler)

* Wie viele Finger gleichzeitig erkannt werden, hängt vom Gerät ab (meist 5–10).
* Manche Handys haben Gesten mit 3 Fingern (z.B. Screenshot durch Wischen mit 3 Fingern). Wenn das stört, die Geste in den Systemeinstellungen ausschalten.
* Wischen vom Rand kann die Systemleisten oder die Zurück-Geste auslösen.

## Ideen für später (Startspieler)

* Countdown-Dauer einstellbar, Ton beim Auslosen
* Modus „Wer zahlt?“ / „Wer räumt auf?“ (Verlierer statt Gewinner)
* Mehr als 3 Teams, Teamgröße vorgeben

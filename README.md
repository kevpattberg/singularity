# Startspieler – Wer fängt an?

Android-App, die bei Brett- und Kartenspielen auslost, wer anfängt: Alle legen gleichzeitig
einen Finger auf das Handy, und nach ein paar Sekunden leuchtet einer auf.

![Screenshots](docs/screenshots.png)

## Installieren

1. [`dist/Startspieler-1.0.apk`](dist/Startspieler-1.0.apk) aufs Handy laden (z.B. GitHub im Handy-Browser öffnen → Datei → „Download“).
2. Die APK antippen. Android fragt beim ersten Mal, ob der Browser/Dateimanager
   „unbekannte Apps installieren“ darf → erlauben.
3. App „Startspieler“ starten.

Läuft ab Android 5.0. Die App braucht keine Internetverbindung und nur eine Berechtigung (Vibration).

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

## Technik

* Java, **keine Bibliotheken**: eine `Activity` und eine selbst gezeichnete `View`. Die APK ist ca. 70 KB groß.
* `minSdk 21` (Android 5.0), `targetSdk 35` (Android 15).

```
app/src/main/java/app/startspieler/
  MainActivity.java     Vollbild, Bildschirm an, Systemleisten ausblenden
  ChooserView.java      Multitouch, Ablauf, Auslosung, Zeichnen & Animation
app/src/main/res/       App-Name, Theme, Icons (adaptiv + PNG)
app/src/test/           Robolectric-Tests (Ablauf, Zufallsverteilung, 6000 zufällige Touch-Schritte, Screenshots)
tools/build-apk.sh      Bauen ohne Android Studio (nur Debian/Ubuntu-Pakete)
tools/make_icons.py     Erzeugt die PNG-Icons
keystore/               Signaturschlüssel (siehe unten)
dist/                   Fertige APK
```

## Selbst bauen

**Android Studio:** Projektordner öffnen → ▶ Run.

**Kommandozeile mit Android SDK:**

```bash
./gradlew testDebugUnitTest assembleRelease
# → app/build/outputs/apk/release/app-release.apk
```

**Ohne Android SDK (Debian/Ubuntu):**

```bash
sudo apt install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner zip openjdk-17-jdk
./tools/build-apk.sh
# → build/nogradle/Startspieler-<version>.apk
```

**GitHub Actions:** Bei jedem Push werden die Tests ausgeführt und die APK gebaut. Sie liegt dann unter
*Actions → Lauf → Artifacts → `Startspieler-apk`*.

### Signatur

`keystore/debug.keystore` (Passwort `android`) ist **absichtlich** eingecheckt: Es ist ein öffentlicher
Debug-Schlüssel, damit APKs aus Android Studio, GitHub Actions und `build-apk.sh` sich gegenseitig
aktualisieren können. Für eine Veröffentlichung im Play Store einen eigenen Schlüssel erzeugen und **nicht** einchecken.

## Bekannte Grenzen

* Wie viele Finger gleichzeitig erkannt werden, hängt vom Gerät ab (meist 5–10).
* Manche Handys haben Gesten mit 3 Fingern (z.B. Screenshot durch Wischen mit 3 Fingern). Wenn das stört, die Geste in den Systemeinstellungen ausschalten.
* Wischen vom Rand kann die Systemleisten oder die Zurück-Geste auslösen.

## Ideen für später

* Countdown-Dauer einstellbar, Ton beim Auslosen
* Modus „Wer zahlt?“ / „Wer räumt auf?“ (Verlierer statt Gewinner)
* Mehr als 3 Teams, Teamgröße vorgeben

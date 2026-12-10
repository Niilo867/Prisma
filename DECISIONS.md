# Entscheidungen

Plan (Produkt-Spezifikation) und Design-Übergabe (`.claude/Claude Design System PRISMA`)
widersprachen sich in neun Werten. Hier steht, was gilt und warum.
Die Design-Übergabe bleibt unverändert; verbindlich sind `src/config.ts` und
`src/styles/tokens.css`.

**Grundregel:** Geometrie nach Plan, Visuelles nach Design.
Der Plan ist bei Maßen intern konsistent (10 × 51 + 9 × 6 + 2 × 18 = 600), das Design
rechnet mit responsiven Größen und zwei Gerätevarianten — das widerspricht der festen
logischen Auflösung, die genau verhindern soll, dass es zwei Geometrien gibt.

## Name

**PRISMA.** `tokens.json` trägt noch `$name: "BLOCKADE"`; das ist überholt.

## Aufgelöste Widersprüche

| Wert                       | Gilt                       | Verworfen           | Grund                                                     |
| -------------------------- | -------------------------- | ------------------- | --------------------------------------------------------- |
| Blockgröße                 | 51 × 20 fix                | 72 × 28 / 54 × 22   | passt exakt in 600 px; 72 px ergäbe bei 10 Spalten 810 px |
| Ball                       | Radius 8 (⌀ 16)            | ⌀ 12 / 10           | eine Geometrie für alle Geräte                            |
| Paddle                     | 100 × 14, breit 150        | 120 × 14, breit 180 | dito                                                      |
| Punkte                     | 50 / 100 / 150 je HP-Stufe | 10 pro HP           | Entscheidung für das Design                               |
| Laser-Dauer                | 8 s                        | 10 s                | Design-Tokens, gleiche Quelle wie die Punkte              |
| Kapsel-Fallgeschwindigkeit | 140 px/s                   | 160 px/s            | dito                                                      |
| Power-ups                  | **fünf**                   | vier                | Extraleben (Plan) _und_ Slow Motion (Design)              |

## Layout: 3:4 füllt kein Handy

600 × 800 ist 0,75, ein Handy nutzbar rund 0,59. Randlos geht nicht, ohne die
Level-Layouts zu brechen. Deshalb: **HUD als DOM über dem Canvas** (`--hud-height: 64px`),
Canvas zentriert und letterboxed, der Rest ist ruhiger Hintergrund. Zusammen ergibt das
600 × 864 ≈ 0,69 und liegt damit deutlich näher am Gerät.

## Slow Motion (neu, im Plan nicht spezifiziert)

Grün `#34A853`, 10 s, Icon `powerup-slow.svg`. Setzt das Tempo **aller** Bälle auf 65 %,
Übergang 300 ms in beide Richtungen. Kapsel-Fallgeschwindigkeit und Laser bleiben
unberührt, Punkte ebenfalls.

## Extraleben (fünftes Power-up)

Icon `heart.svg`. Farbe: kein Markenton, sondern `--text` (neutral 900 / 200) mit
invertiertem Icon. Die vier Markenfarben sind vom Design schon belegt
(wide blau, laser rot, multi gelb, slow grün), und zwei Blautöne wären nicht
unterscheidbar. Die Herzform trägt die Erkennbarkeit. Bei vollen 5 Leben verfällt der
Pickup nicht, sondern gibt **500 Punkte**. Gewicht 10 gegen 21–25 der anderen, also
bewusst selten.

## Barrierefreiheit: HP zusätzlich als Muster

Das Design kodiert HP über Hue (blau / gelb / rot) und setzt `border: none`. Rot und Gelb
sind bei Deuteranopie und Protanopie kaum trennbar — das betrifft direkt HP 2 gegen HP 3.
Deshalb zusätzlich **0 / 1 / 2 Punkte im Block**, die bei Treffern mitverschwinden. Damit
ist die HP auch ohne Farbwahrnehmung ablesbar (Plan 1.2 gefordert, Design nicht geliefert).

## Laser feuert automatisch

Touch bewegt das Paddle. Wäre der Tap auch der Feuerknopf, würde jedes Nachjustieren
des Fingers schießen. Solange der Laser aktiv ist, feuert er deshalb selbst im
350-ms-Cooldown (`LASER.autoFire`). Leertaste und Mausklick lösen ebenfalls eine Salve
aus, warten aber denselben Cooldown ab — schneller als automatisch geht es nicht.

## Keine Maussteuerung

Abweichend von 1.6 folgt das Paddle **nicht** dem Cursor. Gesteuert wird per Tastatur
(Pfeiltasten oder A/D) und per Touch. Ein Mausklick oder Stiftkontakt loest nur Aktionen
aus, also Ballstart und Laser — das ist keine Steuerung und bleibt erhalten, damit das
Spiel am Desktop ohne Griff zur Leertaste startet.

Folge fuer den Desktop: die Tastatur ist der einzige Weg, das Paddle zu bewegen.
`PADDLE.keyboardSpeed` (620 px/s) wird damit zum zentralen Spielgefuehl-Wert und
gehoert nach dem ersten spielbaren Level (M3) noch einmal geprueft.

## Touch zieht relativ

Der Plan sagt "Paddle folgt dem Finger mit Offset, damit das Paddle sichtbar bleibt".
Ein Y-Versatz hilft dabei nicht: das Paddle sitzt fest auf y = 740, gesteuert wird nur X.
Umgesetzt ist der Versatz deshalb in X — beim Aufsetzen wird die Differenz zwischen
Finger und Paddle-Mitte festgehalten und beibehalten. Das Paddle springt nicht unter den
Finger, und der Finger darf neben oder unter dem Paddle liegen, ohne es zu verdecken.
`PADDLE.touchOffsetY` ist damit entfallen.

## Canvas-Groesse kommt aus JavaScript, nicht aus CSS

`aspect-ratio` in CSS kann eine gestauchte Box liefern, wenn Breite und Hoehe
gleichzeitig begrenzt sind — dann stimmt `getBoundingClientRect` nicht mehr mit dem
gezeichneten Feld ueberein und die Umrechnung der Zeigerkoordinaten laeuft daneben.
`render/canvas.ts` rechnet die CSS-Groesse deshalb selbst aus dem freien Platz und
setzt sie in Pixeln. Der Abstand zum Rand sitzt an `#app`, damit `#stage` exakt den
verfuegbaren Platz misst.

## Multiball und Leben

- Ein verlorener Ball kostet **kein** Leben, solange noch einer im Spiel ist. Erst wenn
  der letzte Ball unten durchgeht, geht ein Leben verloren.
- Multiball spawnt zwei Bälle, ± 25° versetzt, ausgehend vom Ball, der dem Paddle am
  nächsten ist (deterministischer Tiebreak über den Index). Obergrenze 8 Bälle.

## Combo bei mehreren Bällen

Ein **globaler** Multiplikator, nicht einer pro Ball: +1 pro zerstörtem Block ohne
Paddle-Kontakt, Reset bei Paddle-Kontakt eines beliebigen Balls, Bereich × 1 bis × 5.
Pro Ball wäre die Buchhaltung im HUD nicht darstellbar.

## Dark Mode

`tokens.css` definierte Dark nur unter `[data-theme="dark"]`, der Kopfkommentar behauptete
zusätzlich `prefers-color-scheme` — das griff nie. Jetzt setzt ein Inline-Bootstrap in
`index.html` das Attribut vor dem ersten Paint aus gespeicherter Einstellung oder
`matchMedia`. Die App-Einstellung kann das Systemthema damit überschreiben.

## Kollision: gleichzeitige Kontakte werden addiert

"Bei mehreren Treffern im selben Schritt zaehlt der frueheste" ist umgesetzt, laesst aber
den Gleichstand offen. Trifft der Ball genau die Fuge zwischen zwei Bloecken, beruehrt er
beide Ecken im selben Moment. Wuerde nur einer gewinnen, prallte er willkuerlich zur
Seite ab. Stattdessen werden die Normalen aller gleichzeitigen Kontakte addiert und
normalisiert: der Ball kommt gerade zurueck, und **beide** Bloecke nehmen Schaden. Die
Grenze fuer "gleichzeitig" liegt bei 1e-9 der Schrittdauer.

Der Ball kann nicht durch die Fuge: 6 px Abstand gegen 16 px Balldurchmesser.

## Ecken sind Viertelkreise, nicht rechte Winkel

Der Sweep blaest den Block um den Ballradius auf (Minkowski-Summe). Damit werden Ecken
ohne Zusatzarbeit rechtwinklig — der Ball prallte an einer Ecke ab, als waere sie eine
Flaeche. Liegt der Eintrittspunkt in der Eckzone, loest `sweepCircleCorner` deshalb einen
Strahl-Kreis-Schnitt und liefert die echte diagonale Normale.

## Rest eines Schritts verfaellt nach vier Kontakten

`MAX_RESOLUTIONS = 4`. Bleibt danach Bewegung uebrig, wird sie verworfen: der Ball kommt
minimal zu kurz, statt ungeprueft durch Geometrie zu rutschen. Bei 6 px Schrittweite ist
mehr als ein Kontakt pro Schritt ohnehin selten.

## Kein "gewonnen"-Zustand in der Maschine

Die Zustandsmaschine aus dem Plan endet bei `GameOver`. Nach dem letzten Level endet das
Spiel deshalb auf demselben Bildschirm, nur anders beschriftet: `Game.won` steuert
"Alle Level geschafft" gegen "Game Over". Ein eigener Zustand haette dieselben Uebergaenge
und dieselbe Highscore-Eingabe (M7) bekommen.

## Punkte kommen ausschliesslich aus zerstoerten Bloecken

Treffer auf einen Block mit HP 2 oder 3 geben nichts; die volle Punktzahl der Stufe fliesst
erst beim Zerstoeren, multipliziert mit der Combo zu diesem Zeitpunkt. Das ist im Test
festgehalten: die Summe der Ereignis-Punkte muss dem Score entsprechen.

## Leveldesign: Pensum statt Blockzahl

Die zehn Level sind nach der Trefferzahl gestaffelt, nicht nach der Blockzahl — ein
Level mit 34 Bloecken aus HP-3-Steinen ist mehr Arbeit als eines mit 60 aus HP-1.
Kurve: 38, 42, 44, 76, 90, 70, 72, 100, 128, 162. HP 2 kommt ab Level 4, HP 3 ab
Level 6 (Plan 1.5). Die Reihenfolge 6 bis 8 wurde getauscht, weil Baender mit 100
Treffern sonst vor Pyramide und Wabe gestanden haette.

Jede Reihe eines Levels hat genau zehn Eintraege, auch wenn sie ueberwiegend leer ist.
Eine kuerzere Reihe ist fast immer ein vergessenes Komma, kein Entwurf — der Parser
lehnt sie mit Reihe und Spalte im Fehlertext ab.

## Loesbarkeit wird gespielt, nicht behauptet

Der Test spielt alle zehn Level in Folge mit dem automatischen Spieler aus
`tests/helpers/auto-play.ts` durch (rund 0,5 s fuer alle zehn). Dessen Versatz bleibt
unter der halben Paddle-Breite, er faengt also jeden Ball: ein verlorenes Leben im Test
ist damit ein echter Fehler und kein Testartefakt, und genau das wird zugesichert.

## Power-ups im Detail (M5)

- **Verlängern heißt addieren.** Ein zweites Breit-Paddle bei 4 s Rest ergibt 16 s, nicht
  12 s. Die Wirkung selbst stapelt nicht: breiter als 150 px wird das Paddle nie,
  langsamer als 65 % kein Ball.
- **Lebensverlust und Levelstart setzen alles hart zurück:** Laufzeiten, Slow Motion
  (ohne Übergang), Kapseln und Schüsse im Feld. Ein neuer Ball soll in einem
  bekannten Zustand starten.
- **Multiball misst zur Senkrechten in Flugrichtung**, nicht immer nach oben: ein
  fallender Ball teilt sich in zwei fallende. Kein neuer Ball fliegt flacher als
  `BALL.maxBounceAngle`; stößt einer an die Grenze, verschiebt sich das Paar, der
  Abstand von 50° bleibt. Ein fast waagerechter Ball bräuchte sonst ewig.
- **Laserschüsse prüfen statisch, nicht swept.** 5,8 px pro Schritt gegen 20 px
  Blockhöhe. Überlappt ein Schuss mehrere Blöcke, trifft er den untersten. Laser-
  Zerstörungen zählen voll für Punkte und Combo.
- **Slow Motion setzt das Soll-Tempo aller Bälle**, auch neu entstandener Multiball-Bälle.
  Grundlage ist das Level-Tempo, gedeckelt bei `BALL.maxSpeed`.
- **Seed pro Partie.** `main.ts` übergibt `Date.now()`, Tests einen festen Wert. Die
  bestehenden Tests laufen mit `dropChance: 0`: der automatische Spieler folgt nur
  `balls[0]` und könnte bei Multiball legitim ein Leben verlieren, was der
  Lösbarkeitstest als Fehler wertet.

## Design-Integration (M6)

- **Trail aus der Flugrichtung, nicht aus einer Positions-Historie.** Sechs Segmente
  im Abstand von 6 px entgegen der aktuellen Geschwindigkeit. Direkt nach einem
  Abprall zeigt der Trail damit schon in die neue Richtung. Dafür gibt es keinen
  Zustand pro Ball, der bei Multiball oder Lebensverlust aufgeräumt werden müsste.
- **Partikel-Streuung:** Die Hälfte fliegt im Kegel ± 60° um die Aufprallrichtung,
  die andere Hälfte in alle Richtungen. „360°, gewichtet zur Aufprallrichtung“ lässt
  die Gewichtung offen. Die Richtung ist die des Balls **vor** dem Abprall, beim
  Laser nach oben.
- **Abschlussbildschirm ohne „Genauigkeit“.** Das Design zeigt Blöcke, Zeit,
  Genauigkeit und Multiplikator, definiert Genauigkeit aber nicht. Statt einer
  erfundenen Kennzahl steht dort **Power-ups gefangen**. Der Multiplikator ist der
  höchste, mit dem in diesem Level ein Block gezählt wurde.
- **„Level neu starten“ setzt den Score auf den Stand beim Levelstart zurück, die
  Leben nicht.** Sonst liessen sich verlorene Leben per Neustart zurückholen.
- **„Nochmal“ nach dem Spielende** startet direkt eine neue Partie
  (`gameOver → startGame`), ohne Umweg über das Menü.
- **Leertaste und Enter auf einem Button gehören dem Button.** `input/keyboard.ts`
  wertet sie dann nicht als Start, sonst liefe jede Overlay-Aktion doppelt.
  Overlays fokussieren beim Öffnen ihren Hauptbutton.
- **Das Overlay deckt genau das Canvas ab**, nicht den ganzen freien Platz. Das
  Startmenü ist ein eigener Bildschirm ohne HUD.
- **Das Menü verspricht keine Maussteuerung.** Der Hinweis im Design („← → oder Maus
  steuert“) ist durch „Keine Maussteuerung“ überholt.

## Speicher, Einstellungen, PWA (M7)

- **Top 10 statt Top 5.** Der Plan sah fünf Plätze vor, Design 6.7 und 6.5 („Platz 3
  von 10“) sind für zehn gestaltet. Visuelles nach Design.
- **Ein Schlüssel, alles untrusted.** `prisma.save` enthält Version, Einstellungen und
  Highscores. Kaputtes JSON ergibt den Grundzustand, ein kaputter Eintrag kostet nur
  sich selbst. Schlägt das Schreiben fehl (privater Modus), läuft das Spiel ohne
  Gedächtnis weiter.
- **Reduced Motion hängt am Attribut `data-reduced-motion`, nicht an der
  Media-Query.** Nur so kann der Schalter das System in **beide** Richtungen
  überstimmen. `null` in der Einstellung heißt „System folgen“. Der Schalter zeigt den
  wirksamen Zustand, auch wenn er vom System kommt.
- **Einstellungen und Highscores sind Unterseiten, keine Spielzustände.** Die
  Zustandsmaschine bleibt in `menu`, `paused` oder `gameOver`. „Zurück“ führt dorthin.
  Esc in den Einstellungen aus der Pause setzt das Spiel fort, wie überall.
- **Nach dem Speichern eines Highscores** zeigt das Spiel die Liste mit dem neuen
  Eintrag hervorgehoben. Das Formular erscheint pro Spielende nur einmal.
- **PWA mit `autoUpdate`.** Eine neue Version lädt still beim nächsten Start. Ein
  Update-Dialog mitten im Level wäre störender als eine Runde mit der alten Version.
- **Icons ohne C2PA-Metadaten.** Die Übergabe-SVGs tragen je rund 8 KB Signatur.
  `public/` enthält bereinigte Kopien, die PNG-Icons sind aus dem SVG gerendert.

## Fortsetzen und Zurücksetzen

- **Gespeichert wird der laufende Durchgang, nicht freigeschaltete Level.** Gespeichert
  werden Level, Punkte beim Levelstart und die aktuellen Leben (`run` im Spielstand).
  „Weiter“ im Menü setzt genau dort fort, auch nach dem Neuladen der Seite. Eine
  Levelauswahl hätte Punkte und Leben bedeutungslos gemacht, und die Highscores
  wären nicht mehr vergleichbar.
- **Nach „Level geschafft“ zeigt der Durchgang aufs nächste Level.** Wer nach
  Level 1 ins Menü geht, macht mit Level 2 weiter, nicht noch einmal mit Level 1.
- **Ein Level beginnt beim Fortsetzen von vorn**, wie bei „Level neu starten“. Die
  Leben werden laufend mitgeschrieben, damit sich verlorene Leben nicht per Neuladen
  zurückholen lassen.
- **Game Over und das letzte Level beenden den Durchgang.** Danach bietet das Menü
  wieder nur „Spielen“ an.
- **Die Leertaste im Menü tut dasselbe wie der Hauptbutton.** Mit offenem Durchgang
  setzt sie fort. Sonst würde ein Tastendruck ohne Fokus den Fortschritt
  überschreiben.
- **Zurücksetzen in den Einstellungen, mit Rückfrage im Button selbst.** Erst der
  zweite Klick löscht, wer woanders hinklickt, bricht ab. Es gibt keinen
  Browser-Dialog. Gelöscht wird nur der Durchgang, die Highscores bleiben.
  „Neues Spiel“ im Menü überschreibt ihn ebenfalls.

## Audio

- **Synthetisch, keine Dateien.** Oszillator plus Hüllkurve. Nichts zu laden, offline
  ohne Zutun, und die Rezepte stehen als Zahlen in `config.ts` (`SOUNDS`).
- **Ein Ton pro Art und Frame.** Zwei Blöcke an der Fuge oder acht Bälle an der Wand
  werden nicht achtfach laut. Beim Zerstören klingt der höchste Combo-Ton, die Tonleiter
  steigt um zwei Halbtöne pro Stufe.
- **Lautstärke quadratisch.** Der Regler bei 50 klingt etwa halb so laut, nicht kaum
  leiser als 100.
- **Ton erst nach einer Nutzergeste** (Browser-Regel). Töne davor fallen weg, statt
  sich anzustauen und beim ersten Klick gleichzeitig loszugehen.

## E2E-Tests und Veröffentlichung (M8)

- **Gegen den Produktionsbuild, nicht den Dev-Server.** `vite preview` liefert `dist/`
  aus, so wie GitHub Pages. Nur dort gibt es Service Worker und Manifest.
- **Über das DOM, nicht über Canvas-Pixel.** Overlays und HUD sind DOM, Rollen und
  Beschriftungen reichen für jeden Ablauf. Das Spiel bekommt keinen Test-Hook auf
  `window`; die Spiellogik ist durch die Unit-Tests abgedeckt.
- **Game Over mit virtueller Uhr.** Ein vorab gespeicherter Durchgang mit einem Leben,
  `page.clock` für festen Seed und Schnelllauf. Der Test dauert Sekunden und ist
  reproduzierbar.
- **Nur Chromium,** als Desktop und Pixel 7. Firefox und WebKit kosten in der CI viel
  Zeit und finden bei Canvas 2D und DOM-Overlays wenig Neues.
- **E2E gehört nicht zu `verify`.** Es braucht Build und Browser; die CI führt es als
  eigenen Job aus.
- **GitHub Pages** veröffentlicht bei jedem Push auf `main`, erst nach grünem `verify`.
  `base: './'` macht den Unterpfad `/<repo>/` ohne Einstellung möglich.

## Interface language (English and German)

_Written in English: from here on, repository text is English._

- **English is the default.** The README is English, so visitors from GitHub expect an
  English game. German players still get German: the setting "System" takes the first
  browser language the game speaks (`de-AT` counts as German), otherwise English.
- **All text lives in `src/ui/i18n.ts`**, one table per language. The `Strings` type
  forces both tables to provide every key, so a missing translation is a type error.
  Plural forms are functions (`1 life`, `3 lives`).
- **The language is a setting like the theme** (System / English / Deutsch) and applies
  at once: the open screen redraws, the HUD relabels, `<html lang>` follows. Language
  names stay in their own language, so the way back is always readable.
- **Numbers follow the language:** `18,600` in English, `18.600` in German.
- **The inline bootstrap in `index.html` sets `lang`** before the first paint, with the
  same rule as `resolveLocale`. The manifest is English; it cannot switch languages.
- **E2E tests run with an English browser** (`locale: 'en-US'`); `language.spec.ts`
  covers German, switching, and the English fallback for other languages.
- Level names in the level files stay German; they are not shown in the interface.

## Offen (Balancing, keine Blocker)

- **`BALL.maxSpeed` = 720 px/s wird nie erreicht.** 420 × 1,04⁹ = 598 px/s in Level 10.
  Die Grenze bleibt als Sicherheitsnetz (Slow-Motion-Rücksetzung, künftiges Tuning). Wenn
  Level 10 schneller sein soll, ist `speedPerLevel` = 1,06 der Hebel (≈ 709 px/s).
- **12 % Drop-Chance** ergibt bei ~55 Blöcken rund 6–7 Kapseln pro Level. Nach dem ersten
  spielbaren Level (M3) prüfen, ob das zu viel ist.

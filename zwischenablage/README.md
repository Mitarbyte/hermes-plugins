# zwischenablage

Strg+C auf deinem Rechner, Strg+V im Bot Screen – und umgekehrt. Am Mac mit Cmd+C/Cmd+V.

Getestet mit Hermes Desktop v0.23.1 (Windows) und Hermes v0.23.0–v0.23.6 auf Linux. Unter v1.0.0 lassen sich
Plugin und VM-Schnittstelle installieren und aufrufen; das Kopieren aus dem Bot Screen ist dort noch
nicht durchgetestet. Am Mac ist die Tastenlogik nur per Emulation geprüft.

## Warum

Die Desktop-App gibt die Zwischenablage nicht an den Bot Screen weiter:

- **Rein:** Der Bildschirm-Viewer (noVNC) fängt Strg+V ab, bevor der Browser das `paste`-Event auslöst.
  Die App schickt deinen Text deshalb nie, im Bot Screen landet der alte Inhalt.
  Upstream: [Issue #135262](https://github.com/NousResearch/hermes-agent/issues/135262),
  [PR #135277](https://github.com/NousResearch/hermes-agent/pull/135277).
- **Raus:** Der Bot Screen schickt seine Zwischenablage absichtlich an niemanden (`-SendCutText=0`),
  damit Zuschauer nicht mitlesen.
  Upstream: [Issue #154571](https://github.com/NousResearch/hermes-agent/issues/154571).

Sobald Hermes das selbst kann, wird dieses Plugin überflüssig.

## Wie

- **Rein** (nur Desktop-App): Das Plugin hält Strg+V kurz vor noVNC an. Der Browser löst `paste` aus,
  die App schickt deinen Text selbst – nur wenn du den Bot Screen steuerst. Danach reicht das Plugin
  Strg+V an den Bot Screen weiter.
- **Raus:** Nach Strg+C/Strg+X im Bot Screen holt das Plugin den Text über `GET /api/plugins/zwischenablage/clip`
  und legt ihn in die Zwischenablage deines Rechners. Die API gibt ihn nur heraus, solange ein Mensch den
  Bot Screen steuert; was der Agent allein kopiert, bleibt im Bot Screen. Kopierst du per Kontextmenü,
  holt das Plugin den Text, sobald die Maus den Bot Screen verlässt.
- **Mac:** Cmd käme im Linux-Bot-Screen als Super/Alt an. Das Plugin schickt Cmd+C/V/X als Strg+C/V/X.

Nur Text, bis 256 KiB.

## Teile

| Ordner | Läuft | Aufgabe | Gilt für |
|---|---|---|---|
| `desktop/plugin.js` | Desktop-App auf deinem Rechner | Strg+V durchreichen, Text in deine Zwischenablage legen | die ganze App, alle Profile |
| `dashboard/plugin_api.py`, `clip_get.py` | Hermes auf dem Rechner mit dem Bot Screen (Linux) | Zwischenablage des Bot Screens lesen | **nur das Profil, in dem es eingeschaltet ist** |

Beide Teile werden gebraucht. Ist die App mit einem entfernten Hermes verbunden, installierst du den
Desktop-Teil in der App und den Rest auf dem entfernten Rechner.

**Wichtig:** Die App fragt `/clip` bei dem Profil an, das sie gerade als Ziel führt – nicht unbedingt bei dem,
dessen Bot Screen offen ist. Schalte den Hermes-Teil deshalb in **allen** Profilen ein. Die Route sucht
selbst über alle Profile den Bot Screen, den gerade ein Mensch steuert.

## Installieren

1. **Desktop-App:** Link öffnen (Windows: Win+R, einfügen, Enter; Mac: in die Adresszeile des Browsers):

   ```
   hermes://plugin/install?repo=Mitarbyte/hermes-plugins/zwischenablage&enable=1
   ```

   Der Dialog installiert immer beide Teile: den Desktop-Teil in die App, den Hermes-Teil in das unter
   **Install for profile** gewählte Profil. „Unverified“ ist normal. Nicht **Install here** auf der
   Plugins-Seite benutzen – der Knopf verliert den Unterordner („No agent or desktop plugin artifacts found“).

2. **Alle übrigen Profile** (auf dem Rechner, auf dem Hermes läuft – oder diesen Befehl wörtlich dem
   eigenen Hermes-Agenten geben und die Sicherheitsabfrage bestätigen):

   ```sh
   P=Mitarbyte/hermes-plugins/zwischenablage; for p in default $(ls ~/.hermes/profiles | grep -v '^_'); do hermes -p $p plugins install $P --enable || hermes -p $p plugins enable zwischenablage; done
   ```

   Eine frei formulierte Bitte („installier das in allen Profilen“) erledigt ein Agent erfahrungsgemäß nur
   im Default-Profil.

3. **Prüfen:**

   ```sh
   for c in ~/.hermes/config.yaml ~/.hermes/profiles/*/config.yaml; do grep -q "^\s*- zwischenablage" $c && echo "an:  $c" || echo "AUS: $c"; done
   ```

## Benutzen

1. Im Bot Screen auf **Übernehmen** klicken. Solange der Agent steuert, geht nichts rein und nichts raus.
2. Rein: Text am Rechner kopieren, in den Bot Screen klicken, Strg+V (Mac: Cmd+V).
3. Raus: Text im Bot Screen markieren, Strg+C (Mac: Cmd+C), am Rechner einfügen.

## Wenn etwas nicht klappt

Klappt das Rausholen nicht, zeigt die App oben rechts eine Meldung „Zwischenablage Bot Screen“:

| Meldung | Bedeutung | Abhilfe |
|---|---|---|
| Der Agent steuert den Bot Screen | Lease liegt beim Agenten | Im Bot Screen **Übernehmen** |
| Kein laufender Bot Screen gefunden | Kein Bot Screen läuft (auch: wurde gestoppt) | Bot Screen öffnen, übernehmen |
| Die Zwischenablage im Bot Screen ist leer | Nichts kopiert | Erneut kopieren |
| Der kopierte Text ist größer als 256 KiB | Grenze des Bot Screens | Kleinere Stücke kopieren |
| Die Zwischenablage im Bot Screen antwortet nicht | Lesen hat zu lange gedauert | Noch einmal Strg+C |
| VM-Schnittstelle antwortet nicht / `404 Plugin not found` | Hermes-Teil fehlt im Profil, das die App gerade fragt | Schritt 2 aus „Installieren“ |
| Die App hat das Schreiben in deine Zwischenablage abgelehnt | Betriebssystem/App blockiert | App neu starten |

Weitere Fälle:

- **Rein geht, raus nicht:** fast immer fehlt der Hermes-Teil in einem Profil (Schritt 2).
- **Rein geht auch ohne Plugin:** Unter Windows liegt noch ein alter Ordner
  `%LOCALAPPDATA%\hermes\desktop-plugins\zwischenablage`, den die App nicht entfernt. Löschen, App neu starten.
- **Nichts passiert, keine Meldung:** Desktop-Teil fehlt. Link aus Schritt 1 erneut öffnen.

## Aktualisieren

- Hermes-Teil, je Profil: `hermes -p <profil> plugins update zwischenablage`. Neuer Python-Code greift nach
  einem Neustart des Dashboards bzw. des Plugin-Hosts.
- Desktop-Teil aktualisiert sich nicht selbst: Link mit `&force=1` erneut öffnen.

## Entfernen

- Desktop-App: Capabilities → Plugins → zwischenablage entfernen, App neu starten.
- Hermes, je Profil: `hermes -p <profil> plugins remove zwischenablage`.

## Entwickeln

1. Syntax prüfen: `cp desktop/plugin.js /tmp/p.mjs && node --check /tmp/p.mjs`, dann
   `hermes plugins validate ./zwischenablage`.
2. Listener und Timer nur über `ctx.addEventListener`/`ctx.setTimeout`, sonst überleben sie einen Reload.
3. Der Desktop-Teil ist app-weit: nach Strg+C immer schreiben, nie gegen den zuletzt geholten Text
   deduplizieren (derselbe Text aus einem zweiten Profil ginge sonst verloren).
4. Die Zwischenablage liest `clip_get.py` in einem eigenen Prozess (Tk, `DISPLAY`/`XAUTHORITY` aus
   `bot-desktop/env`), nie im Dashboard-Prozess.

## Voraussetzungen

- Hermes mit Bot Screen (Linux, Xvnc)
- Python von Hermes mit `tkinter`

## Änderungen

- **0.1.1** (12/2026) – Gestoppter Bot Screen meldet „Kein laufender Bot Screen“ statt „leer“ (prüft den
  Launcher wie Hermes selbst; v0.23–v1.0.3).
- **0.1.0** (11/2026) – Rein und raus, Mac-Tasten, Meldungen nach fehlgeschlagenem Rausholen, Suche des
  gesteuerten Screens über alle Profile.

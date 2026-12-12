# ki-os

Die KI-OS-Oberfläche in der Hermes-Desktop-App: Seite **Mein KI-OS** (Arbeitsplätze, Skills, Artefakte, Automatisierungen),
Reiter **KI-OS** neben „Files“, Farben und Logo deines KI-OS.

Funktioniert nur mit einer Verbindung zu einem KI-OS-Server von mitarbyte. Die Daten und die Marke kommen von dort.

## Installieren

```
hermes://plugin/install?repo=Mitarbyte/hermes-plugins/ki-os&enable=1
```

Im Installationsdialog auf **Install** klicken. Danach steht „Mein KI-OS“ in der Seitenleiste.

Wer das Plugin vorher von Hand nach `<HERMES_HOME>/desktop-plugins/ki-os/` kopiert hat, löscht diesen Ordner zuerst,
sonst meldet die App `duplicate id`. Updates kommen nicht von selbst: denselben Link mit `&force=1` öffnen.

## Mehrere Verbindungen

Ist die App mit mehreren KI-OS-Servern verbunden, steht oben auf „Mein KI-OS“ eine Auswahl. Sie schaltet das Fenster auf
den gewählten Server um; Seite, Leiste und Farben folgen.

## Teile

| Ordner | Läuft | Aufgabe |
|---|---|---|
| `desktop/plugin.js` | Desktop-App auf deinem Rechner | Oberfläche |

Nur der Desktop-Teil. Den Server-Teil (Plugin `ki-os`) bringt der KI-OS-Server selbst mit; auf dem Rechner wird kein
Agent-Plugin installiert.

Quelle ist die Vorlage im KI-OS-Template (`engines/hermes/oberflaeche/plugin.js`), hierher kopiert mit
`scripts/oberflaeche-veroeffentlichen.sh`. Hier nicht direkt ändern.

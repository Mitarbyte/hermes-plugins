# fenstertitel

Die Hermes-Desktop-App zeigt im Fenstertitel den Namen der offenen Sitzung, z. B. „Kirchfeldstraße 11 · Hermes“.

## Warum

Ohne das Plugin heißt das Fenster immer nur „Hermes“. Zeiterfassungen, die nach Fenstertitel zuordnen (Timing, RescueTime u. a.),
sehen dann nicht, an welchem Projekt du in Hermes arbeitest. Mit dem Plugin ordnen sie wieder selbst zu, schon beim Klick auf
eine andere Sitzung.

## Wie

- Bei jedem Sitzungswechsel und jeder Umbenennung liest das Plugin den Titel aus der Sitzungsliste (`session.list`) und setzt
  `document.title`. Electron übernimmt das in den Fenstertitel.
- Neuer Chat ohne Sitzung: nur „Hermes“.
- Nur lesend, ändert nichts an Sitzungen. `session.title` wird bewusst nicht verwendet: Die App behandelt es als Umbenennung.
- ⌘K / Strg+K → **„Fenstertitel: Status anzeigen“** zeigt den aktuellen Titel und einen eventuellen Fehler.

## Teile

| Ordner | Läuft | Aufgabe |
|---|---|---|
| `desktop/plugin.js` | Desktop-App auf deinem Rechner | Fenstertitel setzen |

Nur der Desktop-Teil, kein Agent-Plugin: Auf dem Rechner, auf dem Hermes läuft, wird nichts installiert. `plugin.yaml` trägt nur die Metadaten. Im Installationsdialog auf **Install** klicken.

## Installieren

```
hermes://plugin/install?repo=Mitarbyte/hermes-plugins/fenstertitel&enable=1
```

Wer das Plugin vorher von Hand nach `<HERMES_HOME>/desktop-plugins/fenstertitel/` kopiert hat, löscht diesen Ordner zuerst,
sonst meldet die App `duplicate id`. Updates kommen nicht von selbst: denselben Link mit `&force=1` öffnen.

## Getestet

Hermes Desktop 0.23.6 (macOS, mit Timing) und 1.0.0 (Windows), jeweils gegen ein entferntes Hermes.

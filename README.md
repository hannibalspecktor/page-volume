# Page Volume

[Deutsch](README.md) | [English](README.en.md)

Firefox-WebExtension zur Regelung der Lautstärke von Audio- und Videoelementen
pro Website.

Der Quelltext liegt im Ordner `Page-Volume`.

## Lizenz

Copyright (C) 2026 Hannibal Specktor.

Dieses Projekt steht unter der GNU General Public License, Version 3, ausschließlich
(GPL-3.0-only). Der vollständige Lizenztext befindet sich in `LICENSE`.

## Versionshinweise

### 1.0.3

- Benennt das Add-on in „Page Volume“ um.

### 1.0.2

- Vergrößert das gelbe Lautsprechersymbol.

### 1.0.1

- Fügt ein Lautsprechersymbol für die Symbolleiste und das Popup hinzu.
- Ergänzt eine Schaltfläche zum Zurücksetzen auf 100 %.

## Quelltext erstellen

### Voraussetzungen

- Windows, macOS oder Linux
- Python 3.8 oder neuer
- Keine weiteren Programme oder Python-Pakete erforderlich. Das Buildskript
  verwendet ausschließlich die Python-Standardbibliothek; Node.js und npm
  werden nicht benötigt.

Python kann für Windows von <https://www.python.org/downloads/> installiert
werden. Unter macOS und Linux kann eine vorhandene Python-3-Installation oder
der jeweilige System-Paketmanager verwendet werden.

### Build

Im Verzeichnis mit `build.py` ausführen:

```sh
python3 build.py
```

Unter Windows kann stattdessen folgender Befehl verwendet werden:

```powershell
py -3 build.py
```

Das Skript erstellt im Unterverzeichnis `dist`:

- `Page-Volume.xpi` – das installierbare Firefox-Add-on
- `Page-Volume-source.zip` – dieses Quelltextpaket

Für einen anderen Ausgabeordner kann dieser als erstes Argument angegeben
werden, zum Beispiel `python3 build.py /tmp/page-volume-build`.

Die XPI enthält die unveränderten Laufzeitdateien `manifest.json`,
`background.js`, `content.js`, `popup.html`, `popup.css`, `popup.js` und das
Lautsprechersymbol `icons/speaker.svg` sowie PNG-App-Symbole in den Größen 48,
64, 96 und 128 Pixel. `icons/icon-64.png` und `icons/icon-128.png` eignen sich
auch als Add-on-Symbole im Mozilla Add-ons Developer Hub.
Das Buildskript kopiert diese Dateien direkt in das Archiv; es gibt keine
Transpilation, Minifizierung, generierten Quelldateien oder externen
Bibliotheken.

## Add-on-Dateien

- `manifest.json`: WebExtension-Metadaten und Berechtigungen
- `background.js`: speichert Lautstärke-Einstellungen lokal pro Website
- `content.js`: verarbeitet Audio- und Videoelemente der Seite
- `popup.html`, `popup.css`, `popup.js`: Benutzeroberfläche des Reglers
- `icons/speaker.svg`: Symbol im Popup und in der Firefox-Symbolleiste
- `icons/icon-*.png`: PNG-Symbole für Manifest und Mozilla Add-ons Developer Hub
- `LICENSE`: Lizenztext (GPL-3.0-only)
- `build.py`: erstellt XPI und Quelltextpaket

## Sicherheit

Der CodeQL-Workflow prüft JavaScript bei Pushes und Pull Requests gegen `main`
sowie wöchentlich. Dependabot aktualisiert GitHub-Actions-Abhängigkeiten.

Mit der GitHub CLI und Admin-Rechten für das Repository lassen sich weitere
Schutzfunktionen prüfen und einzeln aktivieren. Ohne Argumente öffnet sich ein
interaktives Menü:

```sh
gh auth login --hostname github.com
./github-secure
```

Für die nicht-interaktive Nutzung:

```sh
./github-secure check
./github-secure enable secret-scanning
./github-secure enable
```

`github-secure` verwaltet Dependabot-Warnungen und Sicherheitsupdates,
Secret Scanning mit Push Protection sowie private Sicherheitsmeldungen. Das
Menü kann außerdem einen CodeQL-Scan starten. `check` zeigt, ob die lokalen
Workflow- und Dependabot-Konfigurationen vorhanden sind.

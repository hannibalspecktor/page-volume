# Page Volume

[Deutsch](README.md) | [English](README.en.md)

A Firefox WebExtension for controlling the volume of audio and video elements
on a per-website basis.

The source code is in the `Page-Volume` directory.

## License

Copyright (C) 2026 Hannibal Specktor.

This project is distributed under the GNU General Public License, version 3
only (GPL-3.0-only). The full license text is in `LICENSE`.

## Changelog

### 1.0.3

- Renames the add-on to "Page Volume".

### 1.0.2

- Enlarges the yellow speaker icon.

### 1.0.1

- Adds a speaker icon to the toolbar and popup.
- Adds a button to reset the volume to 100%.

## Build from source

### Requirements

- Windows, macOS, or Linux
- Python 3.8 or later
- No other programs or Python packages are required. The build script uses
  only the Python standard library; Node.js and npm are not needed.

Python can be installed on Windows from <https://www.python.org/downloads/>.
On macOS and Linux, use an existing Python 3 installation or the system package
manager.

### Build

Run this in the directory containing `build.py`:

```sh
python3 build.py
```

On Windows, you can use:

```powershell
py -3 build.py
```

The script creates these files in the `dist` subdirectory:

- `Page-Volume.xpi` - the installable Firefox add-on
- `Page-Volume-source.zip` - the source package

To use a different output directory, pass it as the first argument, for
example `python3 build.py /tmp/page-volume-build`.

The XPI contains the unmodified runtime files `manifest.json`, `background.js`,
`content.js`, `popup.html`, `popup.css`, `popup.js`, the speaker icon
`icons/speaker.svg`, and PNG app icons in sizes 48, 64, 96, and 128.
`icons/icon-64.png` and `icons/icon-128.png` can also be used as add-on icons
in Mozilla's Add-ons Developer Hub. The build script copies these files
directly into the archive; there is no transpilation, minification, generated
source, or external library.

## Add-on files

- `manifest.json`: WebExtension metadata and permissions
- `background.js`: stores volume settings locally for each website
- `content.js`: processes audio and video elements on the page
- `popup.html`, `popup.css`, `popup.js`: volume slider interface
- `icons/speaker.svg`: icon in the popup and Firefox toolbar
- `icons/icon-*.png`: PNG icons for the manifest and Mozilla Add-ons Developer Hub
- `LICENSE`: license text (GPL-3.0-only)
- `build.py`: creates the XPI and source package

## Security

The CodeQL workflow scans JavaScript on pushes and pull requests to `main`, and
weekly. Dependabot updates GitHub Actions dependencies.

With the GitHub CLI and repository admin access, you can check and enable
security features individually. Running the script without arguments opens an
interactive menu:

```sh
gh auth login --hostname github.com
./github-secure
```

For non-interactive use:

```sh
./github-secure check
./github-secure enable secret-scanning
./github-secure enable
```

`github-secure` manages Dependabot alerts and security updates, secret scanning
with push protection, and private vulnerability reporting. The menu can also
start a CodeQL scan. `check` shows whether the local workflow and Dependabot
configurations are present.

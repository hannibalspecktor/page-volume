#!/usr/bin/env python3
# Copyright (C) 2026 Hannibal Specktor
# SPDX-License-Identifier: GPL-3.0-only

import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
RUNTIME_FILES = (
    "manifest.json",
    "background.js",
    "content.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "_locales/en/messages.json",
    "_locales/de/messages.json",
    "icons/icon-48.png",
    "icons/icon-64.png",
    "icons/icon-96.png",
    "icons/icon-128.png",
    "icons/speaker.svg",
)
SOURCE_FILES = ("README.md", "README.en.md", "LICENSE", "build.py", *RUNTIME_FILES)
ARCHIVE_TIME = (2020, 1, 1, 0, 0, 0)


def write_archive(output, files):
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(files):
            path = ROOT / name
            info = ZipInfo(name, ARCHIVE_TIME)
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        corrupt_file = archive.testzip()
        if corrupt_file:
            raise RuntimeError(f"Archivprüfung fehlgeschlagen: {corrupt_file}")


def increment_patch_version(version):
    parts = version.split(".")
    if len(parts) != 3 or not all(part.isascii() and part.isdecimal() for part in parts):
        raise ValueError(f"Unerwartetes Versionsformat: {version}")
    parts[2] = str(int(parts[2]) + 1)
    return ".".join(parts)


def main():
    for name in SOURCE_FILES:
        if not (ROOT / name).is_file():
            raise FileNotFoundError(f"Quelldatei fehlt: {name}")

    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("manifest_version") != 2:
        raise ValueError("Unerwartete Manifest-Version")
    manifest["version"] = increment_patch_version(manifest["version"])
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    output_dir = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "dist"
    write_archive(output_dir / "Page-Volume.xpi", RUNTIME_FILES)
    write_archive(output_dir / "Page-Volume-source.zip", SOURCE_FILES)
    print(f"Erstellt: {output_dir / 'Page-Volume.xpi'}")
    print(f"Erstellt: {output_dir / 'Page-Volume-source.zip'}")


if __name__ == "__main__":
    main()

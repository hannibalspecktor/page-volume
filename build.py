#!/usr/bin/env python3
# Copyright (C) 2026 Hannibal Specktor
# SPDX-License-Identifier: GPL-3.0-only

import json
import subprocess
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


def version_parts(version):
    parts = version.split(".")
    if len(parts) != 3 or not all(part.isascii() and part.isdecimal() for part in parts):
        raise ValueError(f"Unerwartetes Versionsformat: {version}")
    return tuple(int(part) for part in parts)


def normalized_runtime_file(name, content):
    if name != "manifest.json":
        return content
    manifest = json.loads(content)
    manifest.pop("version", None)
    return json.dumps(manifest, ensure_ascii=False, sort_keys=True).encode("utf-8")


def previous_xpi_version(output_dir):
    previous_xpi = output_dir / "Page-Volume.xpi"
    if not previous_xpi.is_file():
        return None
    with ZipFile(previous_xpi) as archive:
        return json.loads(archive.read("manifest.json"))["version"]


def previous_runtime_files(output_dir, version):
    previous_xpi = output_dir / "Page-Volume.xpi"
    if previous_xpi.is_file():
        with ZipFile(previous_xpi) as archive:
            names = set(archive.namelist())
            return {name: archive.read(name) for name in RUNTIME_FILES if name in names}

    tag = f"v{version}"
    result = subprocess.run(
        ["git", "rev-parse", "--verify", f"refs/tags/{tag}"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )
    if result.returncode:
        return None

    files = {}
    for name in RUNTIME_FILES:
        result = subprocess.run(
            ["git", "show", f"{tag}:{name}"],
            cwd=ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if result.returncode == 0:
            files[name] = result.stdout
    return files


def runtime_files_changed(previous_files):
    if previous_files is None:
        return None
    for name in RUNTIME_FILES:
        previous = previous_files.get(name)
        current = (ROOT / name).read_bytes()
        if previous is None or normalized_runtime_file(name, previous) != normalized_runtime_file(name, current):
            return True
    return False


def main():
    for name in SOURCE_FILES:
        if not (ROOT / name).is_file():
            raise FileNotFoundError(f"Quelldatei fehlt: {name}")

    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("manifest_version") != 2:
        raise ValueError("Unerwartete Manifest-Version")

    output_dir = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "dist"
    xpi_version = previous_xpi_version(output_dir)
    if xpi_version is not None and version_parts(xpi_version) > version_parts(manifest["version"]):
        manifest["version"] = xpi_version
        print(f"Vorhandene XPI-Version {xpi_version} übernommen; kein Versionsrückgang.")

    next_version = increment_patch_version(manifest["version"])
    previous_files = previous_runtime_files(output_dir, manifest["version"])
    runtime_changed = runtime_files_changed(previous_files)
    if runtime_changed is True:
        manifest["version"] = next_version
        print(f"Runtime-Dateien geändert; Version auf {next_version} erhöht.")
    elif runtime_changed is None:
        print(f"Kein Vergleichsstand verfügbar; Version bleibt {manifest['version']}.")
    else:
        print(f"Keine Runtime-Codeänderung; Version bleibt {manifest['version']}.")

    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    write_archive(output_dir / "Page-Volume.xpi", RUNTIME_FILES)
    write_archive(output_dir / "Page-Volume-source.zip", SOURCE_FILES)
    print(f"Erstellt: {output_dir / 'Page-Volume.xpi'}")
    print(f"Erstellt: {output_dir / 'Page-Volume-source.zip'}")


if __name__ == "__main__":
    main()

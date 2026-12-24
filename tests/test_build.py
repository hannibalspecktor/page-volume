import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

import build


class BuildVersionTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.root = Path(self.temp_dir.name)
        self.output_dir = self.root / "dist"
        self.output_dir.mkdir()

        for name in build.SOURCE_FILES:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            if name == "manifest.json":
                content = {
                    "manifest_version": 2,
                    "version": "1.0.13",
                }
                path.write_text(json.dumps(content), encoding="utf-8")
            else:
                path.write_bytes(b"baseline")

        self.root_patch = patch.object(build, "ROOT", self.root)
        self.root_patch.start()
        self.addCleanup(self.root_patch.stop)

    def build_with(self, version):
        manifest_path = self.root / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest["version"] = version
        manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
        with patch.object(sys, "argv", ["build.py", str(self.output_dir)]):
            build.main()

    def manifest_version(self):
        return json.loads((self.root / "manifest.json").read_text(encoding="utf-8"))["version"]

    def write_previous_xpi(self, version):
        manifest_path = self.root / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest["version"] = version
        manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
        with ZipFile(self.output_dir / "Page-Volume.xpi", "w") as archive:
            for name in build.RUNTIME_FILES:
                archive.write(self.root / name, name)

    def test_runtime_change_bumps_once_against_previous_xpi(self):
        self.write_previous_xpi("1.0.13")
        (self.root / "content.js").write_bytes(b"changed")

        self.build_with("1.0.13")
        self.assertEqual(self.manifest_version(), "1.0.14")
        self.build_with("1.0.14")
        self.assertEqual(self.manifest_version(), "1.0.14")

    def test_restore_of_older_manifest_does_not_downgrade_existing_xpi(self):
        self.write_previous_xpi("1.0.14")

        self.build_with("1.0.13")

        self.assertEqual(self.manifest_version(), "1.0.14")
        with ZipFile(self.output_dir / "Page-Volume.xpi") as archive:
            self.assertEqual(json.loads(archive.read("manifest.json"))["version"], "1.0.14")


if __name__ == "__main__":
    unittest.main()

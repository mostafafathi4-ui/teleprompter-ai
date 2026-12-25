#!/usr/bin/env python3
"""Fetch the Ubuntu packages a Tauri build needs and unpack them into a prefix,
so Rust builds run in a container without root."""
import gzip
import io
import os
import re
import subprocess
import sys
import urllib.request

BASE = "http://archive.ubuntu.com/ubuntu"
SUITES = ["noble", "noble-updates"]
COMPONENTS = ["main", "universe"]
ARCHES = ["amd64", "all"]
PREFIX = "/tmp/uidx/sysroot"
DEBS = "/tmp/uidx/debs"

ROOTS = [
    "libwebkit2gtk-4.1-dev",
    "libgtk-3-dev",
    "libasound2-dev",
    "libsoup-3.0-dev",
    "libjavascriptcoregtk-4.1-dev",
    "librsvg2-dev",
    "libssl-dev",
    "libxdo-dev",
    "libayatana-appindicator3-dev",
    "libxkbcommon-dev",
    "libwayland-dev",
    "libx11-dev",
    "libxcb1-dev",
    "libglib2.0-dev",
    "libcairo2-dev",
    "libpango1.0-dev",
    "libgdk-pixbuf-2.0-dev",
]


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as response:
        return response.read()


def index() -> dict:
    packages = {}
    for suite in SUITES:
        for component in COMPONENTS:
            for arch in ARCHES:
                url = f"{BASE}/dists/{suite}/{component}/binary-{arch}/Packages.gz"
                try:
                    raw = fetch(url)
                except Exception as error:  # noqa: BLE001
                    print(f"skip {url}: {error}", file=sys.stderr)
                    continue
                text = gzip.decompress(raw).decode("utf-8", "replace")
                for block in text.split("\n\n"):
                    entry = {}
                    for line in block.split("\n"):
                        if not line or line.startswith(" "):
                            continue
                        key, _, value = line.partition(": ")
                        entry[key] = value
                    name = entry.get("Package")
                    if name and name not in packages:
                        packages[name] = entry
    return packages


def deps_of(entry: dict) -> list:
    names = []
    for field in ("Depends", "Pre-Depends"):
        for part in entry.get(field, "").replace("\n", " ").split(","):
            first = part.split("|")[0].strip()
            name = re.split(r"[\s(:]", first)[0].strip()
            if name:
                names.append(name)
    return names


def main() -> None:
    packages = index()
    print(f"indexed {len(packages)} packages")
    os.makedirs(DEBS, exist_ok=True)
    os.makedirs(PREFIX, exist_ok=True)
    seen, queue, missing = set(), list(ROOTS), []
    while queue:
        name = queue.pop()
        if name in seen:
            continue
        seen.add(name)
        entry = packages.get(name)
        if entry is None:
            missing.append(name)
            continue
        queue.extend(deps_of(entry))
    print(f"resolved {len(seen)} packages, missing {len(missing)}: {missing[:10]}")
    downloaded = 0
    for name in sorted(seen):
        entry = packages.get(name)
        if entry is None:
            continue
        filename = entry.get("Filename")
        if not filename:
            continue
        target = os.path.join(DEBS, os.path.basename(filename))
        if not os.path.exists(target):
            try:
                data = fetch(f"{BASE}/{filename}")
            except Exception as error:  # noqa: BLE001
                print(f"download failed {name}: {error}", file=sys.stderr)
                continue
            with open(target, "wb") as handle:
                handle.write(data)
            downloaded += 1
        subprocess.run(["dpkg-deb", "-x", target, PREFIX], check=True)
    print(f"downloaded {downloaded} new packages into {DEBS}, unpacked into {PREFIX}")


if __name__ == "__main__":
    main()

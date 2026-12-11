"""Bounded, read-only verification of evidence and release ZIPs."""

import hashlib
import re
import shutil
import stat
import zipfile
from pathlib import Path, PurePosixPath

from observation import Hold, MAX_RESPONSE, strict_json

MAX_ENTRIES = 12_000
MAX_MEMBER = 2 * 1024**3
MAX_TOTAL = 6 * 1024**3
DIGEST = re.compile(r"[0-9a-f]{64}\Z")
DEVICE = re.compile(r"(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\..*)?\Z", re.I)
REQUIRED_RUNTIME = (
    "index.html", "build-info.json", "PLAY-DRAGON-DEFENSE.cmd",
    "tools/launch-integration-preview.py", "tools/windows-preview-server.py",
    "broad-street/park13-integration/park13-background.mjs",
    "broad-street/park13-integration/park13-polygon-overlap.mjs",
    "vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
)


def safe_path(name):
    return isinstance(name, str) and 0 < len(name) <= 400 and not any(
        part in {"", ".", ".."} or part.endswith((".", " ")) or DEVICE.fullmatch(part)
        or any(ord(c) < 32 or c in '\\:<>|"*?' for c in part)
        for part in name.split("/")
    )


def archive_members(archive):
    members = {}
    names = {}
    file_names = set()
    parent_names = set()
    total = 0
    infos = archive.infolist()
    if not 1 <= len(infos) <= MAX_ENTRIES:
        raise Hold("ZIP entry count is outside the supported range")
    for entry in infos:
        is_dir = entry.is_dir()
        name = entry.filename.removesuffix("/") if is_dir else entry.filename
        key = name.casefold()
        file_type = stat.S_IFMT(entry.external_attr >> 16)
        if (
            not safe_path(name) or entry.orig_filename != entry.filename
            or file_type not in {0, stat.S_IFDIR if is_dir else stat.S_IFREG}
            or entry.flag_bits & 1 or key in names
            or entry.compress_type not in {zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED}
        ):
            raise Hold(f"Unsafe, duplicate or unsupported ZIP entry: {name!r}")
        names[key] = name
        if is_dir:
            parent_names.add(key)
            if entry.file_size:
                raise Hold(f"ZIP directory contains payload bytes: {name!r}")
        else:
            file_names.add(key)
            total += entry.file_size
            if entry.file_size > MAX_MEMBER or total > MAX_TOTAL:
                raise Hold("ZIP payload exceeded its size limit")
            members[name] = entry
        for parent in PurePosixPath(name).parents:
            if parent != PurePosixPath("."):
                parent_names.add(str(parent).casefold())
    if parent_names & file_names:
        raise Hold("ZIP path is both a file and a directory")
    return members


def read_member_json(archive, members, name):
    entry = members.get(name)
    if entry is None:
        raise Hold(f"Missing ZIP entry: {name}")
    if entry.file_size > MAX_RESPONSE:
        raise Hold(f"ZIP JSON entry exceeds its size limit: {name}")
    with archive.open(entry) as stream:
        raw = stream.read(MAX_RESPONSE + 1)
    if len(raw) > MAX_RESPONSE:
        raise Hold(f"ZIP JSON entry exceeds its size limit: {name}")
    data = strict_json(raw)
    if not isinstance(data, dict):
        raise Hold(f"Expected a JSON object in {name}")
    return data, hashlib.sha256(raw).hexdigest()


def inventory_check(archive, members, inventory, excluded=()):
    if not isinstance(inventory, dict) or not inventory:
        raise Hold("ZIP manifest has no usable file inventory")
    missing = sorted(inventory.keys() - members.keys())
    unlisted = sorted(members.keys() - inventory.keys() - set(excluded))
    if missing or unlisted or inventory.keys() & set(excluded):
        raise Hold(f"ZIP inventory mismatch. Missing {missing[:8]}. Unlisted {unlisted[:8]}.")
    for name, declared in inventory.items():
        entry = members[name]
        if (
            not isinstance(declared, dict) or type(declared.get("bytes")) is not int
            or not isinstance(declared.get("sha256"), str) or not DIGEST.fullmatch(declared["sha256"])
            or declared["bytes"] != entry.file_size
        ):
            raise Hold(f"Missing or incorrect inventory size or digest: {name}")
        sha = hashlib.sha256()
        with archive.open(entry) as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                sha.update(chunk)
        if sha.hexdigest() != declared["sha256"]:
            raise Hold(f"ZIP member SHA-256 mismatch: {name}")


def copy_member(archive, entry, target):
    with archive.open(entry) as stream, Path(target).open("xb") as out:
        shutil.copyfileobj(stream, out, length=1024 * 1024)


def package_check(path, source, manifest_sha=None, build=None, required=(), zip_digest=None):
    with Path(path).open("rb") as stream, zipfile.ZipFile(stream) as archive:
        entries = archive_members(archive)
        matches = [name for name in entries if PurePosixPath(name).name == "PACKAGE-MANIFEST.json"]
        if len(matches) != 1:
            raise Hold("A game ZIP must contain exactly one PACKAGE-MANIFEST.json")
        name = matches[0]
        prefix = name.removesuffix("PACKAGE-MANIFEST.json")
        if prefix.count("/") > 1 or any(not member.startswith(prefix) for member in entries):
            raise Hold("Game ZIP members must share the package manifest root")
        members = {member.removeprefix(prefix): entry for member, entry in entries.items()}
        manifest, digest = read_member_json(archive, members, "PACKAGE-MANIFEST.json")
        if manifest.get("commit") != source or (manifest_sha and digest != manifest_sha):
            raise Hold("Game ZIP manifest source or SHA-256 differs from the requested provenance")
        inventory_check(archive, members, manifest.get("files"), ["PACKAGE-MANIFEST.json"])
        missing = [name for name in (*REQUIRED_RUNTIME, *required) if name not in members]
        if missing:
            raise Hold("Game ZIP lacks required runtime files: " + ", ".join(missing))
        labels, _ = read_member_json(archive, members, "build-info.json")
        for key in ("version", "build"):
            if not isinstance(manifest.get(key), str) or not manifest[key] or manifest[key] != labels.get(key):
                raise Hold(f"Package manifest disagrees with build-info.json on {key}")
        if build and manifest["build"] != build:
            raise Hold("Game ZIP build label differs from the requested build")
        sha = hashlib.sha256()
        stream.seek(0)
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(chunk)
        if zip_digest and zip_digest != sha.hexdigest():
            raise Hold("Game ZIP SHA-256 differs from the requested download digest")
        return {"source_sha": source, "package_manifest_sha256": digest, "build": manifest["build"],
                "archive_sha256": sha.hexdigest(),
                "version": manifest["version"], "file_count": len(manifest["files"]),
                "checked_runtime_paths": list(dict.fromkeys((*REQUIRED_RUNTIME, *required)))}

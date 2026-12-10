#!/usr/bin/env python3
"""Verify, package and install the portable, code-only Lexicon Classicum."""
import argparse
import hashlib
import json
import re
import stat
import tempfile
import zipfile
from pathlib import Path

SCHEMA = "lexicon-classicum/1"
ENTRY = "lexicon-classicum.mjs"
MANIFEST = "core-assets.json"
PREFIX = "lexicon-core/"
LIMIT = 128 * 1024 * 1024
VERSION = re.compile(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(alpha|beta|rc)\.(0|[1-9]\d*))?\Z")
HASH = re.compile(r"[0-9a-f]{64}\Z")
PRIVATE = {"gaffiot.json", "bailly.json", "eulexis-local.json", "data", "resources"}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def version_key(value):
    m = VERSION.fullmatch(value) if isinstance(value, str) else None
    require(m is not None, "Unsupported version: " + str(value))
    a, b, c, pre, n = m.groups()
    return int(a), int(b), int(c), {"alpha": 0, "beta": 1, "rc": 2, None: 3}[pre], int(n or 0)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def safe_path(name):
    require(isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9._/-]+", name), "Unsafe path")
    require(all(p and not p.startswith(".") for p in name.split("/")), "Unsafe path: " + name)
    require(not any(p.lower() in PRIVATE for p in name.split("/")), "Private path: " + name)
    require(not name.lower().endswith((".lcmorph", ".pdf", ".zip", ".gz", ".sqlite", ".db")), "Unexpected resource: " + name)
    return name

def verify(read, names):
    m = json.loads(read(MANIFEST))
    require(isinstance(m, dict) and m.get("schema") == SCHEMA and m.get("entry") == ENTRY
            and m.get("privateDataIncluded") is False, "Wrong package contract")
    version_key(m.get("version"))
    require(isinstance(m.get("files"), list) and isinstance(m.get("shell"), list), "Invalid manifest")
    records, seen, total = {}, {MANIFEST.casefold()}, 0
    for f in m["files"]:
        name = safe_path(f["path"])
        require(name.casefold() not in seen, "Duplicate path: " + name)
        seen.add(name.casefold())
        require(type(f["bytes"]) is int and 0 <= f["bytes"] <= LIMIT and
                isinstance(f["sha256"], str) and HASH.fullmatch(f["sha256"]), "Invalid file record")
        total += f["bytes"]
        records[name] = f
    require(total <= LIMIT, "Package exceeds size limit")
    require({ENTRY, "lexicon-core.mjs", "lexicon-paradigms.mjs", "morpheus-reader.mjs"} <= set(records), "Incomplete core")
    shell = [safe_path(p) for p in m["shell"]]
    require(len(shell) == len(set(shell)) and set(shell) <= set(records) | {MANIFEST}
            and {ENTRY, MANIFEST} <= set(shell), "Invalid offline shell")
    require(set(names) == set(records) | {MANIFEST} and len(names) == len(set(names)), "Unexpected or missing package files")
    for name, f in records.items():
        data = read(name)
        require(len(data) == f["bytes"] and digest(data) == f["sha256"], "Integrity failure: " + name)
    return m

def check_directory(root):
    root = Path(root)
    require(root.is_dir() and not root.is_symlink(), "Invalid package directory")
    names = []
    for p in root.rglob("*"):
        require(not p.is_symlink(), "Symlink rejected: " + str(p))
        if p.is_file():
            names.append(safe_path(p.relative_to(root).as_posix()))
        else:
            require(p.is_dir(), "Unexpected filesystem entry")
    require(MANIFEST in names, "Missing manifest")
    return verify(lambda p: (root / p).read_bytes(), names)

def asset_name(version):
    version_key(version)
    return "lexicon-core-" + version + ".zip"

def checksum_path(archive):
    return archive.with_name(archive.name + ".sha256")

def build(root, output, tag=None):
    root, output = Path(root), Path(output)
    m = check_directory(root)
    require(tag is None or tag == "lexicon-v" + m["version"], "Tag/version mismatch")
    output.mkdir(parents=True, exist_ok=True)
    archive = output / asset_name(m["version"])
    checksum = checksum_path(archive)
    require(not archive.exists() and not checksum.exists(), "Release assets already exist")
    with zipfile.ZipFile(archive, "x") as z:
        for path in sorted([f["path"] for f in m["files"]] + [MANIFEST]):
            info = zipfile.ZipInfo(PREFIX + path, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | 0o644) << 16
            z.writestr(info, (root / path).read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    checksum.write_text(digest(archive.read_bytes()) + "  " + archive.name + "\n", encoding="ascii")
    check_archive(archive, checksum)
    return archive

def check_archive(archive, checksum):
    archive, checksum = Path(archive), Path(checksum)
    require(archive.stat().st_size <= LIMIT, "Archive too large")
    fields = checksum.read_text(encoding="ascii").strip().split()
    require(len(fields) == 2 and HASH.fullmatch(fields[0]) and fields[1] == archive.name, "Invalid release checksum")
    require(digest(archive.read_bytes()) == fields[0], "Archive checksum mismatch")
    with zipfile.ZipFile(archive) as z:
        names, total = [], 0
        for info in z.infolist():
            require(info.filename.startswith(PREFIX) and not info.is_dir(), "Unexpected archive member")
            require(stat.S_IFMT(info.external_attr >> 16) in (0, stat.S_IFREG), "Nonregular archive member")
            names.append(safe_path(info.filename[len(PREFIX):]))
            total += info.file_size
            require(total <= LIMIT and len(names) <= 1024, "Archive limits exceeded")
        require(MANIFEST in names, "Missing archive manifest")
        m = verify(lambda p: z.read(PREFIX + p), names)
    require(archive.name == asset_name(m["version"]), "Archive/version mismatch")
    return m

def install(archive, checksum, dest, tag, allow_prerelease=False, bootstrap=False):
    archive, dest = Path(archive), Path(dest)
    m = check_archive(archive, checksum)
    require(tag == "lexicon-v" + m["version"], "Release tag/version mismatch")
    require(allow_prerelease or version_key(m["version"])[3] == 3, "Prerelease refused")
    require(dest.name == "lexicon-core" and not dest.is_symlink(), "Use a dedicated lexicon-core directory")
    old = None
    if dest.exists():
        old = check_directory(dest)
        require(version_key(m["version"])[0] == version_key(old["version"])[0], "Major version change requires a new integration")
        require(version_key(m["version"]) >= version_key(old["version"]), "Downgrade refused")
        if m["version"] == old["version"]:
            require(m == old, "Different files under the same version")
            return False
    else:
        require(bootstrap, "First installation requires --bootstrap")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".lexicon-update-", dir=dest.parent) as tmp:
        stage, backup = Path(tmp) / "new", Path(tmp) / "old"
        stage.mkdir()
        with zipfile.ZipFile(archive) as z:
            for path in [f["path"] for f in m["files"]] + [MANIFEST]:
                target = stage / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(z.read(PREFIX + path))
        check_directory(stage)
        if old is not None:
            dest.rename(backup)
        try:
            stage.rename(dest)
        except BaseException:
            if old is not None:
                backup.rename(dest)
            raise
    return True

def choose_release(releases, installed=None):
    current = version_key(installed) if installed is not None else None
    candidates = []
    for r in releases:
        tag = r.get("tag_name", "")
        if r.get("draft") or r.get("prerelease") or not tag.startswith("lexicon-v"):
            continue
        v = tag[len("lexicon-v"):]
        if not VERSION.fullmatch(v) or version_key(v)[3] != 3:
            continue
        if current is not None and (version_key(v)[0] != current[0] or version_key(v) <= current):
            continue
        assets = [a.get("name") for a in r.get("assets", [])]
        if asset_name(v) in assets and asset_name(v) + ".sha256" in assets:
            candidates.append((version_key(v), tag))
    return max(candidates)[1] if candidates else ""

def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="command", required=True)
    b = sub.add_parser("build")
    b.add_argument("root"); b.add_argument("output"); b.add_argument("--tag")
    c = sub.add_parser("check")
    c.add_argument("archive"); c.add_argument("checksum")
    i = sub.add_parser("install")
    i.add_argument("archive"); i.add_argument("checksum"); i.add_argument("dest")
    i.add_argument("--tag", required=True); i.add_argument("--allow-prerelease", action="store_true"); i.add_argument("--bootstrap", action="store_true")
    s = sub.add_parser("select")
    s.add_argument("releases_json"); s.add_argument("--installed", help="Path to the verified installed lexicon-core")
    a = p.parse_args()
    if a.command == "build":
        print(build(a.root, a.output, a.tag))
    elif a.command == "check":
        print(json.dumps(check_archive(a.archive, a.checksum), ensure_ascii=False))
    elif a.command == "install":
        print("updated" if install(a.archive, a.checksum, a.dest, a.tag, a.allow_prerelease, a.bootstrap) else "unchanged")
    else:
        installed = check_directory(a.installed)["version"] if a.installed else None
        print(choose_release(json.loads(Path(a.releases_json).read_text(encoding="utf-8")), installed))

if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""DD40 reproducible native acceptance. Standard-library only; no Unity licensing automation."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import struct
import subprocess
import sys
import uuid
import xml.etree.ElementTree as ET
import zipfile
import zlib

VERSION = "6000.0.35f1"
PLAYER = "DD40-GuardianPreview05.exe"
PACKAGES = {"urpVersion": "17.0.3", "inputVersion": "1.11.2", "testVersion": "1.4.5"}
EXPECTED = {
    "EditMode": {
        "DD40.FlightCoreTests." + name for name in (
            "SustainedClimb", "DiveAndPullout", "NoGroundPenetration", "ReversalAndHover",
            "RadialDeadzone", "OriginalModelImports")
    } | {"DD40.GuardianPreviewTests." + name for name in (
        "PerfectMission", "MissedMission", "RetryRejectsOldTicket", "CameraAndBankBounded",
        "ModularCityData", "AnimatedMembranesImport")} | {"DD40.PresentationCoreTests." + name for name in (
        "FreeFlightDoesNotAdmitMission", "FreeFlightDoesNotInterruptMission", "NeutralControllerArming",
        "ControllerTriggerHysteresis", "CameraWidthIndependentOfSpeed", "FacadeGroundOpeningsStayClear", "ArchitectureVariationIsStable")} | {"DD40.VerticalSliceTests." + name for name in (
        "MissionOverviewPreservesLedger", "MissionOverviewAcrossStages", "PracticeOnlyRecognizesHeldManeuvers",
        "LocomotionIndependentOfFire", "LayeredFirePreservesAnimationClock", "PromenadeCoherentChunkInventory")},
    "PlayMode": {"DD40.GuardianPlayTests.InterceptionPauseAndRetry"},
}
ASM = {"EditMode": "DD40.EditModeTests", "PlayMode": "DD40.PlayModeTests"}

class GateError(RuntimeError):
    pass

def need(condition, message):
    if not condition:
        raise GateError(message)

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")

def read_json(path):
    need(path.is_file(), f"Missing fresh receipt: {path.name}")
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (ValueError, OSError) as e:
        raise GateError(f"Invalid receipt {path.name}: {e}") from e

def source_manifest(root):
    path = root / "SOURCE-MANIFEST.json"
    m = read_json(path)
    need(m.get("schema") == 1 and m.get("version") == "0.5.0", "Wrong source manifest")
    version_file = root / "ProjectSettings/ProjectVersion.txt"
    need(version_file.is_file() and version_file.read_text(encoding="utf-8-sig").splitlines()[:1] == ["m_EditorVersion: " + VERSION], "Project Unity version is not pinned")
    files = m.get("files", {})
    need(bool(files), "Empty source manifest")
    for relative, expected in files.items():
        p = root / relative
        need(p.resolve().is_relative_to(root.resolve()) and p.is_file(), f"Missing source: {relative}")
        need(digest(p) == expected, f"Source hash mismatch: {relative}")
    # Unity creates metadata, scene and generated pipeline/material assets. Reject any
    # unexpected imported source or embedded package in this isolated release.
    generated = {"Assets/DD40/FlightLab.unity", "Assets/DD40/Resources/DD40LitTemplate.mat",
                 "Assets/DD40/Generated/DD40Renderer.asset", "Assets/DD40/Generated/DD40URP.asset",
                 *("Assets/DD40/Generated/DD40LitVariant"+str(i)+".mat" for i in range(1,4))}
    for folder in ("Assets", "Packages"):
        for p in (root/folder).rglob("*"):
            if not p.is_file(): continue
            relative=p.relative_to(root).as_posix()
            if p.suffix==".meta" or relative in generated or relative=="Packages/packages-lock.json":continue
            need(relative in files, f"Unexpected Unity input: {relative}")
    return digest(path)

def resolve_unity(explicit=None):
    if explicit:
        return Path(explicit).expanduser().resolve()
    if os.environ.get("UNITY_EXE"):
        return Path(os.environ["UNITY_EXE"]).expanduser().resolve()
    if os.name == "nt":
        return Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Unity" / "Hub" / "Editor" / VERSION / "Editor" / "Unity.exe"
    if sys.platform == "darwin":
        return Path(f"/Applications/Unity/Hub/Editor/{VERSION}/Unity.app/Contents/MacOS/Unity")
    for p in (Path.home() / "Unity/Hub/Editor" / VERSION / "Editor/Unity", Path("/opt/Unity/Editor/Unity")):
        if p.is_file():
            return p
    return Path("/opt/Unity/Editor/Unity")

def run_process(args, cwd, env, timeout):
    try:
        return subprocess.run([str(a) for a in args], cwd=cwd, env=env, timeout=timeout, check=False).returncode
    except subprocess.TimeoutExpired as e:
        raise GateError(f"Process timeout after {timeout}s: {Path(args[0]).name}") from e
    except OSError as e:
        raise GateError(f"Cannot launch {Path(args[0]).name}: {e}") from e

def verify_editor_receipt(receipt, run_id, stage):
    need(receipt.get("schema") == 1 and receipt.get("runId") == run_id and receipt.get("stage") == stage, f"Stale/wrong {stage} receipt")
    need(receipt.get("unityVersion") == VERSION and receipt.get("target") == "StandaloneWindows64", "Unexpected Unity editor or build target")
    need(all(receipt.get(k) == v for k, v in PACKAGES.items()), "Unexpected Unity package version")
    need(receipt.get("inputSystem") is True and receipt.get("urp") is True, "Input System or URP not active")
    need(receipt.get("scriptingBackend") == "Mono2x", "Unexpected scripting backend")
    need(receipt.get("result") == ("prepared" if stage == "prepare" else "Succeeded"), f"{stage} did not succeed")
    if stage == "build":
        need(receipt.get("totalErrors") == 0 and receipt.get("bytes", 0) > 0, "Native build report has errors or no data")

def verify_tests(path, mode):
    need(path.is_file(), f"Missing {mode} XML")
    try:
        r = ET.parse(path).getroot()
        cases = r.findall(".//test-case")
        counts = {k: int(r.attrib.get(k, "-1")) for k in ("total", "passed", "failed", "skipped")}
    except (ET.ParseError, ValueError, OSError) as e:
        raise GateError(f"Malformed {mode} XML: {e}") from e
    names = [c.attrib.get("fullname") for c in cases]
    need(r.tag == "test-run" and r.attrib.get("result") == "Passed", f"{mode} did not pass")
    need(counts["total"] == counts["passed"] == len(EXPECTED[mode]) and counts["failed"] == 0 and counts["skipped"] == 0, f"{mode} counts mismatch")
    need(len(names) == len(set(names)) == len(EXPECTED[mode]) and set(names) == EXPECTED[mode], f"{mode} expected exact test inventory")
    need(all(c.attrib.get("result") == "Passed" for c in cases), f"{mode} individual test did not pass")
    return sorted(names)

def verify_x64_pe(path):
    need(path.is_file() and path.stat().st_size >= 128, f"Missing/empty player binary: {path.name}")
    with path.open("rb") as f:
        need(f.read(2) == b"MZ", f"Not a PE binary: {path.name}")
        f.seek(60)
        offset = struct.unpack("<I", f.read(4))[0]
        need(64 <= offset <= path.stat().st_size - 6, f"Invalid PE offset: {path.name}")
        f.seek(offset)
        need(f.read(6) == b"PE\0\0\x64\x86", f"Not Windows x64 PE: {path.name}")

def verify_player(directory):
    exe = directory / PLAYER
    verify_x64_pe(exe)
    verify_x64_pe(directory / "UnityPlayer.dll")
    data = directory / (exe.stem + "_Data")
    for p in (data / "globalgamemanagers", data / "Managed/DD40.Runtime.dll", directory / "MonoBleedingEdge/EmbedRuntime/mono-2.0-bdwgc.dll"):
        need(p.is_file() and p.stat().st_size > 0, f"Missing player dependency: {p.relative_to(directory)}")
    return exe

def verify_png(path):
    # Check signature, each PNG chunk checksum and terminating IEND, not merely its extension.
    with path.open("rb") as f:
        need(f.read(8) == b"\x89PNG\r\n\x1a\n", "Screenshot is not PNG")
        size=None;has_idat=False
        while True:
            head=f.read(8)
            need(len(head)==8, "Truncated PNG chunk header")
            length,kind=struct.unpack(">I4s",head)
            need(length<=64*1024*1024, "Unexpected PNG chunk size")
            body=f.read(length);checksum=f.read(4)
            need(len(body)==length and len(checksum)==4, "Truncated PNG chunk")
            need((zlib.crc32(kind+body)&0xffffffff)==struct.unpack(">I",checksum)[0], "PNG CRC mismatch")
            if size is None:
                need(kind==b"IHDR" and length==13, "Missing PNG IHDR")
                size=struct.unpack(">II",body[:8])
            elif kind==b"IDAT":
                has_idat=True
            elif kind==b"IEND":
                need(length==0 and has_idat and not f.read(1), "PNG missing data or has trailing content")
                return size

def verify_smoke(path, run_id):
    r = read_json(path / "smoke.json")
    need(r.get("schema") == 1 and r.get("runId") == run_id and r.get("unityVersion") == VERSION, "Wrong smoke receipt")
    need(r.get("result") == "passed" and r.get("errors") == 0, "Standalone reported errors: " + str(r.get("detail")))
    need(all(r.get(k) is True for k in ("initialized", "urp", "shaders", "sky", "practice", "paused", "reset")), "Standalone contract incomplete")
    need(r.get("buildings") == 130 and r.get("scenicDetails") == 1818 and r.get("promenade") == 182 and r.get("totalChallenges") == 27 and r.get("overview") is True and r.get("membranes") == 12 and r.get("ticks", 0) >= 25 and r.get("admitted", 0) >= 1, "Standalone scene/mission inventory mismatch")
    png = path / "smoke.png"
    need(png.is_file(), "Standalone screenshot missing")
    w, hgt = verify_png(png)
    need((w, hgt) == (r.get("width"), r.get("height")) and w >= 640 and hgt >= 360 and r.get("colors", 0) >= 16 and r.get("graphicsDevice") not in (None, "", "Null"), "Screenshot dimensions/variation/device not accepted")
    return r

def verify_log(path):
    need(path.is_file() and path.stat().st_size > 0, f"Missing Unity log: {path.name}")
    s = path.read_text(encoding="utf-8", errors="replace")
    errors = re.compile(r"(?mi)^.*(?:error CS\d{4}:|Shader error in|Scripts have compiler errors|Compilation failed|NullReferenceException:|MissingReferenceException:|InvalidOperationException:|^Exception:|^Fatal error)")
    need(not errors.search(s), f"Compilation, shader or runtime error in {path.name}")

def make_zip(source, target):
    files = sorted(p for p in source.rglob("*") if p.is_file())
    need(bool(files), "Cannot package empty directory")
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in files:
            z.write(p, p.relative_to(source).as_posix())
    with zipfile.ZipFile(target) as z:
        need(z.testzip() is None and len(z.infolist()) == len(files), "ZIP integrity verification failed")
    return {"name": target.name, "sha256": digest(target), "bytes": target.stat().st_size}

def accept(root, unity, run_dir, *, build_only=False, executor=run_process, os_name=None):
    """Native acceptance. Injected executor is used only by the offline workflow tests."""
    root, unity, run_dir = map(Path, (root, unity, run_dir))
    run_dir.mkdir(parents=True, exist_ok=False)
    run_id = run_dir.name
    evidence = run_dir / "Evidence"; evidence.mkdir()
    player_dir = run_dir / "Windows"; player_dir.mkdir()
    report = {"schema": 1, "runId": run_id, "state": "failed", "completed": [], "expectedUnity": VERSION,
              "host": os_name or platform.system(), "manualPlaytest": "not performed", "stages": []}
    env = dict(os.environ, DD40_RUN_ID=run_id, DD40_RECEIPT_DIR=str(evidence), DD40_BUILD_OUTPUT=str(player_dir / PLAYER))
    def stage(name, args, timeout, *, player=False):
        report["stage"] = name
        log = evidence / (name + ".log")
        base = [player_dir / PLAYER, "-logFile", log] if player else [unity, "-batchmode", "-projectPath", root, "-buildTarget", "Win64", "-logFile", log]
        code = executor(base + args, root, env, timeout)
        report["stages"].append({"name": name, "exitCode": code})
        need(code == 0, f"{name} exited {code}; see {log.name}")
        verify_log(log)
    try:
        report["stage"] = "preflight"
        report["sourceManifestSha256"] = source_manifest(root)
        need(unity.is_file(), f"Unity Editor not found: {unity}. Install pinned editor with Windows Build Support.")
        need(build_only or report["host"] == "Windows", "Standalone acceptance must run on Windows; use --build-only for explicitly unlaunched cross-build.")
        stage("prepare", ["-quit", "-executeMethod", "DD40.Editor.PreviewBuilder.Prepare"], 1800)
        verify_editor_receipt(read_json(evidence / "prepare.json"), run_id, "prepare")
        report["completed"].append("prepare")
        for mode in EXPECTED:
            # Do not use -quit for test runs: the test runner terminates the editor.
            xml = evidence / (mode + ".xml")
            stage(mode, ["-runTests", "-testPlatform", mode, "-assemblyNames", ASM[mode], "-testResults", xml], 1800)
            report[mode] = verify_tests(xml, mode)
            report["completed"].append(mode)
        stage("build", ["-quit", "-executeMethod", "DD40.Editor.PreviewBuilder.Build"], 3600)
        build = read_json(evidence / "build.json")
        verify_editor_receipt(build, run_id, "build")
        exe = verify_player(player_dir)
        need(Path(build["outputPath"]).resolve() == exe.resolve(), "Wrong native build output path")
        report["completed"].append("build")
        report["playerExeSha256"] = digest(exe)
        if not build_only:
            stage("standalone", ["-dd40-smoke", evidence, run_id, "-screen-fullscreen", "0", "-screen-width", "1280", "-screen-height", "720"], 90, player=True)
            report["smoke"] = verify_smoke(evidence, run_id)
            report["completed"].append("standalone")
        # Capture resolved dependencies for subsequent exact environment reproduction.
        lock = root / "Packages/packages-lock.json"
        need(lock.is_file(), "Unity package lock not generated")
        (evidence / "packages-lock.json").write_bytes(lock.read_bytes())
        need(source_manifest(root) == report["sourceManifestSha256"], "Source changed during native acceptance")
        files = {p.relative_to(player_dir).as_posix(): digest(p) for p in sorted(player_dir.rglob("*")) if p.is_file()}
        write_json(player_dir / "PLAYER-CHECKSUMS.json", files)
        suffix = "UNLAUNCHED" if build_only else "SMOKE-PASSED"
        report["playerArchive"] = make_zip(player_dir, run_dir / f"DD40-GuardianPreview05-Windows-{suffix}.zip")
        report["state"] = "built_not_launched" if build_only else "standalone_smoke_passed"
        report["stage"] = "complete"
    except (GateError, OSError, ValueError, KeyError, TypeError) as e:
        report["error"] = str(e)
    finally:
        write_json(evidence / "acceptance.json", report)
        make_zip(evidence, run_dir / "DD40-Native-Evidence.zip")
    return report

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unity", help="Exact Unity executable path (or UNITY_EXE)")
    parser.add_argument("--build-only", action="store_true", help="Run both test suites and build; explicitly no standalone launch")
    parser.add_argument("--preflight", action="store_true", help="Check source and local editor presence; do not start Unity")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    unity = resolve_unity(args.unity)
    run_name = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    out = root / "Builds/Acceptance" / run_name
    if args.preflight:
        try:
            source = source_manifest(root)
            available = unity.is_file()
            print(json.dumps({"sourceManifestSha256": source, "unityPresent": available, "expectedUnity": VERSION, "unityPath": str(unity), "nativeExecuted": False}, indent=2))
            return 0 if available else 2
        except GateError as e:
            print(e, file=sys.stderr); return 2
    report = accept(root, unity, out, build_only=args.build_only)
    print(json.dumps(report, indent=2)); print("Evidence:", out / "DD40-Native-Evidence.zip")
    return 0 if report["state"] in ("standalone_smoke_passed", "built_not_launched") else 1

if __name__ == "__main__":
    raise SystemExit(main())

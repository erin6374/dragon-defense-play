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
import shutil
import time
import struct
import subprocess
import sys
import uuid
import xml.etree.ElementTree as ET
import zipfile
import zlib

VERSION = "6000.6.10f1"
REVISION = "40e81493c67d"
VERSION_TEXT = f"m_EditorVersion: {VERSION}\nm_EditorVersionWithRevision: {VERSION} ({REVISION})\n"
PLAYER = "DD40-GuardianPreview10.exe"
PACKAGES = {"urpVersion": "17.6.0", "inputVersion": "1.20.1", "testVersion": "1.8.0"}
PACKAGE_IDS = {"urpVersion": "com.unity.render-pipelines.universal",
               "inputVersion": "com.unity.inputsystem", "testVersion": "com.unity.test-framework"}
DIRECT_PACKAGES = {PACKAGE_IDS[k]: v for k, v in PACKAGES.items()}
EXPECTED = {
    "EditMode": {
        "DD40.FlightCoreTests." + name for name in (
            "SustainedClimb", "DiveAndPullout", "NoGroundPenetration", "ReversalAndHover",
            "RadialDeadzone", "OriginalModelImports")
    } | {"DD40.GuardianPreviewTests." + name for name in (
        "PerfectMission", "MissedMission", "RetryRejectsOldTicket", "CameraAndBankBounded",
        "ModularCityData", "AnimatedMembranesImport")} | {"DD40.PresentationCoreTests." + name for name in (
        "FreeFlightDoesNotAdmitMission", "FreeFlightDoesNotInterruptMission", "NeutralControllerArming",
        "ControllerTriggerHysteresis", "AimDeviceIgnoresMouseJitter", "AimDeviceExplicitSwitchAndReset", "CameraWidthIndependentOfSpeed", "FacadeGroundOpeningsStayClear", "ArchitectureVariationIsStable")} | {"DD40.VerticalSliceTests." + name for name in (
        "MissionOverviewPreservesLedger", "MissionOverviewAcrossStages", "PracticeOnlyRecognizesHeldManeuvers",
        "LocomotionIndependentOfFire", "LayeredFirePreservesAnimationClock", "PromenadeCoherentChunkInventory")} | {"DD40.Preview09Tests."+name for name in ("GlideReleaseAndExplicitBrake","CadenceIsContinuousAndGated","CrystalStagesRemainDistinct","MultiPulseResolvesExactlyOneTicket","WardPresentationFollowsReserveWithoutOwningIt","CampaignIndexHasNoFalseMigrationClaims","FourScenicTexturesImport","AttitudeSmoothsWithinBounds")} | {"DD40.Preview10Tests."+name for name in ("FullStickDiagonalMatchesKeyboard","AnalogMovementRemainsProportional","WingCyclePreservesNormalizedPhase","AuroraEdgeAndRewardAreBounded","FirstContactFourWavesResolveOnce","CourseIsolatedAndSwitchGated","AdditionalScenicAndParticleTexturesImport")},
    "PlayMode": {"DD40.GuardianPlayTests.InterceptionPauseAndRetry", "DD40.GuardianPlayTests.PracticeManeuversAndSessionIsolation"} | {"DD40.RuntimeCompatibilityTests."+name for name in ("ReflectionStartsWithNoTextureAndRestoresState","ReflectionRestoresCubeRenderTextureAndRespectsReplacement","OptionalFailuresLeaveCameraAndMissionPlayable")} | {"DD40.Preview09PlayTests.ScenicAssetsAndContinuousFlight","DD40.Preview10PlayTests.FirstContactSelectPlayAndReturn","DD40.Preview10PlayTests.AuroraDuringFlightIsPracticeOnly"},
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
    need(m.get("schema") == 1 and m.get("version") == "0.10.0", "Wrong source manifest")
    version_file = root / "ProjectSettings/ProjectVersion.txt"
    need(version_file.is_file() and version_file.read_text(encoding="utf-8-sig") == VERSION_TEXT, "Project Unity version/revision is not pinned")
    files = m.get("files", {})
    need(bool(files), "Empty source manifest")
    for relative, expected in files.items():
        p = root / relative
        need(p.resolve().is_relative_to(root.resolve()) and p.is_file(), f"Missing source: {relative}")
        # Unity may rewrite only ProjectVersion.txt with Windows CRLF/BOM.
        # Normalize encoding/newlines for that exact two-line, pinned revision
        # file; all runtime/source/package inputs retain byte hashes.
        actual = hashlib.sha256(p.read_text(encoding="utf-8-sig").encode("utf-8")).hexdigest() if p == version_file else digest(p)
        need(actual == expected, f"Source hash mismatch: {relative}")
    # Unity creates metadata, scene and generated pipeline/material assets. Reject any
    # unexpected imported source or embedded package in this isolated release.
    generated = {"Assets/DD40/FlightLab.unity", "Assets/DD40/Resources/DD40LitTemplate.mat",
                 "Assets/UniversalRenderPipelineGlobalSettings.asset", "Assets/DefaultVolumeProfile.asset",
                 "Assets/DD40/Generated/DD40Renderer.asset", "Assets/DD40/Generated/DD40URP.asset",
                 *("Assets/DD40/Generated/DD40LitVariant"+str(i)+".mat" for i in range(1,4))}
    for folder in ("Assets", "Packages"):
        for p in (root/folder).rglob("*"):
            if not p.is_file(): continue
            relative=p.relative_to(root).as_posix()
            if p.suffix==".meta" or relative in generated or relative=="Packages/packages-lock.json":continue
            need(relative in files, f"Unexpected Unity input: {relative}")
    return digest(path)

def normalize_editor_path(raw):
    """Accept Hub install location, Editor directory, or quoted executable."""
    p = Path(os.path.expandvars(str(raw).strip().strip('"'))).expanduser().resolve()
    if p.is_dir():
        options = [p / "Unity.exe", p / "Editor" / "Unity.exe",
                   p / VERSION / "Editor" / "Unity.exe"]
        return next((q for q in options if q.is_file()), options[1])
    return p

def windows_editor_candidates(environ):
    roots = [Path(environ.get(k, r"C:\Program Files")) for k in ("ProgramW6432", "ProgramFiles")]
    return list(dict.fromkeys(r / "Unity" / "Hub" / "Editor" / VERSION / "Editor" / "Unity.exe" for r in roots))

def known_wrong_editor(path):
    # Custom installations may have no version in the path. A recognizable
    # other Unity Hub version is not eligible even for initial GUI import.
    return any(re.fullmatch(r"\d{4}\.\d+\.\d+[abfp]\d+", part) and part != VERSION
               for part in Path(path).parts)

def resolve_unity(explicit=None):
    if explicit:
        return normalize_editor_path(explicit)
    if os.environ.get("UNITY_EXE"):
        return normalize_editor_path(os.environ["UNITY_EXE"])
    if os.name == "nt":
        candidates = windows_editor_candidates(os.environ)
        return next((p for p in candidates if p.is_file()), candidates[0])
    if sys.platform == "darwin":
        return Path(f"/Applications/Unity/Hub/Editor/{VERSION}/Unity.app/Contents/MacOS/Unity")
    for p in (Path.home() / "Unity/Hub/Editor" / VERSION / "Editor/Unity", Path("/opt/Unity/Editor/Unity")):
        if p.is_file():
            return p
    return Path("/opt/Unity/Editor/Unity")

def input_mode(root):
    p = root / "ProjectSettings/ProjectSettings.asset"
    if not p.is_file():
        return None
    match = re.search(r"^\s*activeInputHandler:\s*([012])\s*$", p.read_text(encoding="utf-8-sig"), re.M)
    return int(match.group(1)) if match else None

def workstation_facts(root, unity, host):
    support = unity.parent / "Data/PlaybackEngines/WindowsStandaloneSupport"
    return {"host": host, "machine": platform.machine(), "pythonVersion": platform.python_version(),
            "expectedUnity": VERSION, "expectedChangeset": REVISION, "unityPath": str(unity),
            "unityPresent": unity.is_file(), "windowsSupportDirectoryPresent": support.is_dir(),
            "activeInputHandler": input_mode(root), "projectLockPresent": (root/"Temp/UnityLockfile").exists(),
            "freeDiskGiB": round(shutil.disk_usage(root).free/2**30, 1),
            "licenseChecked": False, "nativeExecuted": False}

def ask_line(prompt, question):
    try:
        return prompt(question).strip()
    except (EOFError, KeyboardInterrupt):
        raise GateError("Workstation setup cancelled; rerun after completing requirements.")

def prepare_workstation(root, unity, evidence, env, executor, prompt, report):
    """Opt-in interactive owner setup, exactly once per run. No install or license automation."""
    facts = workstation_facts(root, unity, report["host"])
    write_json(evidence/"workstation-before.json", facts)
    need(report["host"] == "Windows", "One-click workstation mode requires an interactive Windows desktop.")
    if not unity.is_file() or known_wrong_editor(unity):
        for attempt in range(3):
            print(f"  Editor not found or wrong version: {unity}", flush=True)
            answer = ask_line(prompt, f"Paste the Unity {VERSION} installation folder, Editor folder, or Unity.exe (blank to stop): ")
            need(bool(answer), f"Locate Unity {VERSION} in Unity Hub. No editor selected.")
            unity = resolve_unity(answer)
            if unity.is_file() and unity.name.lower()=="unity.exe" and not known_wrong_editor(unity):
                break
        else:
            raise GateError(f"Selected editor must be an existing Unity.exe for {VERSION}. Three attempts exhausted; see Unity Hub > Installs.")
    need(not known_wrong_editor(unity), f"Wrong Unity installation; expected {VERSION}.")
    # Refuse to touch an open project; never remove a lock file or terminate somebody else's editor.
    if (root/"Temp/UnityLockfile").exists():
        ask_line(prompt, "This project is open in Unity. Close it normally, then press Enter: ")
        need(not (root/"Temp/UnityLockfile").exists(), "Unity project remains locked. Close the editor; do not delete the lock.")
    if input_mode(root) not in (1, 2):
        report["stage"] = "first-import"
        print("\nFirst-run setup (one time only):", flush=True)
        print(f"  Confirm {VERSION} in Unity Hub before proceeding. If Unity requests a license, activate it normally.", flush=True)
        print("  Let import finish. In Edit > Project Settings > Player > Other Settings, choose", flush=True)
        print("  Active Input Handling: Input System Package (New), or Both. Restart if prompted.", flush=True)
        print("  Wait until the restarted editor finishes importing, then close Unity normally.", flush=True)
        answer = ask_line(prompt, "Open the project in this Unity installation now? Type YES to proceed: ")
        need(answer.upper()=="YES", "First-run import not authorized. Open the pinned project once and enable Input System, then rerun.")
        log = evidence/"first-import.log"
        code=executor([unity, "-projectPath", root, "-buildTarget", "Win64", "-logFile", log], root, env, 7200)
        report["stages"].append({"name":"first-import","exitCode":code})
        need(code==0, f"First-run editor exited {code}; review first-import.log.")
        ask_line(prompt, "After any automatic Unity restart has finished, close the editor and press Enter to continue: ")
        need(not (root/"Temp/UnityLockfile").exists(), "The editor is still open after import. Close it and rerun.")
        need(input_mode(root) in (1,2), "Input System is not enabled. Open Player settings, enable New or Both, restart and close Unity.")
        report["completed"].append("first-import")
    write_json(evidence/"workstation-ready.json", workstation_facts(root, unity, report["host"]))
    return unity

def run_process(args, cwd, env, timeout):
    try:
        process = subprocess.Popen([str(a) for a in args], cwd=cwd, env=env)
    except OSError as e:
        raise GateError(f"Cannot launch {Path(args[0]).name}: {e}") from e
    start = time.monotonic()
    try:
        while True:
            remaining = timeout-(time.monotonic()-start)
            if remaining <= 0:
                raise GateError(f"Process timeout after {timeout}s: {Path(args[0]).name}")
            try:
                return process.wait(timeout=min(30, remaining))
            except subprocess.TimeoutExpired:
                print(f"  Still running ({int(time.monotonic()-start)}s). See stage log for progress.", flush=True)
    finally:
        # Only clean up the specific child launched by this run.
        if process.poll() is None:
            process.terminate()
            try: process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill();process.wait()

def verify_editor_receipt(receipt, run_id, stage):
    need(receipt.get("schema") == 1 and receipt.get("runId") == run_id and receipt.get("stage") == stage, f"Stale/wrong {stage} receipt")
    need(receipt.get("unityVersion") == VERSION and receipt.get("target") == "StandaloneWindows64", "Unexpected Unity editor or build target")
    need(all(receipt.get(k) == v for k, v in PACKAGES.items()), "Unexpected Unity package version: " + ", ".join(f"{k}={receipt.get(k)} (expected {v})" for k,v in PACKAGES.items()))
    need(receipt.get("inputSystem") is True and receipt.get("urp") is True, "Input System or URP not active")
    need(receipt.get("scriptingBackend") == "Mono2x", "Unexpected scripting backend")
    need(receipt.get("result") == ("prepared" if stage == "prepare" else "Succeeded"), f"{stage} did not succeed")
    if stage == "build":
        need(receipt.get("totalErrors") == 0 and receipt.get("bytes", 0) > 0, "Native build report has errors or no data")

def verify_package_lock(root):
    """Validate exact direct package versions, not merely file presence."""
    p = root / "Packages/packages-lock.json"
    lock = read_json(p)
    deps = lock.get("dependencies")
    need(isinstance(deps, dict), "Invalid Unity package lock dependencies")
    for package, version in DIRECT_PACKAGES.items():
        item = deps.get(package)
        need(isinstance(item, dict) and item.get("version") == version and item.get("depth") == 0,
             f"Resolved package lock mismatch: {package}; expected {version}")
        need(item.get("source") in ("registry", "builtin"), f"Unexpected package source: {package}")
    return digest(p)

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
    need(all(r.get(k) is True for k in ("initialized", "urp", "shaders", "sky", "practice", "paused", "reset", "camera", "reflection", "postProcessing", "particles", "debris")), "Standalone contract incomplete")
    need(r.get("presentationFailures") == 0, "Standalone degraded presentation is diagnostic only")
    need(r.get("scenicAlbedos")==3 and r.get("campaignSlots")==22 and r.get("crystalTexture") is True, "Preview 10 scenic/campaign assets missing")
    need(r.get("extraAlbedos")==3 and r.get("particleMasks")==3 and r.get("firstContactWaves")==4 and r.get("courseSwitch") is True, "Preview 10 assets or playable course switching missing")
    need(r.get("buildings") == 130 and r.get("scenicDetails") == 1818 and r.get("promenade") == 182 and r.get("totalChallenges") == 27 and r.get("overview") is True and r.get("membranes") == 12 and r.get("ticks", 0) >= 25 and r.get("admitted", 0) >= 1, "Standalone scene/mission inventory mismatch")
    png = path / "smoke.png"
    need(png.is_file(), "Standalone screenshot missing")
    w, hgt = verify_png(png)
    need((w, hgt) == (r.get("width"), r.get("height")) and w >= 640 and hgt >= 360 and r.get("colors", 0) >= 16 and r.get("graphicsDevice") not in (None, "", "Null"), "Screenshot dimensions/variation/device not accepted")
    return r

def verify_log(path):
    need(path.is_file() and path.stat().st_size > 0, f"Missing Unity log: {path.name}")
    s = path.read_text(encoding="utf-8", errors="replace")
    errors = re.compile(r"(?mi)^.*(?:error CS\d{4}:|Shader error in|Scripts have compiler errors|Compilation failed|NullReferenceException:|ArgumentException:|MissingReferenceException:|InvalidOperationException:|^Exception:|^Fatal error)")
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

def player_files(directory):
    return {p.relative_to(directory).as_posix(): digest(p) for p in sorted(directory.rglob("*"))
            if p.is_file() and p.relative_to(directory).as_posix() not in ("PLAYER-CHECKSUMS.json", "PLAYER-STATUS.json")}

def package_player(directory, run_dir, label, report):
    status = {"schema": 1, "label": label, "sourceManifestSha256": report["sourceManifestSha256"],
              "runId": report["runId"], "passedStages": list(report["completed"]),
              "accepted": label == "SMOKE-PASSED", "acceptanceScope": "native automated gates only", "manualPlaytest": "not performed", "error": report.get("error")}
    write_json(directory / "PLAYER-STATUS.json", status)
    files = {p.relative_to(directory).as_posix(): digest(p) for p in sorted(directory.rglob("*")) if p.is_file() and p.name != "PLAYER-CHECKSUMS.json"}
    write_json(directory / "PLAYER-CHECKSUMS.json", files)
    target = run_dir / f"DD40-GuardianPreview10-Windows-{label}.zip"
    temporary = target.with_suffix(".partial")
    try:
        result = make_zip(directory, temporary)
        temporary.replace(target)
        result["name"] = target.name
        return result
    finally:
        temporary.unlink(missing_ok=True)

def accept(root, unity, run_dir, *, build_only=False, executor=run_process, os_name=None, workstation=False, prompt=input):
    """Native acceptance. Injected executor is used only by the offline workflow tests."""
    root, unity, run_dir = map(Path, (root, unity, run_dir))
    run_dir.mkdir(parents=True, exist_ok=False)
    run_id = run_dir.name
    evidence = run_dir / "Evidence"; evidence.mkdir()
    player_dir = run_dir / "Windows"; player_dir.mkdir()
    report = {"schema": 1, "runId": run_id, "state": "failed", "completed": [], "expectedUnity": VERSION, "expectedChangeset": REVISION, "expectedPackages": PACKAGES, "preview": "0.10.0",
              "host": os_name or platform.system(), "manualPlaytest": "not performed", "stages": []}
    env = dict(os.environ, DD40_RUN_ID=run_id, DD40_RECEIPT_DIR=str(evidence), DD40_BUILD_OUTPUT=str(player_dir / PLAYER))
    def stage(name, args, timeout, *, player=False):
        report["stage"] = name
        log = evidence / (name + ".log")
        base = [player_dir / PLAYER, "-logFile", log] if player else [unity, "-batchmode", "-projectPath", root, "-buildTarget", "Win64", "-logFile", log]
        print(f"\n[{name}] Starting. Log: {log}", flush=True)
        code = executor(base + args, root, env, timeout)
        report["stages"].append({"name": name, "exitCode": code})
        need(code == 0, f"{name} exited {code}; see {log.name}")
        verify_log(log)
    try:
        report["stage"] = "preflight"
        report["sourceManifestSha256"] = source_manifest(root)
        if workstation:
            report["stage"] = "workstation-setup"
            unity = prepare_workstation(root, unity, evidence, env, executor, prompt, report)
            need(source_manifest(root) == report["sourceManifestSha256"], "Source changed during first-run setup")
        need(unity.is_file(), f"Unity Editor not found: {unity}. Locate Unity {VERSION} with Windows Build Support.")
        need(not known_wrong_editor(unity), f"Wrong Unity installation; expected {VERSION}.")
        if not workstation:
            write_json(evidence/"workstation-before.json", workstation_facts(root, unity, report["host"]))
        need(build_only or report["host"] == "Windows", "Standalone acceptance must run on Windows; use --build-only for explicitly unlaunched cross-build.")
        stage("prepare", ["-quit", "-executeMethod", "DD40.Editor.PreviewBuilder.Prepare"], 1800)
        verify_editor_receipt(read_json(evidence / "prepare.json"), run_id, "prepare")
        report["completed"].append("prepare")
        report["stage"] = "package-resolution"
        report["packageLockSha256"] = verify_package_lock(root)
        (evidence / "packages-lock.json").write_bytes((root / "Packages/packages-lock.json").read_bytes())
        report["completed"].append("package-resolution")
        stage("build", ["-quit", "-executeMethod", "DD40.Editor.PreviewBuilder.Build"], 3600)
        build = read_json(evidence / "build.json")
        verify_editor_receipt(build, run_id, "build")
        exe = verify_player(player_dir)
        need(Path(build["outputPath"]).resolve() == exe.resolve(), "Wrong native build output path")
        report["completed"].append("build")
        report["playerExeSha256"] = digest(exe)
        need(source_manifest(root) == report["sourceManifestSha256"], "Source changed during native build")
        need(verify_package_lock(root) == report["packageLockSha256"], "Resolved package lock changed during native build")
        # Retain the earliest verified native distribution, explicitly unaccepted.
        # If a later test/smoke step fails, the owner still gets a native diagnostic
        # player without confusing partial success with acceptance.
        validated_player = player_files(player_dir)
        write_json(evidence / "build-player-files.json", validated_player)
        report["verifiedBuild"] = True
        for mode in EXPECTED:
            # Do not use -quit for test runs: the test runner terminates the editor.
            xml = evidence / (mode + ".xml")
            stage(mode, ["-runTests", "-testPlatform", mode, "-assemblyNames", ASM[mode], "-testResults", xml], 1800)
            report[mode] = verify_tests(xml, mode)
            report["completed"].append(mode)
        if not build_only:
            stage("standalone", ["-dd40-smoke", evidence, run_id, "-screen-fullscreen", "0", "-screen-width", "1280", "-screen-height", "720"], 90, player=True)
            report["smoke"] = verify_smoke(evidence, run_id)
            report["completed"].append("standalone")
        # Capture resolved dependencies for subsequent exact environment reproduction.
        lock = root / "Packages/packages-lock.json"
        need(verify_package_lock(root) == report["packageLockSha256"], "Resolved package lock changed during native acceptance")
        need(source_manifest(root) == report["sourceManifestSha256"], "Source changed during native acceptance")
        verify_player(player_dir)
        need(player_files(player_dir) == validated_player, "Native distribution changed after build")
        suffix = "UNLAUNCHED" if build_only else "SMOKE-PASSED"
        report["playerArchive"] = package_player(player_dir, run_dir, suffix, report)
        report["state"] = "built_not_launched" if build_only else "standalone_smoke_passed"
        report["stage"] = "complete"
    except (GateError, OSError, ValueError, KeyError, TypeError, KeyboardInterrupt) as e:
        report["error"] = str(e) or "Run cancelled by owner"
        if report.get("verifiedBuild") and report.get("stage") != "complete":
            try:
                # Never distribute a changed build, a missing dependency, or a
                # malformed PE even as diagnostic. No loose "accepted" filename.
                need(source_manifest(root) == report.get("sourceManifestSha256"), "Source changed after native build")
                need(verify_package_lock(root) == report.get("packageLockSha256"), "Resolved package lock changed after native build")
                exe = verify_player(player_dir)
                need(player_files(player_dir) == validated_player, "Native distribution changed after build")
                report["diagnosticArchive"] = package_player(player_dir, run_dir, "DIAGNOSTIC-NOT-ACCEPTED", report)
            except (GateError, OSError, ValueError, KeyError, TypeError) as retention_error:
                report["diagnosticRetentionError"] = str(retention_error)
    finally:
        try:
            settings = {p.relative_to(root).as_posix(): digest(p) for p in sorted((root/"ProjectSettings").rglob("*")) if p.is_file()}
            if settings:write_json(evidence / "project-settings-hashes.json", settings)
        except OSError as e:
            report["settingsEvidenceError"] = str(e)
        write_json(evidence / "acceptance.json", report)
        outcome = [f"DD40 Guardian Preview 10 / {report['state']}", f"Run: {run_id}", f"Stage: {report.get('stage')}",
                   "Completed: " + ", ".join(report["completed"]), "Manual owner playtest: not performed",
                   f"Error: {report.get('error', 'none')}"]
        for key in ("playerArchive", "diagnosticArchive"):
            if key in report:outcome.append(f"{key}: {report[key]['name']}")
        outcome.append("Return DD40-Native-Evidence.zip and the player ZIP (if generated). Review logs for private local paths before sharing.")
        (run_dir/"READ-RESULT.txt").write_text("\n".join(outcome)+"\n",encoding="utf-8")
        (evidence/"READ-RESULT.txt").write_text("\n".join(outcome)+"\n",encoding="utf-8")
        make_zip(evidence, run_dir / "DD40-Native-Evidence.zip")
    return report

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unity", help="Unity installation folder, Editor folder, or executable path (or UNITY_EXE)")
    parser.add_argument("--build-only", action="store_true", help="Run both test suites and build; explicitly no standalone launch")
    parser.add_argument("--preflight", action="store_true", help="Check source and local editor presence; do not start Unity")
    parser.add_argument("--workstation", action="store_true", help="Interactive Windows first-run setup and one-click build; opens output folder")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    unity = resolve_unity(args.unity)
    run_name = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8]
    out = root / "Builds/Acceptance" / run_name
    if args.preflight:
        try:
            source = source_manifest(root)
            available = unity.is_file()
            print(json.dumps(dict(workstation_facts(root, unity, platform.system()), sourceManifestSha256=source), indent=2))
            return 0 if available else 2
        except GateError as e:
            print(e, file=sys.stderr); return 2
    report = accept(root, unity, out, build_only=args.build_only, workstation=args.workstation)
    print(json.dumps(report, indent=2)); print("Evidence:", out / "DD40-Native-Evidence.zip")
    if args.workstation and os.name == "nt":
        try: os.startfile(out)
        except OSError: print("Open the output folder manually:", out)
    return 0 if report["state"] in ("standalone_smoke_passed", "built_not_launched") else 1

if __name__ == "__main__":
    raise SystemExit(main())

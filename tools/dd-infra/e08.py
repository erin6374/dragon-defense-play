#!/usr/bin/env python3
"""Observe a pinned E08 build and independently review the resulting evidence."""

import argparse
import hashlib
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode

from artifacts import archive_members, copy_member, inventory_check, package_check, read_member_json
from benchmark import VIDEO_FORMATS, video_metadata
from e08_intake import inspect_intake, run_probe
from e08_media import inspect_video
from e08_review import CHAPTERS, analyze, compare, metrics
from observation import SHA, Hold, require_git, strict_json

HERE = Path(__file__).resolve().parent
MAX_REPORT = 128 * 1024 * 1024


def read_report(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_REPORT + 1)
    if len(raw) > MAX_REPORT:
        raise Hold("E08 report exceeds the observation size limit")
    document = strict_json(raw)
    if not isinstance(document, dict):
        raise Hold("Expected an E08 report object")
    return document


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def fingerprint(path):
    with path.open("rb") as stream:
        return {"sha256": hashlib.file_digest(stream, "sha256").hexdigest(), "bytes": stream.tell()}


def verify_checkout(checkout, source):
    if (require_git(checkout, "rev-parse", "HEAD").strip() != source
            or require_git(checkout, "status", "--porcelain", "--untracked-files=all").strip()):
        raise Hold("Package verification requires a clean read-only checkout at the exact source SHA")


def game_provenance(package, source):
    result = package_check(package, source)
    with zipfile.ZipFile(package) as archive:
        entries = archive_members(archive)
        manifest = next(name for name in entries if name.endswith("PACKAGE-MANIFEST.json"))
        prefix = manifest.removesuffix("PACKAGE-MANIFEST.json")
        schedule = entries.get(prefix + "src/simulation/e08-campaign-schedule.js")
        orbital = entries.get(prefix + "src/rendering/orbital-theater.js")
        if (schedule and orbital and max(schedule.file_size, orbital.file_size) < 1024 * 1024
                and b"militaryDrones:" in archive.read(schedule)
                and b"'orbital-dreadnought'" in archive.read(orbital)):
            result["campaign_revision"] = "persistent-drones"
    return result


def check_game_archive(package, checkout, expected, root=None, diagnose=False):
    tracked = set(require_git(checkout, "ls-files", "-z").split("\0"))
    differences = {"line_endings_only": [], "content": [], "not_in_checkout": []}
    with package.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected["archive_sha256"]:
            raise Hold("Package changed after the provenance check")
        with zipfile.ZipFile(stream) as archive:
            members = archive_members(archive)
            manifest = next(name for name in members if name.endswith("PACKAGE-MANIFEST.json"))
            prefix = manifest.removesuffix("PACKAGE-MANIFEST.json")
            manifest_data, _ = read_member_json(archive, members, manifest)
            for name, declared in manifest_data["files"].items():
                path = checkout / name
                if name not in tracked or path.is_symlink() or not path.is_file():
                    kind = "not_in_checkout"
                elif fingerprint(path) == declared:
                    continue
                elif diagnose and declared["bytes"] < 16 * 1024 * 1024:
                    raw = archive.read(members[prefix + name])
                    kind = ("line_endings_only" if b"\0" not in raw and raw.replace(b"\r\n", b"\n") == path.read_bytes()
                            else "content")
                else:
                    kind = "content"
                if not diagnose:
                    raise Hold(f"Game ZIP runtime bytes differ from the pinned source: {name}")
                differences[kind].append(name)
            for name, entry in members.items():
                if root is not None:
                    destination = root / name.removeprefix(prefix)
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    copy_member(archive, entry, destination)
            if diagnose:
                count = sum(len(paths) for paths in differences.values())
                return {"byte_exact": not count, "source_files_verified": len(manifest_data["files"]) - count,
                        "difference_counts": {key: len(value) for key, value in differences.items()},
                        "differences": differences}
            return len(manifest_data["files"])


class LocalGame(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        # Keep native telemetry local while serving the unchanged static build.
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if not 0 <= length <= 1024 * 1024:
            self.send_error(413)
            return
        self.rfile.read(length)
        self.send_response(204)
        self.end_headers()


def chapter_windows(samples):
    windows = []
    for chapter, (start, end) in enumerate(CHAPTERS, 1):
        relevant = [row for row in samples if start <= row["wave"] <= end and row.get("active") is True]
        if relevant:
            windows.append({"chapter": chapter, "observed_waves": sorted({row["wave"] for row in relevant}),
                            "gameplay_start_ms": round(relevant[0]["t"] * 1000),
                            "gameplay_last_sample_ms": round(relevant[-1]["t"] * 1000)})
    return windows


def clip_index(out, report):
    item = {"report": "report.json", "chapters": chapter_windows(report["samples"])}
    if report["conditions"]["record"]:
        clip = out / "play.webm"
        if not clip.is_file():
            raise Hold("Recording requested but the browser produced no WebM")
        metadata = video_metadata(clip, *VIDEO_FORMATS[".webm"])
        item["video"] = {"file": clip.name, **fingerprint(clip), **metadata}
        item["video_timebase"] = {
            "kind": "approximate-browser-page-clock",
            "gameplay_offset_ms": report.get("recording", {}).get("gameplay_start_ms"),
        }
    return item


def summarize(folders, packages):
    runs = {}
    for folder in folders:
        if folder.name in runs:
            raise Hold(f"Duplicate run directory name: {folder.name}")
        report = read_report(folder / "report.json")
        provenance = report["provenance"]
        expected = packages.get(provenance.get("source_sha"))
        if expected is None:
            raise Hold(f"Missing independent source/package pin for {folder.name}")
        review = analyze(report, expected)
        samples = report["samples"]
        try:
            video = clip_index(folder, report).get("video")
            video_error = None
        except Hold as exc:
            video, video_error = None, str(exc)
        runs[folder.name] = {
            "provenance": provenance,
            "conditions": report["conditions"],
            "initialization": report["initialization"],
            "terminal": report["terminal"],
            "errors": [row["detail"] for row in review["issues"] if row["code"] == "runtime-error"],
            "accepted": review["accepted"] and video_error is None,
            "observed_waves": review["observed_waves"],
            "observed_chapters": review["observed_chapters"],
            "timing": review["timing"],
            "observed_encounters": {wave: entry["observed"] for wave, entry in review["encounters"].items()
                                    if entry["observed"]},
            "rescue": {wave: entry for wave, entry in review["rescue"].items() if entry["seen_ids"]},
            "military_stations_x": sorted({unit["x"] for sample in samples
                                           for unit in sample.get("military_units", [])}),
            "drone_variants": sorted({drone["variant"] for sample in samples
                                      for drone in sample.get("drone_states", []) if drone.get("variant")}),
            "opening_finale": {key: review["finale"][key] for key in
                               ("opening_storm_verified", "boss_meteors_peak", "powerups_seen",
                                "satellites_initial_observed", "finale_objectives_cleared")},
            "sample_metrics": metrics(report, samples[-1]["t"]) if len(samples) >= 2 else None,
            "video": video,
            "recording_error": video_error,
            "report_sha256": fingerprint(folder / "report.json")["sha256"],
        }
    return {"schema": "dd-e08-run-review-1", "runs": runs}


def run_browser(args, expected):
    checkout = args.checkout.resolve()
    verify_checkout(checkout, args.source)
    for name in ("qa/fc-scenario-library.mjs", "src/simulation/e08-campaign-schedule.js"):
        require_git(checkout, "ls-files", "--error-unmatch", name)
    node = shutil.which("node")
    executable = args.chromium or shutil.which("chromium") or shutil.which("google-chrome")
    if not node or not executable:
        raise Hold("Node and Chromium are required")
    playwright = args.playwright
    if not playwright:
        result = subprocess.run([node, "-p", "require.resolve('playwright-core').replace(/index\\.js$/, 'index.mjs')"],
                                capture_output=True, text=True, timeout=10)
        playwright = result.stdout.strip()
    if not playwright or not Path(playwright).is_file():
        raise Hold("Pass --playwright with the path to Playwright's index.mjs")
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    conditions = {key: getattr(args, key) for key in ("seed", "difficulty", "graphics", "start_wave",
                  "sample_ms", "strategy", "viewport")}
    conditions.update({"horizon_seconds": args.seconds, "recording": args.record,
                       "record": args.record, "source_sha": args.source,
                       "package_manifest_sha256": expected["package_manifest_sha256"]})
    with tempfile.TemporaryDirectory(prefix="dd-e08-game-") as temp:
        root = Path(temp) / "game"
        expected["source_files_verified"] = check_game_archive(args.package, checkout, expected, root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalGame, directory=str(root)))
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        try:
            query = urlencode(dict.fromkeys(("c02", "a04Family", "park13", "archExp", "perf01", "showcase", "qa"), 1))
            config = {"address": f"http://127.0.0.1:{server.server_port}/index.html?{query}", "out": str(out),
                      "checkout": str(checkout), "playwright": str(Path(playwright).resolve()),
                      "executable": executable, "conditions": conditions, "provenance": expected}
            config_path = Path(temp) / "run.json"
            write_json(config_path, config)
            with (out / "browser.log").open("wb") as log:
                process = subprocess.Popen([node, str(HERE / "e08/browser.mjs"), str(config_path)],
                                           stdout=log, stderr=log, start_new_session=True)
                try:
                    exit_code = process.wait(timeout=args.seconds + 240)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
                    exit_code = 124
        finally:
            server.shutdown()
            server.server_close()
            server_thread.join()
    if not (out / "report.json").is_file():
        raise Hold(f"Browser produced no report, exit {exit_code}. See {out / 'browser.log'}")
    report = read_report(out / "report.json")
    if exit_code and not report.get("errors"):
        report.setdefault("errors", []).append(f"Browser process exited {exit_code}")
        report["terminal"] = {"kind": "error"}
        write_json(out / "report.json", report)
    result = analyze(report, expected)
    write_json(out / "review.json", result)
    try:
        write_json(out / "index.json", clip_index(out, report))
    except Hold as exc:
        result["accepted"] = False
        result["status"] = "held"
        result["issues"].append({"code": "recording-invalid", "detail": str(exc)})
        write_json(out / "review.json", result)
        write_json(out / "index.json", {"report": "report.json", "chapters": chapter_windows(report["samples"]),
                                        "recording_error": str(exc)})
        return 1, result
    return int(not result["accepted"]), result


def make_evidence(out, inputs):
    """Collect independent browser reports and playable recordings into indexed segments."""
    with tempfile.TemporaryDirectory(prefix="dd-e08-evidence-", dir=out.resolve().parent) as temporary:
        archive_path = Path(temporary) / "evidence.zip"
        inventory = {}
        segments = []
        with zipfile.ZipFile(archive_path, "x", compression=zipfile.ZIP_DEFLATED) as archive:
            for index, folder in enumerate(inputs, 1):
                report = read_report(folder / "report.json")
                segment = clip_index(folder, report)
                segment["directory"] = f"segment-{index:02d}"
                segment["start_wave"] = report["execution"]["start_wave"]
                segment["scope"] = "campaign-input" if segment["start_wave"] == 1 else "focused-menu-start"
                segment["source_sha"] = report["provenance"]["source_sha"]
                paths = [folder / "report.json", folder / "review.json"]
                if segment.get("video"):
                    paths.append(folder / segment["video"]["file"])
                for path in paths:
                    name = f"{segment['directory']}/{path.name}"
                    inventory[name] = fingerprint(path)
                    archive.write(path, name)
                segments.append(segment)
            manifest = {"schema": "dd-e08-evidence-1", "segments": segments, "files": inventory}
            archive.writestr("index.json", json.dumps(manifest, indent=2))
        with zipfile.ZipFile(archive_path) as archive:
            members = archive_members(archive)
            index, _ = read_member_json(archive, members, "index.json")
            inventory_check(archive, members, index["files"], ("index.json",))
        os.link(archive_path, out)
    return manifest


def cli():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("run", help="play the production UI and collect read-only observations")
    review = commands.add_parser("review", help="validate a saved campaign against an independently pinned ZIP")
    package = commands.add_parser("package", help="compare a release ZIP byte for byte against pinned source")
    for command in (run, review, package):
        command.add_argument("--source", required=True)
        command.add_argument("--package", required=True, type=Path)
    package.add_argument("--checkout", required=True, type=Path)
    package.add_argument("--diagnose", action="store_true", help="report CRLF-only and other mismatches without accepting them")
    review.add_argument("report", type=Path)
    run.add_argument("--checkout", required=True, type=Path)
    run.add_argument("--out", type=Path, required=True, help="new output directory")
    run.add_argument("--strategy", choices=("inactive", "stationary", "mobile"), default="mobile")
    run.add_argument("--difficulty", choices=("easy", "normal", "hard"), default="easy")
    run.add_argument("--graphics", choices=("mobile", "balanced", "cinematic"), default="balanced")
    run.add_argument("--start-wave", type=int, choices=range(1, 18), default=1, metavar="1..17")
    run.add_argument("--seed", type=int, default=808)
    run.add_argument("--seconds", type=int, default=1800)
    run.add_argument("--sample-ms", type=int, default=1000)
    run.add_argument("--viewport", type=int, nargs=2, default=[1280, 720], metavar=("WIDTH", "HEIGHT"))
    run.add_argument("--record", action="store_true")
    run.add_argument("--chromium")
    run.add_argument("--playwright")
    pair = commands.add_parser("compare", help="compare matched strategy or recording runs")
    pair.add_argument("--kind", choices=("strategy", "recording"), required=True)
    pair.add_argument("left", type=Path)
    pair.add_argument("right", type=Path)
    evidence = commands.add_parser("bundle", help="index and validate browser evidence in a new ZIP")
    evidence.add_argument("--out", required=True, type=Path)
    evidence.add_argument("inputs", nargs="+", type=Path)
    summary = commands.add_parser("summarize", help="produce a short machine-readable rollup of local browser runs")
    summary.add_argument("--pin", nargs=2, action="append", required=True, metavar=("SOURCE", "PACKAGE"))
    summary.add_argument("inputs", nargs="+", type=Path)
    media = commands.add_parser("media", help="decode existing video and audit timings, chapter coverage and audio")
    media.add_argument("video", type=Path)
    media.add_argument("--report", type=Path)
    media.add_argument("--source")
    media.add_argument("--sha256")
    media.add_argument("--fps", type=float)
    media.add_argument("--min-seconds", type=float)
    media.add_argument("--require-audio", action="store_true")
    finale = commands.add_parser("finale-probe", help="exercise the exact candidate victory decision in isolation")
    finale.add_argument("--checkout", type=Path, required=True)
    finale.add_argument("--source", required=True)
    intake = commands.add_parser("dd06-intake", help="check isolated destruction coverage and patch compatibility")
    intake.add_argument("--checkout", type=Path, required=True, help="read-only game candidate")
    intake.add_argument("--source", required=True)
    intake.add_argument("--specialist", type=Path, required=True)
    intake.add_argument("--specialist-source", required=True)
    intake.add_argument("--patch-base", required=True)
    args = parser.parse_args()
    try:
        if args.command in ("run", "review", "package"):
            if not SHA.fullmatch(args.source):
                raise Hold("Pin the exact 40-character source SHA")
            expected = game_provenance(args.package, args.source)
            if args.command == "run":
                if (not 1 <= args.seconds <= 7200 or not 250 <= args.sample_ms <= 5000
                        or not 0 <= args.seed < 2**32 or any(not 240 <= side <= 3840 for side in args.viewport)):
                    raise Hold("Run duration, sample period, seed or viewport is outside the supported range")
                code, result = run_browser(args, expected)
            elif args.command == "review":
                result = analyze(read_report(args.report), expected)
                code = int(not result["accepted"])
            else:
                checkout = args.checkout.resolve()
                verify_checkout(checkout, args.source)
                checked = check_game_archive(args.package, checkout, expected, diagnose=args.diagnose)
                result = {**expected, **checked} if args.diagnose else {**expected, "source_files_verified": checked}
                code = int(result.get("byte_exact") is False)
        elif args.command == "compare":
            result = compare(read_report(args.left), read_report(args.right), args.kind)
            code = int(not result["valid"])
        elif args.command == "bundle":
            result = make_evidence(args.out, args.inputs)
            code = 0
        elif args.command in ("finale-probe", "dd06-intake"):
            if not SHA.fullmatch(args.source):
                raise Hold("Pin the exact candidate source SHA")
            checkout = args.checkout.resolve()
            verify_checkout(checkout, args.source)
            if args.command == "finale-probe":
                result = {"source_sha": args.source, **run_probe(checkout, "e08-finale-probe.mjs")}
                code = int(not result["complete_objective_gate"])
            else:
                if not SHA.fullmatch(args.specialist_source) or not SHA.fullmatch(args.patch_base):
                    raise Hold("Pin the exact specialist HEAD and patch base")
                specialist = args.specialist.resolve()
                verify_checkout(specialist, args.specialist_source)
                result = inspect_intake(checkout, args.source, specialist, args.specialist_source, args.patch_base)
                code = int(not result["reviewable_for_host_intake"])
        elif args.command == "media":
            if args.source and not SHA.fullmatch(args.source):
                raise Hold("Pin the exact 40-character source SHA")
            result = inspect_video(args.video, read_report(args.report) if args.report else {}, args.sha256,
                                   args.fps, args.min_seconds, args.require_audio, args.source)
            code = int(not result["passed"])
        else:
            packages = {}
            for source, package in args.pin:
                if not SHA.fullmatch(source) or source in packages:
                    raise Hold("Supply one exact source SHA and package per source")
                packages[source] = game_provenance(package, source)
            result = summarize(args.inputs, packages)
            code = 0
    except (Hold, OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile, subprocess.TimeoutExpired) as exc:
        print(json.dumps({"status": "held", "detail": str(exc)}), file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, allow_nan=False))
    return code


if __name__ == "__main__":
    sys.exit(cli())

"""Review a packaged benchmark against an independent feature list."""

import math
import re
import tempfile
import zipfile
from collections import Counter, defaultdict
from fractions import Fraction
from pathlib import Path

from artifacts import archive_members, copy_member, inventory_check, read_member_json
from contracts import validate
from observation import Hold, probe, strict_json

CONTROL = re.compile(r"[\x00-\x1f\x7f]")
VIDEO_FORMATS = {
    ".webm": ("matroska", {"vp8", "vp9", "av1"}),
    ".mp4": ("mov", {"h264", "hevc", "av1", "vp9"}),
}


def video_metadata(path, decoder, codecs):
    args = ["-protocol_whitelist", "file", "-f", decoder, "-i", str(path)]
    result, text = probe(
        ["ffprobe", "-v", "error", *args, "-select_streams", "v:0",
         "-show_entries", "stream=codec_name,width,height,avg_frame_rate,r_frame_rate,duration:format=duration",
         "-of", "json"], path.parent, timeout=25,
    )
    if result["state"] != "ok":
        raise Hold(f"ffprobe {result['state']}")
    try:
        doc = strict_json(text)
        stream = doc["streams"][0]
        stream_duration = stream.get("duration")
        duration = float(stream_duration if stream_duration not in {None, "N/A"}
                         else doc["format"]["duration"])
        rate = stream.get("avg_frame_rate")
        fps = float(Fraction(stream["r_frame_rate"] if rate in {None, "0/0", "0/1"} else rate))
        width, height, codec = stream["width"], stream["height"], stream["codec_name"]
        if not (math.isfinite(duration) and duration > 0 and math.isfinite(fps) and fps > 0
                and width > 0 and height > 0 and codec in codecs):
            raise ValueError
    except (KeyError, IndexError, TypeError, ValueError, ZeroDivisionError, OverflowError) as exc:
        raise Hold("Video stream, codec, duration or frame rate is invalid") from exc
    decode, _ = probe(
        ["ffmpeg", "-nostdin", "-v", "error", "-xerror", *args,
         "-map", "0:v:0", "-frames:v", "1", "-f", "null", "-"], path.parent, timeout=25,
    )
    if decode["state"] != "ok":
        raise Hold(f"ffmpeg first-frame decode {decode['state']}")
    return {"codec": codec, "width": width, "height": height, "fps": round(fps, 3),
            "duration_ms": round(duration * 1000), "decode": "first-frame-passed"}


def collect_videos(archive, members, records, errors, warnings):
    observed = {}
    seen = set()
    with tempfile.TemporaryDirectory(prefix="dd-infra-video-") as tmp:
        for index, record in enumerate(records):
            name = record["file"]
            if name in seen or name not in members or name == "evidence.json":
                errors.append(f"Video is duplicated or absent from the ZIP: {name!r}")
                continue
            seen.add(name)
            extension = Path(name).suffix.lower()
            if extension not in VIDEO_FORMATS:
                errors.append(f"Expected a WebM or MP4 clip: {name}")
                continue
            path = Path(tmp) / f"video-{index}{extension}"
            copy_member(archive, members[name], path)
            try:
                observed[name] = {**video_metadata(path, *VIDEO_FORMATS[extension]), "hud_declared": record["hud"]}
            except Hold as exc:
                errors.append(f"{name}: {exc}")
            else:
                media = observed[name]
                if media["width"] < 1280 or media["height"] < 720 or media["fps"] < 29.5:
                    warnings.append(f"{name}: below the 1280×720 at 30 fps capture target")
            finally:
                path.unlink()
    return observed


def chapter_index(chapters, videos, scenarios, errors):
    indexed = []
    previous = {}
    for record in sorted(chapters, key=lambda item: (item["video"], item["start_ms"])):
        name, start, end = record["video"], record["start_ms"], record["end_ms"]
        scenario = scenarios.get(record["scenario"])
        if (
            name not in videos or scenario is None or not record["title"].strip()
            or start >= end or end > videos[name]["duration_ms"] or start < previous.get(name, 0)
            or scenario["status"] == "skipped"
        ):
            errors.append(f"Invalid, overlapping or out-of-range chapter for {record['scenario']} at {start} ms")
            continue
        previous[name] = end
        indexed.append({**record, "status": scenario["status"]})
    for name in videos.keys() - previous.keys():
        errors.append(f"Decoded clip has no usable chapter: {name}")
    return indexed


def coverage_features(config, mode, feature):
    features = config["features"]
    if mode == "individual":
        if feature not in features:
            raise Hold("Individual mode needs an existing --feature ID")
        return {feature: features[feature]}
    if feature:
        raise Hold("--feature is only supported in individual mode")
    selected = {key: value for key, value in features.items() if mode == "full" or value["new"]}
    if not selected:
        raise Hold("Coverage policy contains no features for the requested mode")
    return selected


def legacy_review(archive, members, mode, required):
    data, _ = read_member_json(archive, members, "report.json")
    rows = data.get("results", [])
    scenarios = []
    if isinstance(rows, list):
        for item in rows:
            if isinstance(item, dict) and isinstance(item.get("id"), str):
                status = "skipped" if item.get("status") == "skipped" else "passed" if item.get("passed") is True else "failed"
                scenarios.append({"id": CONTROL.sub("", item["id"][:80]), "status": status})
    return {"passed": False, "format": "legacy", "mode": mode, "covered": {}, "missing": sorted(required),
            "scenarios": scenarios, "videos": {}, "chapter_index": [], "warnings": [],
            "errors": ["Legacy report lacks the versioned evidence inventory and indexed runtime video"]}


def review(path, config, expected, mode="full", feature=None):
    validate("coverage", config)
    required = coverage_features(config, mode, feature)
    with zipfile.ZipFile(path) as archive:
        members = archive_members(archive)
        if "evidence.json" not in members and "report.json" in members:
            return legacy_review(archive, members, mode, required)
        evidence, _ = read_member_json(archive, members, "evidence.json")
        validate("benchmark", evidence)
        inventory_check(archive, members, evidence["files"], ["evidence.json"])
        errors = [f"Evidence {field} differs from the expected value"
                  for field in ("source_sha", "build", "package_manifest_sha256")
                  if evidence[field] != expected[field]]
        if evidence["mode"] != mode:
            errors.append("Evidence run mode differs from the requested review")
        warnings = []
        scenarios = {row["id"]: row for row in evidence["scenarios"]}
        if len(scenarios) != len(evidence["scenarios"]):
            raise Hold("Duplicate scenario ID in evidence")
        videos = collect_videos(archive, members, evidence["videos"], errors, warnings)
        index = chapter_index(evidence["chapters"], videos, scenarios, errors)
    usable = {chapter["scenario"] for chapter in index if videos[chapter["video"]]["hud_declared"]}
    if mode == "full" and not usable:
        errors.append("Full benchmark requires at least one decoded, indexed runtime clip with HUD declared")
    covered = defaultdict(list)
    for identity, row in scenarios.items():
        payload = row["files"]
        if any(name not in evidence["files"] for name in payload) or (row.get("trace") and row["trace"] not in payload):
            errors.append(f"{identity}: referenced evidence or trace is missing from its file list")
            continue
        if row["status"] != "passed":
            errors.append(f"{identity}: {row['status']}" + (" without a reason" if not row.get("reason") else ""))
            continue
        assertions = row["assertions"]
        if not assertions or not all(item["passed"] and item["check"].strip() for item in assertions.values()):
            errors.append(f"{identity}: passed status conflicts with absent or failed assertions")
            continue
        for key, assertion in assertions.items():
            if key not in config["features"]:
                errors.append(f"{identity}: feature {key} is absent from the coverage policy")
                continue
            rule = required.get(key)
            if not rule:
                continue
            kind = assertion["evidence"]
            if rule["evidence"] == "visual" and kind != "visual":
                continue
            if kind == "visual" and identity not in usable:
                continue
            if kind == "nonvisual" and not (payload and assertion.get("justification", "").strip()):
                continue
            if rule["ordinary"] and row["input"] != "ordinary":
                continue
            if rule.get("trace") and not row.get("trace"):
                continue
            covered[key].append(identity)
    missing = sorted(required.keys() - covered.keys())
    return {
        "format": "benchmark-v1", "mode": mode, "passed": not (errors or missing),
        "source_sha": evidence["source_sha"], "build": evidence["build"],
        "package_manifest_sha256": evidence["package_manifest_sha256"], "graphics": evidence["graphics"],
        "covered": dict(covered), "missing": missing, "videos": videos, "chapter_index": index,
        "scenarios": [{"id": row["id"], "status": row["status"], "input": row["input"],
                       **({"reason": row["reason"]} if row.get("reason") else {})} for row in scenarios.values()],
        "status_counts": dict(Counter(row["status"] for row in scenarios.values())),
        "errors": errors, "warnings": warnings,
    }


def timestamp(milliseconds):
    seconds, ms = divmod(milliseconds, 1000)
    minutes, sec = divmod(seconds, 60)
    hour, minute = divmod(minutes, 60)
    return f"{hour:02}:{minute:02}:{sec:02}.{ms:03}"

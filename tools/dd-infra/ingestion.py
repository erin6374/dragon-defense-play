"""Read packaged Evaluation06 recordings and classify release evidence."""

import hashlib
import re
import tempfile
from pathlib import Path
from zipfile import ZipFile

from artifacts import archive_members, copy_member, read_member_json
from observation import Hold, probe, strict_json

MAX_ARCHIVE = 192 * 1024**2
PEAK = re.compile(r"max_volume:\s*([-+]?\d+(?:\.\d+)?|-inf)\s*dB")


def audio_content(target, demuxer, cwd):
    check, output = probe(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-v", "info",
                           "-protocol_whitelist", "file", "-f", demuxer, "-i", str(target),
                           "-map", "0:a:0", "-vn", "-af", "volumedetect", "-f", "null", "-"],
                          cwd, timeout=60, include_stderr=True)
    peak = PEAK.findall(output)
    if check["state"] != "ok" or not peak:
        return {"state": "unverified", "decoder": check["state"]}
    value = float(peak[-1])
    return {"state": "silent" if value <= -90 else "audible_signal",
            "peak_dbfs": value if value != float("-inf") else None}


def fingerprint(path):
    if not path.is_file() or path.stat().st_size > MAX_ARCHIVE:
        raise Hold("Evidence archive must be a regular file within the size limit")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def inspect(path, expected):
    digest = fingerprint(path)
    with ZipFile(path) as archive, tempfile.TemporaryDirectory(prefix="dd-infra-ingest-") as working:
        members = archive_members(archive)
        if sum(entry.file_size for entry in members.values()) > MAX_ARCHIVE:
            raise Hold("Evidence archive exceeds the expanded size limit")
        report, _ = read_member_json(archive, members, "report.json")
        index, _ = read_member_json(archive, members, "chapter-index.json")
        provenance = report.get("session", {}).get("provenance", {})
        package = provenance.get("package", {})
        if (report.get("schema") != 2 or package.get("sourceCommit") != expected["source_sha"]
                or package.get("manifestSha256") != expected["package_manifest_sha256"]
                or report["session"].get("build") != expected["build"]):
            raise Hold("Evidence report differs from the requested package source, manifest or build")
        rows = report.get("results")
        if not isinstance(rows, list) or len(rows) > 100 or any(
            not isinstance(row, dict) or not isinstance(row.get("id"), str) for row in rows
        ):
            raise Hold("Invalid benchmark chapter list")
        ids = [row["id"] for row in rows]
        indexed = index.get("chapters")
        if not isinstance(indexed, list) or len(set(ids)) != len(ids) or [
            item.get("id") for item in indexed if isinstance(item, dict)
        ] != ids or len(indexed) != len(ids):
            raise Hold("Chapter index differs from the benchmark report")
        if any(
            item.get("video") != row.get("video") or item.get("passed") != row.get("passed")
            or type(item.get("startMs")) is not int or type(item.get("endMs")) is not int
            or not 0 <= item["startMs"] <= item["endMs"]
            or (i > 0 and item["startMs"] < indexed[i-1]["endMs"])
            for i, (item, row) in enumerate(zip(indexed, rows))
        ):
            raise Hold("Indexed chapter media or timestamps differ from the report")
        inventory = report.get("files")
        if not isinstance(inventory, dict) or set(inventory) != set(members) - {
            "report.json", "chapter-index.json", "index.html"
        }:
            raise Hold("Evidence inventory differs from the ZIP entries")
        for name, entry in inventory.items():
            if not isinstance(entry, dict) or entry.get("bytes") != members[name].file_size:
                raise Hold(f"Evidence size differs from the inventory: {name}")

        decoder, output = probe(["ffprobe", "-version"], working)
        if decoder["state"] == "ok":
            decoder["version"] = next(iter(output.splitlines()), "")[:120]
        clips = []
        seen = set()
        boot = report.get("startupVideo")
        if index.get("startup") != boot:
            raise Hold("Startup index differs from the benchmark report")
        items = [("startup", boot, boot is not None, report.get("startupRecordingError"))]
        items += [(row["id"], row.get("video"), row.get("passed") is True, row.get("error")) for row in rows]
        for number, (identity, clip, passed, error) in enumerate(items):
            name = clip.get("file") if isinstance(clip, dict) else None
            timed_out = isinstance(error, str) and "time budget" in error.lower()
            run_state = "chapter_timeout" if timed_out else "passed" if passed else "failed"
            record = {"id": identity, "run_state": run_state, "error": error, "file": name}
            if name is None:
                record["media_state"] = "missing"
            elif (not isinstance(name, str) or name in seen or name not in inventory
                  or Path(name).suffix not in {".webm", ".mp4"}
                  or clip.get("bytes") != members[name].file_size):
                raise Hold("Invalid or repeated chapter media entry")
            elif decoder["state"] != "ok":
                record["media_state"] = "decoder_unavailable"
            else:
                target = Path(working) / (str(number) + Path(name).suffix)
                copy_member(archive, members[name], target)
                demuxer = "matroska" if target.suffix == ".webm" else "mov"
                check, output = probe(["ffprobe", "-v", "error", "-protocol_whitelist", "file",
                                       "-f", demuxer, "-i", str(target), "-count_frames",
                                       "-show_entries", "stream=codec_type,codec_name,nb_read_frames",
                                       "-of", "json"], working, timeout=60)
                record["media_state"] = "decoder_timeout" if check["state"] == "timeout" else "decode_failed"
                if check["state"] == "ok":
                    streams = strict_json(output).get("streams", [])
                    frames = {stream.get("codec_type"): stream.get("nb_read_frames", "0") for stream in streams}
                    video = str(frames.get("video", "0"))
                    if video.isdecimal() and int(video) >= 2:
                        record.update(media_state="decoded", video_frames=int(video), audio_frames=frames.get("audio"))
                        if identity == "audio":
                            record["audio_content"] = (audio_content(target, demuxer, working)
                                                       if frames.get("audio") not in {None, "0", "N/A"}
                                                       else {"state": "missing"})
                target.unlink()
            if name is not None:
                seen.add(name)
            clips.append(record)
        result = {
            "source_sha": expected["source_sha"], "package_manifest_sha256": expected["package_manifest_sha256"],
            "archive_sha256": digest, "mode": report.get("mode"), "decoder": decoder,
            "runtime_passed": report.get("passed") is True and bool(rows) and not report.get("missing"),
            "renderer": provenance.get("renderer"), "clips": clips, "missing": report.get("missing", []),
            "fatal": report.get("fatal"),
        }
    if fingerprint(path) != digest:
        raise Hold("Evidence archive changed during ingestion")
    result["reviewable"] = result["runtime_passed"] and all(
        row["run_state"] == "passed" and row["media_state"] == "decoded" for row in clips
    ) and (report.get("mode") != "full" or any(row["id"] == "audio"
                                               and row.get("audio_content", {}).get("state") == "audible_signal"
                                               for row in clips))
    return result

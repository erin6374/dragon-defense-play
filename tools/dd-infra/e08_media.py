"""Check existing E08 media and distinguish playback from campaign evidence."""

import hashlib
import statistics
from pathlib import Path

from benchmark import VIDEO_FORMATS, video_metadata
from e08_review import CHAPTERS, WAVES, exception_paths, issue, is_number
from ingestion import audio_content
from observation import Hold, probe, strict_json


def cadence(timestamps, fps):
    if len(timestamps) < 2 or any(not is_number(value) for value in timestamps):
        raise Hold("Video has too few usable presentation timestamps")
    period = 1 / fps
    gaps = [after - before for before, after in zip(timestamps, timestamps[1:])]
    return {
        "decoded_frames": len(timestamps),
        "first_pts_seconds": timestamps[0], "last_pts_seconds": timestamps[-1],
        "nonincreasing_pts": sum(delta <= 0 for delta in gaps),
        "max_gap_seconds": round(max(gaps), 4),
        "gaps_over_two_frame_periods": sum(delta > period * 2.05 for delta in gaps),
        "estimated_unfilled_frame_slots": sum(max(0, round(delta * fps) - 1)
                                             for delta in gaps if delta > period * 1.5),
    }


def chapter_check(report, duration, problems):
    rows = report.get("cumulativeVideo", {}).get("chapters")
    if not isinstance(rows, list):
        return {"windows": [], "observed_waves": [], "missing_waves": WAVES}
    cursor = 0
    valid = []
    for row in rows:
        start, end, wave, chapter = (row.get(key) for key in ("startSec", "endSec", "wave", "chapter"))
        if (type(chapter) is not int or not 1 <= chapter <= len(CHAPTERS)
                or type(wave) is not int or wave not in range(CHAPTERS[chapter-1][0], CHAPTERS[chapter-1][1] + 1)
                or not is_number(start) or not is_number(end) or not 0 <= start < end
                or start + .08 < cursor or end > duration + .25):
            issue(problems, "chapter-window-invalid", {key: row.get(key) for key in ("chapter", "wave", "startSec", "endSec")})
            continue
        if start - cursor > .25:
            issue(problems, "chapter-gap", [cursor, start])
        cursor = end
        valid.append({"chapter": chapter, "wave": wave, "start_seconds": start, "end_seconds": end})
    waves = sorted({row["wave"] for row in valid})
    if valid and abs(cursor - duration) > .25:
        issue(problems, "chapter-duration-mismatch", {"indexed_end": cursor, "video_end": duration})
    return {"windows": valid, "observed_waves": waves, "missing_waves": [wave for wave in WAVES if wave not in waves]}


def inspect_video(path, report, expected_sha=None, expected_fps=None, minimum_seconds=None, require_audio=False,
                  source_sha=None):
    path = Path(path).resolve()
    fmt = VIDEO_FORMATS.get(path.suffix.lower())
    if fmt is None:
        raise Hold("Only local MP4 and WebM inputs are supported")
    demuxer, codecs = fmt
    options = ["-protocol_whitelist", "file", "-f", demuxer, "-i", str(path)]
    stream_state, stream_body = probe(["ffprobe", "-v", "error", *options, "-select_streams", "v:0",
                                      "-show_entries", "stream=codec_name,width,height,duration:format=duration",
                                      "-of", "json"], path.parent, timeout=20)
    if stream_state["state"] != "ok":
        raise Hold("Video stream could not be probed")
    container = strict_json(stream_body)
    if not container.get("streams"):
        raise Hold("Video container has no video stream")
    stream = container["streams"][0]
    raw_duration = stream.get("duration") or container.get("format", {}).get("duration")
    metadata = None
    if raw_duration not in (None, "N/A"):
        if float(raw_duration) > 7200:
            raise Hold("Video exceeds the two-hour audit limit")
        metadata = video_metadata(path, demuxer, codecs)
    with path.open("rb") as media_file:
        digest = hashlib.file_digest(media_file, "sha256").hexdigest()
    problems = exception_paths(report)
    if expected_sha and digest != expected_sha:
        issue(problems, "video-sha-mismatch", digest)
    state, body = probe(["ffprobe", "-v", "error", *options, "-select_streams", "v:0",
                         "-show_frames", "-show_entries", "frame=best_effort_timestamp_time", "-of", "json"],
                        path.parent, timeout=90)
    if state["state"] != "ok":
        raise Hold(f"Video timestamp decoding failed: {state['state']}")
    timestamps = [float(row["best_effort_timestamp_time"]) for row in strict_json(body)["frames"]]
    if len(timestamps) < 2:
        raise Hold("Video has too few usable presentation timestamps")
    positive_gaps = [b - a for a, b in zip(timestamps, timestamps[1:]) if b > a]
    if not positive_gaps:
        raise Hold("Video has no advancing presentation timestamps")
    inferred_interval = statistics.median(positive_gaps)
    fps = expected_fps or (metadata["fps"] if metadata else 1 / inferred_interval)
    if not is_number(fps) or fps <= 0 or fps > 240:
        raise Hold("Frame cadence must be between 0 and 240 fps")
    frame_evidence = cadence(timestamps, fps)
    if metadata is None:
        if stream.get("codec_name") not in codecs or min(stream["width"], stream["height"]) < 1:
            raise Hold("Video stream codec or dimensions are invalid")
        metadata = {"codec": stream["codec_name"], "width": stream["width"], "height": stream["height"],
                    "duration_ms": round((timestamps[-1] + inferred_interval) * 1000),
                    "duration_basis": "last presentation timestamp plus median frame interval"}
        issue(problems, "container-duration-missing", "Decoded timestamps provide an estimate")
    seconds = metadata["duration_ms"] / 1000
    if seconds > 7200:
        raise Hold("Video exceeds the two-hour audit limit")
    if minimum_seconds and seconds < minimum_seconds:
        issue(problems, "video-duration-short", {"expected_seconds": minimum_seconds, "actual_seconds": seconds})
    if frame_evidence["nonincreasing_pts"]:
        issue(problems, "invalid-frame-clock", frame_evidence["nonincreasing_pts"])
    if frame_evidence["gaps_over_two_frame_periods"]:
        issue(problems, "video-frame-timing-gaps", frame_evidence["gaps_over_two_frame_periods"])
    if seconds - timestamps[-1] > max(3 / fps, .25):
        issue(problems, "video-tail-incomplete", round(seconds - timestamps[-1], 4))
    decode, _ = probe(["ffmpeg", "-v", "error", "-xerror", "-nostdin", "-threads", "1",
                       *options, "-map", "0:v:0", "-f", "null", "-"], path.parent, timeout=90)
    if decode["state"] != "ok":
        issue(problems, "video-full-decode-failed", decode["state"])
    audio_check, audio_stream = probe(["ffprobe", "-v", "error", *options, "-select_streams", "a:0",
                                       "-show_entries", "stream=codec_name", "-of", "json"], path.parent, timeout=20)
    audio = {"state": "unverified"}
    if audio_check["state"] == "ok":
        audio = (audio_content(path, demuxer, path.parent) if strict_json(audio_stream)["streams"]
                 else {"state": "missing-stream"})
    if audio["state"] == "audible_signal":
        state, packets = probe(["ffprobe", "-v", "error", *options, "-select_streams", "a:0",
                                "-show_packets", "-show_entries", "packet=pts_time,duration_time", "-of", "json"],
                               path.parent, timeout=45)
        end = None
        if state["state"] == "ok":
            ends = [float(packet["pts_time"]) + float(packet.get("duration_time", "0"))
                    for packet in strict_json(packets)["packets"]
                    if packet.get("pts_time") not in (None, "N/A") and packet.get("duration_time") != "N/A"]
            end = round(max(ends), 4) if ends else None
        audio["last_packet_end_seconds"] = end
        if require_audio and (end is None or seconds - end > .5):
            issue(problems, "audio-tail-unverified", {"audio_end": end, "video_end": seconds})
    if require_audio and audio["state"] != "audible_signal":
        issue(problems, "audio-unverified", audio["state"])
    declared = report.get("cumulativeVideo", {})
    if declared.get("sizeBytes") not in (None, path.stat().st_size):
        issue(problems, "video-size-mismatch", declared["sizeBytes"])
    if declared.get("file") not in (None, path.name):
        issue(problems, "video-filename-mismatch", declared["file"])
    observed_source = report.get("provenance", {}).get("source_sha") or report.get("source")
    if source_sha and observed_source != source_sha:
        issue(problems, "report-source-unverified", observed_source)
    chapters = chapter_check(report, seconds, problems)
    if "cumulativeVideo" in report and chapters["missing_waves"]:
        issue(problems, "chapter-wave-coverage-incomplete", chapters["missing_waves"])
    diagnostic = report.get("schemaVersion", "").startswith("e08-")
    if diagnostic:
        issue(problems, "diagnostic-producer-report", "QA stage coverage cannot attest continuous normal input")
    return {
        "schema": "dd-e08-media-1", "file": path.name, "bytes": path.stat().st_size, "sha256": digest,
        "video": metadata, "audio": audio, "full_decode": decode["state"], "timestamp_cadence": frame_evidence,
        "frame_rate_basis": ("requested capture FPS" if expected_fps else
                             "container-declared FPS" if raw_duration not in (None, "N/A")
                             else "median decoded timestamp interval"),
        "frame_rate": round(fps, 4), "chapters": chapters, "expected_source_sha": source_sha,
        "report_source_sha": observed_source, "diagnostic": diagnostic,
        "passed": not problems, "issues": problems,
    }

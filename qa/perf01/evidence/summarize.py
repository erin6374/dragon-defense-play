"""Aggregate finished PERF01 benchmark directories by exact source and scene."""
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path


METRICS = {
    "frameP95": "p95FrameMs",
    "frameP99": "p99FrameMs",
    "frameMax": "maxFrameMs",
    "submitMax": "maxRendererSubmitMs",
    "drawMax": "maxDrawCalls",
    "stalls100": "stalls100",
}


def allocation_delta(summary, field):
    start = (summary.get("resourceAuditAtStart") or {}).get("counters", {})
    end = (summary.get("resourceAudit") or {}).get("counters", {})
    return end.get(field, 0) - start.get(field, 0)


def case_metrics(raw, phase):
    summary = phase["summary"]
    frames = phase["samples"]
    sample = {key: summary[field] for key, field in METRICS.items()}
    draw_calls = sorted(frame["drawCalls"] for frame in frames)
    warmup = (raw["identity"].get("warmup") or {}).get("warmup", {})
    sample.update(
        frames=len(frames),
        submissions100=summary["rendererBlocks100"],
        p95Draws=draw_calls[int((len(draw_calls) - 1) * .95)],
        compileRequests=allocation_delta(summary, "shaderCompilations"),
        linkRequests=allocation_delta(summary, "programLinks"),
        uploads=(
            allocation_delta(summary, "textureUploads")
            + allocation_delta(summary, "textureSubUploads")
            + allocation_delta(summary, "compressedTextureUploads")
        ),
        texturesCreated=allocation_delta(summary, "texturesCreated"),
        readyMs=raw["readyMs"],
        schoolReadyMs=raw["schoolReadyMs"],
        prewarmElapsedMs=warmup.get("elapsedMs", 0),
    )
    gpu = [
        row
        for row in raw.get("gpu", {}).get("samples", [])
        if summary["startUTC"] <= row["utc"] <= summary["endUTC"]
    ]
    if gpu:
        sample["deviceGpuPctMean"] = statistics.mean(float(row["gpu"]) for row in gpu)
        sample["deviceVramMiBMax"] = max(float(row["vramMiB"]) for row in gpu)
    return sample


def aggregate(directories):
    grouped = defaultdict(list)
    test_runs = [json.loads((directory / "index.json").read_text(encoding="utf-8")) for directory in directories]
    for directory, runs in zip(directories, test_runs):
        for run in runs["runs"]:
            raw = json.loads((directory / (run["label"] + ".json")).read_text(encoding="utf-8"))
            if not raw["pass"]:
                continue
            state = raw["state"]
            for phase in raw["phases"]:
                key = state["preset"], state["scene"], phase["phase"], raw["head"]
                grouped[key].append(case_metrics(raw, phase))

    groups = []
    for (preset, scene, phase, head), samples in sorted(grouped.items()):
        metrics = {}
        for key in sorted(set().union(*samples)):
            values = [sample[key] for sample in samples if key in sample and sample[key] is not None]
            if values:
                metrics[key] = {
                    "median": round(statistics.median(values), 2),
                    "min": round(min(values), 2),
                    "max": round(max(values), 2),
                    "total": round(sum(values), 2),
                }
        groups.append(dict(preset=preset, scene=scene, phase=phase, head=head, runs=len(samples), metrics=metrics))
    return dict(test=test_runs, groups=groups)


if __name__ == "__main__":
    print(json.dumps(aggregate([Path(arg) for arg in sys.argv[1:]]), indent=2))

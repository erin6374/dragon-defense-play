"""Compare matching visual benchmark runs and export a bounded evidence bundle."""
import argparse
import html
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageChops, ImageOps

MAX_BUNDLE_BYTES = 24 * 1024 * 1024


def load_run(folder):
    report = json.loads((folder / "report.json").read_text(encoding="utf-8"))
    if report["schema"] != 1 or not re.fullmatch(r"[0-9a-f]{40}", report["source"]):
        raise ValueError("Unsupported benchmark report")
    images = {}
    for result in report["results"]:
        for frame in result.get("frames", []):
            name = frame["file"]
            if not re.fullmatch(r"[a-z0-9-]+\.png", name) or name in images:
                raise ValueError(f"Invalid or duplicate screenshot name: {name}")
            images[name] = folder / name
    return report, images


def difference(before, after, output):
    with Image.open(before) as left, Image.open(after) as right:
        if left.size != right.size:
            raise ValueError(f"Image dimensions differ for {before.name}")
        colors = ImageChops.difference(left.convert("RGB"), right.convert("RGB"))
        red, green, blue = colors.split()
        largest = ImageChops.lighter(ImageChops.lighter(red, green), blue)
        changed = sum(largest.histogram()[13:]) / (left.width * left.height)
        ImageOps.colorize(largest, "#080d16", "#ffb347").save(output)
        return {"changedFraction": round(changed, 6), "dimensions": list(left.size)}


def gallery(report, comparisons):
    source = html.escape(report["source"])
    sections = []
    for result in report["results"]:
        feature = html.escape(result["id"])
        status = "Passed" if result["passed"] else "Failed"
        frames = []
        for frame in result.get("frames", []):
            name = html.escape(frame["file"])
            delta = comparisons.get(frame["file"], {})
            details = ""
            if delta:
                details = f' · {delta["changedFraction"]:.2%} pixels changed · <a href="{delta["diff"]}">Difference</a>'
            frames.append(f'<figure><a href="{name}"><img src="{name}" alt="{name}"></a>'
                          f'<figcaption>{name}{details}</figcaption></figure>')
        sections.append(f'<section data-feature="{feature}"><h2>{feature} · {status}</h2>'
                        f'<div class="grid">{"".join(frames)}</div></section>')
    features = "".join(f'<option>{html.escape(result["id"])}</option>' for result in report["results"])
    state = html.escape(report["mode"])
    return f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dragon Defense Evaluation Benchmarks</title>
<style>
body{{background:#121821;color:#e8edf5;font:16px system-ui;max-width:1100px;margin:auto;padding:24px}}
a{{color:#91cfff}} code{{overflow-wrap:anywhere}} figure{{margin:0}} img{{width:100%;display:block}}
.grid{{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr))}}
figcaption{{margin:6px 0}} select,button{{font:inherit;padding:6px}}
</style>
<h1>Dragon Defense Evaluation Benchmarks</h1>
<p>Source <code>{source}</code> · {state} run · <a href="report.json">Raw report</a></p>
<p>{html.escape(report["scope"])}</p>
<label for="feature">Show results</label>
<select id="feature"><option value="">All features in this run</option>{features}</select>
{"".join(sections)}
<script>
document.getElementById('feature').addEventListener('change', event => {{
  for (const section of document.querySelectorAll('[data-feature]')) {{
    section.hidden = !!event.target.value && section.dataset.feature !== event.target.value;
  }}
}});
</script>
"""


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("candidate", type=Path)
    args.add_argument("--baseline", type=Path)
    args.add_argument("--max-changed", type=float, default=0.12)
    options = args.parse_args()
    if not 0 <= options.max_changed <= 1:
        args.error("--max-changed must be between 0 and 1")
    root = options.candidate
    candidate, screenshots = load_run(root)
    comparisons, errors, artifacts = {}, [], list(screenshots.values())
    baseline_source = None
    if options.baseline:
        baseline, prior = load_run(options.baseline)
        baseline_source = baseline["source"]
        if not baseline["passed"]:
            errors.append("The baseline browser benchmark failed")
        if candidate["config"] != baseline["config"] or candidate["renderer"]["renderer"] != baseline["renderer"]["renderer"]:
            errors.append("Baseline and candidate launch configuration or renderer differ")
        if candidate.get("fixture") != baseline.get("fixture"):
            errors.append("Baseline and candidate scenario setup differ")
        for name, current in screenshots.items():
            if name not in prior:
                errors.append(f"Baseline is missing {name}")
                continue
            target = root / ("diff-" + name)
            measurement = difference(prior[name], current, target)
            comparisons[name] = {**measurement, "diff": target.name}
            artifacts.append(target)
            if measurement["changedFraction"] > options.max_changed:
                errors.append(f"{name} exceeds the configured pixel-difference limit")
    lifecycle = None
    if {"building-intact.png","building-damage-100.png"} <= screenshots.keys():
        target = root / "diff-building-collapse.png"
        lifecycle = difference(screenshots["building-intact.png"], screenshots["building-damage-100.png"], target)
        artifacts.append(target)
        if lifecycle["changedFraction"] <= 0.002:
            errors.append("Collapse did not produce a visibly different image")
    summary = {"source":candidate["source"], "baseline":baseline_source, "maxChanged":options.max_changed,
               "comparisons":comparisons, "collapse":lifecycle, "errors":errors,
               "passed":candidate["passed"] and not errors}
    (root / "visual-report.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
    (root / "index.html").write_text(gallery(candidate, comparisons),encoding="utf-8")
    artifacts += [root / name for name in ("report.json","visual-report.json","index.html","session-telemetry.json","panel-feature-benchmark.zip")
                  if (root / name).is_file()]
    if sum(file.stat().st_size for file in artifacts) > MAX_BUNDLE_BYTES:
        raise ValueError("Evidence exceeds the 24 MiB budget")
    with ZipFile(root / "dd03-evidence.zip", "w", ZIP_DEFLATED) as bundle:
        for file in artifacts:
            bundle.write(file, file.name)
    print(json.dumps(summary))
    return 0 if summary["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

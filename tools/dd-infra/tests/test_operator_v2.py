import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import adapters
import benchmark
import checkpoint
import director
from artifacts import REQUIRED_RUNTIME, archive_members, package_check
from ddinfra import load_task, new_result
from observation import ASSIGNMENT, CANDIDATE, Hold, registered_comments
from registry import DD03, inspect_manifest

SHA = "a" * 40
DIGEST = "b" * 64
EXPECTED = {"source_sha": SHA, "package_manifest_sha256": DIGEST, "build": "fixture-build"}
FEATURES = {
    "launch": {"description": "Ordinary launch", "evidence": "visual", "new": False, "ordinary": True},
    "rescue": {"description": "Visible rescue", "evidence": "visual", "new": True, "ordinary": True, "trace": True},
}
COVERAGE = {"schema_version": 1, "features": FEATURES}


def hashes(files):
    return {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()} for name, data in files.items()}


def archive(path, files):
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as stream:
        for name, data in files.items():
            stream.writestr(name, data)


def benchmark_fixture(folder, content=b"fixture WebM", **overrides):
    path = folder / "evidence.zip"
    files = {"capture.webm": content, "trace.json": b"{}"}
    data = {
        "schema_version": 1, "mode": "full", **EXPECTED,
        "graphics": {"backend": "ANGLE", "device": "SwiftShader", "software": True},
        "files": hashes(files),
        "videos": [{"file": "capture.webm", "capture": "packaged-runtime", "hud": True}],
        "chapters": [{"video": "capture.webm", "scenario": "run-one", "title": "Launch and rescue",
                      "start_ms": 0, "end_ms": 800}],
        "scenarios": [{"id": "run-one", "status": "passed", "input": "ordinary", "seed": 1, "flags": {},
                       "trace": "trace.json", "files": ["trace.json"],
                       "assertions": {name: {"passed": True, "evidence": "visual", "check": "Visible on screen"}
                                      for name in FEATURES}}],
    }
    data.update(overrides)
    archive(path, {**files, "evidence.json": json.dumps(data)})
    return path


class EvidenceTests(unittest.TestCase):
    def test_package_inventory_build_and_runtime_paths(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "package.zip"
            files = {name: b"fixture bytes" for name in REQUIRED_RUNTIME}
            labels = {"version": "1.0", "build": "fixture-build"}
            files["build-info.json"] = json.dumps(labels).encode()
            manifest = json.dumps({"commit": SHA, **labels, "files": hashes(files)}).encode()
            payload = {"game/" + name: value for name, value in files.items()}
            payload["game/PACKAGE-MANIFEST.json"] = manifest
            archive(path, payload)
            result = package_check(path, SHA)
            self.assertEqual(result["build"], "fixture-build")
            self.assertEqual(result["archive_sha256"], hashlib.sha256(path.read_bytes()).hexdigest())
            with self.assertRaisesRegex(Hold, "requested download digest"):
                package_check(path, SHA, zip_digest=DIGEST)
            with self.assertRaisesRegex(Hold, "source or SHA-256"):
                package_check(path, "c" * 40, DIGEST)
            with self.assertRaisesRegex(Hold, "required runtime"):
                package_check(path, SHA, required=["missing.js"])
            payload["game/index.html"] = b"x" * len(files["index.html"])
            archive(path, payload)
            with self.assertRaisesRegex(Hold, "SHA-256 mismatch"):
                package_check(path, SHA)

    def test_zip_rejects_traversal_duplicate_and_case_collision(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "bad.zip"
            for files in ({"../evil": b"a"}, {"video.webm": b"a", "VIDEO.webm": b"b"},
                          {"dir": b"a", "dir/inside": b"b"}, {"a/CON": b"a"}):
                archive(path, files)
                with zipfile.ZipFile(path) as z, self.assertRaises(Hold):
                    archive_members(z)

    def test_video_metadata_chapters_and_provenance(self):
        if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
            self.skipTest("FFmpeg tools unavailable")
        with tempfile.TemporaryDirectory() as raw:
            root = Path(raw)
            media = root / "fixture.webm"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                            "testsrc2=size=160x90:rate=30:duration=1", "-c:v", "libvpx", "-threads", "1", str(media)],
                           check=True, capture_output=True, timeout=20)
            path = benchmark_fixture(root, content=media.read_bytes())
            result = benchmark.review(path, COVERAGE, EXPECTED)
            self.assertTrue(result["passed"], result)
            self.assertEqual(result["videos"]["capture.webm"]["decode"], "first-frame-passed")
            self.assertEqual(result["chapter_index"][0]["end_ms"], 800)
            self.assertEqual(result["covered"]["rescue"], ["run-one"])
            self.assertTrue(result["warnings"])
            mismatch = benchmark.review(path, COVERAGE, dict(EXPECTED, source_sha="f" * 40))
            self.assertFalse(mismatch["passed"])
            self.assertTrue(any("source_sha" in message for message in mismatch["errors"]))

    def test_ordinary_coverage_failed_skip_and_out_of_range(self):
        meta = {"width": 1920, "height": 1080, "fps": 30, "duration_ms": 900}
        start = {"id": "start", "status": "passed", "input": "assisted", "seed": 1, "flags": {},
                 "files": ["trace.json"], "assertions": {"launch": {"passed": True, "evidence": "visual", "check": "boot"}}}
        failed = dict(start, id="failed-run", status="failed", reason="Timeout")
        skipped = dict(start, id="skipped-run", status="skipped", reason="Unavailable")
        chapters = [{"scenario": "start", "video": "capture.webm", "title": "Assisted attempt", "start_ms": 0, "end_ms": 500},
                    {"scenario": "failed-run", "video": "capture.webm", "title": "Failure", "start_ms": 450, "end_ms": 910}]
        with tempfile.TemporaryDirectory() as raw, patch("benchmark.video_metadata", return_value=meta):
            result = benchmark.review(benchmark_fixture(Path(raw), scenarios=[start, failed, skipped], chapters=chapters),
                                      COVERAGE, EXPECTED)
        self.assertEqual(result["missing"], ["launch", "rescue"])
        self.assertEqual(result["status_counts"], {"passed": 1, "failed": 1, "skipped": 1})
        self.assertEqual(len(result["chapter_index"]), 1)
        self.assertTrue(any("out-of-range" in message for message in result["errors"]))

    def test_snapshot_zip_is_held_as_legacy(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "legacy.zip"
            archive(path, {"report.json": json.dumps({"results": [{"id": "launch", "passed": True}]}),
                           "launch.png": b"old PNG"})
            result = benchmark.review(path, COVERAGE, EXPECTED)
            self.assertFalse(result["passed"])
            self.assertEqual(result["format"], "legacy")

    def test_new_and_single_feature_coverage(self):
        self.assertEqual(set(benchmark.coverage_features(COVERAGE, "new", None)), {"rescue"})
        self.assertEqual(set(benchmark.coverage_features(COVERAGE, "individual", "launch")), {"launch"})
        with self.assertRaises(Hold):
            benchmark.coverage_features(COVERAGE, "individual", "unknown")

    def test_full_even_nonvisual_policy_needs_video_and_detects_hidden_failure(self):
        nonvisual = {"schema_version": 1, "features": {
            "metrics": {"description": "Metrics", "evidence": "nonvisual", "new": True, "ordinary": False},
        }}
        row = {"id": "metrics", "status": "passed", "input": "assisted", "seed": 1, "flags": {},
               "files": ["trace.json"], "assertions": {"metrics": {
                   "passed": False, "evidence": "nonvisual", "check": "threshold", "justification": "measured",
               }}}
        with tempfile.TemporaryDirectory() as raw:
            result = benchmark.review(benchmark_fixture(Path(raw), scenarios=[row], videos=[], chapters=[]),
                                      nonvisual, EXPECTED)
        self.assertFalse(result["passed"])
        self.assertIn("metrics", result["missing"])
        self.assertTrue(any("requires at least one decoded" in error for error in result["errors"]))
        self.assertTrue(any("failed assertions" in error for error in result["errors"]))


class OperatorTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = json.loads((ROOT / "examples/observations.json").read_text())
        self.task = load_task(ROOT / "examples/task.json")

    def build(self, plan=None):
        rows, findings = inspect_manifest(self.snapshot)
        return director.build_view(self.snapshot, rows, findings, plan)

    def test_reconciliation_dependency_maturity_and_prompt(self):
        plan = {"schema_version": 1, "manifest_sha": self.snapshot["manifest_sha"],
                "dependencies": {ASSIGNMENT: {DD03: self.snapshot["heads"][CANDIDATE]}},
                "features": {"rescue": {"assignment": DD03, "stage": "executed",
                                        "evidence_ref": "fixture-run", "source_sha": self.snapshot["heads"][CANDIDATE]}}}
        # The fixture uses the short authority records and supplies its verified title locally.
        self.snapshot["manifest"]["assignments"][0]["execution_registry"]["displayed_title"] = "DD-INFRA fixture"
        view = self.build(plan)
        self.assertEqual(view["assignments"][ASSIGNMENT]["receipt"]["state"], "structured_match")
        self.assertEqual(view["metrics"]["declared_maturity_at_matching_pin"], {"executed": 1})
        self.assertIn("DRY-RUN", director.universal_prompt(self.snapshot, view, ASSIGNMENT))
        self.snapshot["heads"][CANDIDATE] = "c" * 40
        moved = self.build(plan)
        self.assertIn("dependency:" + DD03, moved["assignments"][ASSIGNMENT]["holds"])
        self.assertEqual(moved["declared_features"]["rescue"]["pin_state"], "unconfirmed")
        with self.assertRaises(Hold):
            director.universal_prompt(self.snapshot, moved, ASSIGNMENT)

    def test_dependencies_hold_on_cycle_and_stale_manifest(self):
        pin = self.task["expected_head"]
        plan = {"schema_version": 1, "manifest_sha": self.snapshot["manifest_sha"],
                "dependencies": {ASSIGNMENT: {DD03: pin}, DD03: {ASSIGNMENT: pin}}}
        with self.assertRaisesRegex(Hold, "Dependency cycle"):
            self.build(plan)
        with self.assertRaisesRegex(Hold, "exact observed"):
            self.build(dict(plan, manifest_sha=SHA))

    def test_receipt_conflict_is_reconciled(self):
        old = self.snapshot["comments"][0]
        self.snapshot["comments"].append(dict(old, id=999, body=old["body"].replace(
            self.task["executor_id"], "00000000-0000-4000-8000-000000000000")))
        view = self.build()
        self.assertEqual(view["assignments"][ASSIGNMENT]["receipt"]["state"], "conflicting_executor")

    def test_historical_receipts_load_by_exact_reference_and_label_failed_reads(self):
        def response(url):
            ref = int(url.rsplit("/", 1)[1])
            if ref == 103:
                raise Hold("simulated unavailable receipt")
            return {"id": ref}, False
        with patch("observation.get_json", side_effect=response) as lookup:
            observed, failed = registered_comments([101, 102, 103], [{"id": 101}])
        self.assertEqual(lookup.call_count, 2)
        self.assertEqual(observed, [{"id": 102}])
        self.assertEqual(failed, {103: "simulated unavailable receipt"})

    def test_v1_migration_keeps_plans_and_persists_continuity(self):
        with tempfile.TemporaryDirectory() as raw:
            state = Path(raw)
            with sqlite3.connect(state / "dd-infra.sqlite3") as old:
                for statement in checkpoint.SCHEMA:
                    old.execute(statement)
                old.execute(f"PRAGMA application_id = {checkpoint.APPLICATION_ID}")
                old.execute("PRAGMA user_version = 1")
                old.execute("INSERT INTO metadata VALUES ('fixture')")
            result = new_result(self.task, self.snapshot)
            view = self.build()
            with checkpoint.open_ledger(state, ROOT, "fixture") as db:
                saved = checkpoint.plan(db, result)
                self.assertIsNone(checkpoint.continuity(db, view))
            with checkpoint.open_ledger(state, ROOT, "fixture") as db:
                self.assertEqual(checkpoint.status(db), [saved])
                self.assertEqual(checkpoint.continuity(db, view), view)
                self.assertEqual(checkpoint.continuity_history(db), [view])

    def test_codex_recovery_persists_and_locks_thread(self):
        with tempfile.TemporaryDirectory() as raw:
            state = Path(raw)
            events = state / "events.jsonl"
            thread = "11111111-2222-4333-8444-555555555555"
            events.write_text(json.dumps({"type": "thread.started", "thread_id": thread}) + "\n"
                              + json.dumps({"type": "turn.started"}) + "\n" + '{"type":"item.up')
            recovered = adapters.recover_events(events)
            self.assertEqual(recovered["state"], "interrupted")
            result = new_result(self.task, self.snapshot)
            with checkpoint.open_ledger(state, ROOT, "fixture") as db:
                checkpoint.plan(db, result)
                key = self.task["task_id"], result["task_sha256"]
                self.assertEqual(checkpoint.adapter_run(db, *key, recovered), recovered)
            with checkpoint.open_ledger(state, ROOT, "fixture") as db:
                self.assertEqual(checkpoint.adapter_run(db, *key), recovered)
                with self.assertRaisesRegex(Hold, "different Codex CLI thread"):
                    checkpoint.adapter_run(db, *key, dict(recovered, thread_id="other"))
                finished = dict(recovered, state="completed")
                self.assertEqual(checkpoint.adapter_run(db, *key, finished), finished)
                self.assertEqual(checkpoint.adapter_run(db, *key, recovered), finished)
            with patch("adapters.probe", return_value=({"state": "ok"}, "--json --output-schema")) as probe:
                result = adapters.preview(self.task, ROOT, "cli", recovered)
                self.assertIn("--help", probe.call_args.args[0])
            self.assertIs(result["dispatch_permitted"], False)
            self.assertIn("resume", result["argv_preview"])
            self.assertIn(thread, result["argv_preview"])

    def test_codex_events_reject_mixed_threads_and_cli_start_is_preview(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "mix.jsonl"
            line = json.dumps({"type": "thread.started", "thread_id": self.task["executor_id"]})
            path.write_text(line + "\n" + line + "\n")
            with self.assertRaisesRegex(Hold, "one Codex CLI invocation"):
                adapters.recover_events(path)
        with patch("adapters.probe", return_value=({"state": "ok"}, "--json --output-schema")):
            view = adapters.preview(self.task, ROOT, "cli", None)
        self.assertEqual(view["action"], "start")
        self.assertIs(view["dispatch_permitted"], False)
        self.assertIn("read-only", view["argv_preview"])


if __name__ == "__main__":
    unittest.main()

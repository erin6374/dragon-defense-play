import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import adapters
import checkpoint
import director
import ingestion
from ddinfra import load_task, new_result
from observation import ASSIGNMENT, BRANCH, Hold
from registry import inspect_manifest, verify_task


class CycleTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = json.loads((ROOT / "examples/observations.json").read_text())
        self.task = load_task(ROOT / "examples/task.json")

    def test_current_reserve_is_not_activatable_under_historical_ready(self):
        manifest = self.snapshot["manifest"]
        manifest["dispatch_policy"]["manual_approval_required"] = False
        manifest["director_notes"]["operating_system_v2"] = {
            "status": "active", "queue_revision": "v3-001", "queues": [{
                "assignment_id": ASSIGNMENT, "branch": BRANCH, "status": "hold_codex",
                "activation_mode": "reserve_hold", "last_observed": self.task["expected_head"], "tasks": [],
            }],
        }
        rows, findings = inspect_manifest(self.snapshot)
        view = director.build_view(self.snapshot, rows, findings)
        self.assertEqual(view["assignments"][ASSIGNMENT]["dispatch_policy"], "reserve")
        with self.assertRaisesRegex(Hold, "activation in reserve"):
            verify_task(self.task, self.snapshot, rows, findings)

    def test_stale_pin_proposal_requires_ancestry_and_never_changes_snapshot(self):
        self.snapshot["heads"][BRANCH] = "a" * 40
        original = json.dumps(self.snapshot, sort_keys=True)
        rows, findings = inspect_manifest(self.snapshot)
        for relation, expected in (("fast_forward", "director_review"), ("unknown", "hold"),
                                   ("not_fast_forward", "hold")):
            proposal = director.pin_proposals(self.snapshot, rows, findings, lambda old, new: relation)
            item = next(row for row in proposal["proposals"] if row["assignment_id"] == ASSIGNMENT)
            self.assertEqual(item["disposition"], expected)
        self.assertEqual(json.dumps(self.snapshot, sort_keys=True), original)

    def test_resource_limit_survives_terminal_event_and_suppresses_adapter_arguments(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "events.jsonl"
            events = [{"type": "thread.started", "thread_id": self.task["executor_id"]},
                      {"type": "turn.started"},
                      {"type": "error", "message": "You've hit your usage limit"},
                      {"type": "turn.failed", "error": {"message": "interrupted"}}]
            path.write_text("".join(json.dumps(event) + "\n" for event in events))
            recovery = adapters.recover_events(path)
            with patch("adapters.probe") as probe:
                plan = adapters.preview(self.task, ROOT, "cli", recovery)
                probe.assert_not_called()
            self.assertEqual(recovery["state"], "resource_limited")
            self.assertEqual(plan["action"], "hold")
            self.assertIs(plan["dispatch_permitted"], False)
            self.assertNotIn("argv_preview", plan)
            with checkpoint.open_ledger(Path(raw), ROOT, "fixture") as db:
                task = checkpoint.plan(db, new_result(self.task, self.snapshot))
                key = task["task_id"], task["task_sha256"]
                checkpoint.adapter_run(db, *key, recovery)
                self.assertEqual(checkpoint.adapter_run(db, *key, dict(recovery, state="interrupted")), recovery)

    def test_cycle_persists_plan_and_recovers_in_separate_invocations(self):
        with tempfile.TemporaryDirectory() as raw:
            directory = Path(raw)
            events = directory / "events.jsonl"
            events.write_text(json.dumps({"type": "thread.started", "thread_id": self.task["executor_id"]}) + "\n")
            argv = [sys.executable, str(ROOT / "ddinfra.py"), "--fixture",
                    str(ROOT / "examples/observations.json"), "cycle", "--state-dir", raw,
                    "--task", str(ROOT / "examples/task.json"), "--events", str(events)]
            result = subprocess.run(argv, capture_output=True, text=True, timeout=20)
            report = json.loads(result.stdout)
            self.assertEqual(report["task"]["status"], "planned")
            self.assertEqual(report["adapter"]["action"], "resume")
            self.assertFalse(report["dispatch_permitted"])
            resumed = subprocess.run(argv[:-2], capture_output=True, text=True, timeout=20)
            self.assertEqual(json.loads(resumed.stdout)["adapter"]["recovery"], report["adapter"]["recovery"])

    def test_resource_limit_before_thread_has_no_recovery_handle(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "events.jsonl"
            path.write_text(json.dumps({"type": "error", "code": "insufficient_quota"}))
            with self.assertRaisesRegex(Hold, "before creating a thread"):
                adapters.recover_events(path)

    def evidence_zip(self, path):
        clip = {"file": "videos/audio.webm", "bytes": 3}
        startup = {"file": "videos/start.webm", "bytes": 3}
        expected = {"source_sha": "a" * 40, "package_manifest_sha256": "b" * 64, "build": "fixture-build"}
        row = {"id": "audio", "video": clip, "passed": False, "error": "Chapter exceeded its time budget"}
        report = {
            "schema": 2, "mode": "full", "passed": False, "results": [row], "startupVideo": startup,
            "session": {"build": expected["build"], "provenance": {"package": {
                "sourceCommit": expected["source_sha"], "manifestSha256": expected["package_manifest_sha256"],
            }}},
            "files": {name: {"bytes": 3} for name in (clip["file"], startup["file"])},
        }
        with ZipFile(path, "w") as archive:
            archive.writestr("report.json", json.dumps(report))
            archive.writestr("chapter-index.json", json.dumps({"startup": startup, "chapters": [
                dict(row, startMs=0, endMs=300)
            ]}))
            for name in report["files"]:
                archive.writestr(name, b"src")
        return expected

    def test_ingestion_distinguishes_decoder_timeout_and_silent_audio(self):
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "evidence.zip"
            expected = self.evidence_zip(path)
            with patch("ingestion.probe", return_value=({"state": "unavailable"}, "")):
                report = ingestion.inspect(path, expected)
            audio = report["clips"][1]
            self.assertEqual(audio["run_state"], "chapter_timeout")
            self.assertEqual(audio["media_state"], "decoder_unavailable")
            streams = json.dumps({"streams": [
                {"codec_type": "video", "nb_read_frames": "10"},
                {"codec_type": "audio", "nb_read_frames": "40"},
            ]})
            with patch("ingestion.probe", side_effect=[({"state": "ok"}, "ffprobe test"),
                       ({"state": "ok"}, streams), ({"state": "ok"}, streams),
                       ({"state": "ok"}, "max_volume: -91.0 dB")]):
                report = ingestion.inspect(path, expected)
            self.assertEqual(report["clips"][1]["audio_content"]["state"], "silent")
            self.assertFalse(report["reviewable"])
            with checkpoint.open_ledger(Path(raw), ROOT, "fixture") as db:
                key = expected["source_sha"], "video", report["archive_sha256"]
                self.assertEqual(checkpoint.ingest_evidence(db, *key, report), report)
                self.assertEqual(checkpoint.ingest_evidence(db, *key, {}), report)


if __name__ == "__main__":
    unittest.main()

import copy
import json
import subprocess
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import checkpoint
from ddinfra import load_task, new_result, validate
from observation import ASSIGNMENT, BRANCH, CANDIDATE, DIRECTOR_REF, Hold, collect, probe, strict_json
from registry import (
    ACTIVATION, ANTIGRAVITY_SUSPENSION, AUTH_MANIFEST, DD03, DD10, DD10_SUCCESSION,
    DD03_PENDING, DD03_REGISTRY_PENDING, NOTE, PENDING, authority_draft, inspect_manifest, verify_task,
)

OTHER = "99999999-8888-4777-8666-555555555555"


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = json.loads((ROOT / "examples/observations.json").read_text())
        self.task = load_task(ROOT / "examples/task.json")

    def verify(self):
        rows, findings = inspect_manifest(self.snapshot)
        verify_task(self.task, self.snapshot, rows, findings)

    def test_receipt_verified_authority(self):
        self.verify()
        rows, findings = inspect_manifest(self.snapshot)
        self.assertEqual(rows[DD03]["branch"], CANDIDATE)
        self.assertEqual(
            {f["code"] for f in findings},
            {"historical_writer_route", "superseded_executor_in_assignment_text"},
        )

    def test_original_manifest_after_first_receipt(self):
        self.snapshot["manifest_sha"] = self.task["manifest_sha"] = AUTH_MANIFEST
        self.snapshot["heads"][DIRECTOR_REF] = AUTH_MANIFEST
        manifest = self.snapshot["manifest"]
        manifest["director_notes"][NOTE]["infrastructure"]["status"] = PENDING
        manifest["director_notes"][NOTE]["dd03"]["status"] = DD03_PENDING
        del manifest["director_notes"][ACTIVATION]
        manifest["assignments"][0]["execution_registry"] = {"status": PENDING}
        manifest["assignments"][0]["observed_head"] = None
        manifest["assignments"][1]["execution_registry"]["status"] = DD03_REGISTRY_PENDING
        self.verify()
        _, findings = inspect_manifest(self.snapshot)
        self.assertFalse(any(item["level"] == "error" for item in findings))

    def test_activated_candidate_may_advance_independently_of_launch_pin(self):
        pin = "9" * 40
        self.snapshot["manifest"]["assignments"][1]["execution_registry"]["authorized_candidate_head"] = pin
        self.snapshot["heads"][CANDIDATE] = pin
        rows, findings = inspect_manifest(self.snapshot)
        self.assertEqual(rows[DD03]["initial_head"], "1" * 40)
        self.assertEqual(rows[DD03]["expected_head"], pin)
        self.assertEqual(rows[DD03]["pin_source"], "execution_registry.authorized_candidate_head")
        self.assertFalse(any(item["level"] == "error" for item in findings))

        self.snapshot["heads"][CANDIDATE] = "a" * 40
        _, findings = inspect_manifest(self.snapshot)
        warning = next(item for item in findings if item["code"] == "stale_head")
        self.assertEqual(warning["expected"], pin)
        self.assertEqual(warning["observed"], "a" * 40)
        self.verify()

    def test_candidate_activation_mismatch_lists_affected_fields(self):
        manifest = self.snapshot["manifest"]
        dd03_registry = manifest["assignments"][1]["execution_registry"]
        dd03_registry["task_id"] = OTHER
        dd03_registry["authorized_candidate_branch"] = "work/wrong-branch"
        rows, findings = inspect_manifest(self.snapshot)
        errors = {item["code"]: item for item in findings
                  if item["level"] == "error" and item["assignment_id"] == DD03}
        self.assertEqual(errors["incompatible_director_authority"]["fields"],
                         ["execution_registry.authorized_candidate_branch"])
        self.assertEqual(errors["incompatible_activation_receipt"]["fields"],
                         [f"director_notes.{ACTIVATION}.DD03.task_id"])
        self.assertEqual(authority_draft(self.snapshot, rows, findings)["assignments"][DD03]["disposition"], "held")

    def test_authority_draft_is_scoped_and_keeps_protected_pin_separate(self):
        rows, findings = inspect_manifest(self.snapshot)
        draft = authority_draft(self.snapshot, rows, findings)
        self.assertEqual(draft["mode"], "proposal-only")
        self.assertIs(draft["manual_approval_required"], True)
        self.assertEqual(draft["source_manifest_sha"], self.snapshot["manifest_sha"])
        self.assertEqual(set(draft["assignments"]), {DD03, ASSIGNMENT})
        self.assertEqual(draft["protected_staging"], {"branch": "staging/preview13-c02", "head": "2" * 40})
        self.assertEqual(draft["assignments"][DD03]["write_branch"], CANDIDATE)
        self.assertEqual(draft["assignments"][DD03]["disposition"], "reviewable")

    def test_stale_head_holds_even_when_task_matches_remote(self):
        self.snapshot["heads"][BRANCH] = self.task["expected_head"] = "9" * 40
        with self.assertRaisesRegex(Hold, "stale_head"):
            self.verify()

    def test_unrelated_candidate_drift_keeps_independent_plan_eligible(self):
        self.snapshot["heads"][CANDIDATE] = "9" * 40
        self.verify()

    def test_stale_manifest_pin_holds(self):
        self.task["manifest_sha"] = "9" * 40
        with self.assertRaisesRegex(Hold, "manifest pin"):
            self.verify()

    def test_incompatible_authority_holds(self):
        self.snapshot["manifest"]["assignments"][0]["execution_registry"]["claim_ref"] = 100
        with self.assertRaisesRegex(Hold, "incompatible_director_authority"):
            self.verify()

    def test_inconsistent_activation_holds(self):
        self.snapshot["manifest"]["director_notes"][ACTIVATION]["DD_INFRA"]["task_id"] = OTHER
        with self.assertRaisesRegex(Hold, "incompatible_activation_receipt"):
            self.verify()

    def test_protected_ready_writer_reported(self):
        self.snapshot["manifest"]["assignments"].append(
            {"assignment_id": "rogue", "branch": "staging/preview13-c02", "status": "ready"}
        )
        _, findings = inspect_manifest(self.snapshot)
        self.assertIn("protected_writer_route", {f["code"] for f in findings})

    def test_duplicate_ready_branch_and_read_only_exception(self):
        duplicate = copy.deepcopy(self.snapshot["manifest"]["assignments"][0])
        duplicate["assignment_id"] = "other-assignment"
        self.snapshot["manifest"]["assignments"].append(duplicate)
        with self.assertRaisesRegex(Hold, "duplicate_branch_owner"):
            self.verify()
        duplicate["mode"] = "read-only-review"
        self.verify()

    def test_two_ready_writers_sharing_one_claim_reported(self):
        self.snapshot["manifest"]["assignments"].append(
            {"assignment_id": "new-writer", "branch": "work/new", "status": "ready",
             "execution_registry": {"claim_ref": 100}}
        )
        _, findings = inspect_manifest(self.snapshot)
        self.assertEqual(sum(f["code"] == "duplicate_claim" for f in findings), 2)

    def test_ready_suspended_assignment_is_reported(self):
        manifest = self.snapshot["manifest"]
        manifest["director_notes"][ANTIGRAVITY_SUSPENSION] = {"frozen_assignments": [{"id": DD03}]}
        _, findings = inspect_manifest(self.snapshot)
        self.assertIn("ready_during_resource_suspension", {f["code"] for f in findings})

    def test_obsolete_dd10_checkpoint_stop_is_reported(self):
        manifest = self.snapshot["manifest"]
        manifest["director_notes"][DD10_SUCCESSION] = {}
        manifest["assignments"].append(
            {"assignment_id": DD10, "branch": "work/architecture", "status": "ready",
             "objective": "No further source writes until separate bounded acceptance/dispatch."}
        )
        _, findings = inspect_manifest(self.snapshot)
        self.assertIn("superseded_checkpoint_stop", {f["code"] for f in findings})

    def test_competing_local_checkout_and_remote_receipt_hold(self):
        self.snapshot["checkout"]["dirty"] = True
        with self.assertRaisesRegex(Hold, "Checkout origin"):
            self.verify()
        self.snapshot["checkout"]["dirty"] = False
        competing = copy.deepcopy(self.snapshot["comments"][0])
        competing["id"] += 1
        competing["body"] = competing["body"].replace(self.task["executor_id"], OTHER)
        self.snapshot["comments"].append(competing)
        with self.assertRaisesRegex(Hold, "different executor"):
            self.verify()

    def test_duplicate_initial_receipt_holds_even_for_same_executor(self):
        duplicate = dict(self.snapshot["comments"][0], id=self.task["receipt_ref"] + 1)
        self.snapshot["comments"].append(duplicate)
        with self.assertRaisesRegex(Hold, "Exactly one initial"):
            self.verify()

    def test_missing_receipt_holds(self):
        self.snapshot["comments"].clear()
        with self.assertRaisesRegex(Hold, "Exactly one initial"):
            self.verify()

    def test_task_and_result_contract(self):
        validate("result", new_result(self.task, self.snapshot))
        with self.assertRaisesRegex(Hold, "mode"):
            validate("task", dict(self.task, mode="execute"))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "task.json"
            path.write_text(json.dumps(dict(self.task, write_paths=["tools/dd-infra/../other"])))
            with self.assertRaisesRegex(Hold, "normalized"):
                load_task(path)
        with self.assertRaisesRegex(Hold, "Duplicate JSON key"):
            strict_json('{"mode": "execute", "mode": "dry-run"}')

    def test_tool_errors_and_stale_manifest_abort_without_fallback(self):
        info, stdout = probe([sys.executable, "-c", "raise SystemExit(7)"], ROOT)
        self.assertEqual((info, stdout), ({"state": "failed", "exit_code": 7}, ""))
        self.assertEqual(probe(["ddinfra-absent-test-binary"], ROOT)[0]["state"], "unavailable")
        self.assertEqual(
            probe([sys.executable, "-c", "import time; time.sleep(3)"], ROOT, timeout=0.01)[0]["state"],
            "timeout",
        )
        with patch("observation.probe", return_value=({"state": "failed", "exit_code": 128}, "")):
            with self.assertRaisesRegex(Hold, "ls-remote: failed"):
                collect(ROOT)
        with patch("observation.remote_snapshot", return_value=("main", {DIRECTOR_REF: "9" * 40})):
            with self.assertRaisesRegex(Hold, "Director manifest moved"):
                collect(ROOT, self.task["manifest_sha"])

    def test_branch_race_during_live_collection_holds(self):
        heads = self.snapshot["heads"]
        moved = dict(heads, **{BRANCH: "9" * 40})
        with (
            patch("observation.remote_snapshot", side_effect=[("main", heads), ("main", moved)]),
            patch("observation.get_json", return_value=(self.snapshot["manifest"], False)),
            patch("observation.coordination_comments", return_value=({}, [])),
            patch("observation.checkout", return_value={}),
        ):
            with self.assertRaisesRegex(Hold, "changed during preflight"):
                collect(ROOT, self.task["manifest_sha"], with_receipts=True)

    def test_durable_checkpoint_cli_and_idempotent_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            def run(*args, expected=0):
                completed = subprocess.run(
                    [sys.executable, "-B", str(ROOT / "ddinfra.py"), "--repo", str(ROOT),
                     "--fixture", str(ROOT / "examples/observations.json"), *args, "--state-dir", tmp],
                    capture_output=True, text=True, check=False,
                )
                self.assertEqual(completed.returncode, expected, completed.stderr)
                return json.loads(completed.stdout) if completed.stdout else completed.stderr

            task = str(ROOT / "examples/task.json")
            first = run("queue", task)
            self.assertEqual(first[0]["status"], "planned")
            self.assertEqual(run("queue", task), first)
            self.assertEqual(run("status"), first)
            self.assertIn("executor", run("review", self.task["task_id"], "--executor-id", OTHER, expected=2))
            reviewed = run("review", self.task["task_id"], "--executor-id", self.task["executor_id"])
            self.assertEqual(reviewed[0]["status"], "reviewed")
            self.assertEqual(run("queue", task), reviewed)
            self.assertEqual(run("status"), reviewed)

    def test_concurrent_executors_conflicting_write_scope(self):
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp)
            barrier = threading.Barrier(2)

            def reserve(task):
                barrier.wait(timeout=5)
                with checkpoint.open_ledger(state, ROOT, "fixture") as db:
                    try:
                        return checkpoint.plan(db, new_result(task, self.snapshot))["status"]
                    except Hold as exc:
                        return str(exc)

            rival = dict(self.task, task_id="other", executor_id=OTHER)
            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(reserve, (self.task, rival)))
            self.assertEqual(outcomes.count("planned"), 1)
            self.assertEqual(sum("reserved by a different executor" in outcome for outcome in outcomes), 1)

    def test_mutated_task_rejected_and_review_allows_next_milestone(self):
        with tempfile.TemporaryDirectory() as tmp, checkpoint.open_ledger(Path(tmp), ROOT, "fixture") as db:
            original = checkpoint.plan(db, new_result(self.task, self.snapshot))
            with self.assertRaisesRegex(Hold, "different content"):
                checkpoint.plan(db, new_result(dict(self.task, objective="rewritten"), self.snapshot))
            next_task = dict(self.task, task_id="next-milestone")
            with self.assertRaisesRegex(Hold, "pending checkpoint"):
                checkpoint.plan(db, new_result(next_task, self.snapshot))
            checkpoint.review(db, original["task_id"], original["executor_id"])
            self.assertEqual(checkpoint.plan(db, new_result(next_task, self.snapshot))["status"], "planned")
            with self.assertRaisesRegex(Hold, "distinct state directories"):
                with checkpoint.open_ledger(Path(tmp), ROOT, "live"):
                    pass


if __name__ == "__main__":
    unittest.main()

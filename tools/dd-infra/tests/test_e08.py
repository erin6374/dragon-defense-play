"""Synthetic fixtures for the independent gate. Browser observations are separate."""

import copy
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from e08 import check_game_archive, fingerprint, make_evidence, summarize, write_json
from e08_media import cadence, chapter_check
from e08_review import ENCOUNTER_SCHEDULE, SCHEMA, analyze, compare, exception_paths
from observation import Hold

PIN = {"source_sha": "a" * 40, "package_manifest_sha256": "b" * 64, "build": "test",
       "archive_sha256": "c" * 64, "renderer": "fixture"}
READY = dict.fromkeys(("boot", "combined_ready", "school_overlay_ready", "package_verified", "start_clicked"), True)
READY["start_observed"] = {"wave": 1, "active": True, "guardian_seed": 808}


def campaign():
    """Build a complete observation shape to exercise the gate, never a gameplay receipt."""
    targets = [{"id": f"{role}-{i}", "role": role, "alive": True, "player_retired": False}
               for role, count in (("satellite", 12), ("booster", 2), ("orbital-gunship", 2)) for i in range(count)]
    samples = []
    for wave in range(1, 18):
        row = {"wave": wave, "t": wave * 10, "active": True, "encounters": {"meteors": 1}}
        row["encounters"].update({key: 1 for key, waves in ENCOUNTER_SCHEDULE.items() if wave in waves})
        if wave == 17:
            row["orbital"] = {"active_satellites": 12, "targets": targets}
            row.update({"boss_meteors": 5, "powerups": ["blue_fireball", "green_breath",
                                                       "mega_fire_breath", "purple_ram"]})
        if not 9 <= wave <= 12:
            samples.append(row)
            continue
        for offset, phase in enumerate(("approach", "loading", "escort", "safe_escaped")):
            finished = offset == 3
            aircraft = []
            for index in range(wave - 8):
                identity = f"rescue-{wave}-{index}"
                aircraft.append({"role": "evacuation", "id": identity,
                                 "state": "retired" if finished else "active",
                                 "outcome": "escaped" if finished else None,
                                 "flight": {"phase": phase, "aircraftId": identity,
                                            "departure": {"visible": not finished},
                                            "pickupCompleted": offset >= 2, "boardedCount": 6 if offset >= 2 else 0,
                                            "inPlayerView": not finished,
                                            "retirementReason": "outside-player-view" if finished else None}})
            samples.append({**row, "t": row["t"] + offset, "fleet": {"required": wave-8, "aircraft": aircraft}})
    final = {"active_satellites": 0, "targets": [dict(actor, alive=False, destroyed=True, player_retired=True)
                                                for actor in targets]}
    samples.append({"wave": 17, "t": 174, "active": False, "orbital": final,
                    "gates": {"bossDefeated": True, "satellitesCleared": True}})
    extended = []
    for index, row in enumerate(samples):
        extended.append({**row, "game_t": len(extended) * .5})
        if row["active"] and (row["wave"] != samples[index+1]["wave"] or samples[index+1]["active"] is False):
            extended.append({**row, "t": row["t"] + .5, "game_t": len(extended) * .5,
                             "progress": {"settling_or_recovering": True}})
    return {
        "schema": SCHEMA, "provenance": PIN.copy(), "initialization": copy.deepcopy(READY),
        "conditions": {"seed": 808},
        "execution": {"method": "ordinary-browser-input", "start_wave": 1, "forced_victory": False,
                      "injected_entities": False, "mutations": [], "diagnostic_flags": [], "synthetic": False},
        "terminal": {"kind": "victory", "wave": 17, "active": False, "victory_panel": True},
        "scheduled_rules": [{"wave": wave} for wave in range(1, 18)], "samples": extended,
    }


def paired():
    left = campaign()
    left["conditions"] = {**PIN, "browser_version": "fixture", "seed": 808, "start_wave": 1, "recording": False,
                          "strategy": "stationary", "difficulty": "easy", "graphics": "mobile",
                          "viewport": [640, 480], "sample_ms": 500, "horizon_seconds": 12}
    left["samples"] = [{"wave": 1, "t": t, "active": True, "frame_ms": [10, 20], "shots": t,
                        "school": 100, "block": 99,
                        "player": {"position": [0, 30, 0]},
                        "resources": {"used_js_heap_bytes": 1024, "browser_cpu_seconds": t},
                        "occupancy": [{"kind": "meteor", "id": "m1", "x": -65}]} for t in (1, 2, 3)]
    right = copy.deepcopy(left)
    right["conditions"]["strategy"] = "mobile"
    right["samples"][-1]["player"]["position"] = [6, 30, 0]
    return left, right


class Evaluation08Test(unittest.TestCase):
    def test_complete_observation_contract(self):
        result = analyze(campaign(), PIN)
        self.assertTrue(result["accepted"], result["issues"])
        self.assertEqual(result["observed_waves"], list(range(1, 18)))

    def test_nested_errors_and_legacy_success(self):
        legacy = {"passed": True, "schemaVersion": "e08-acceptance-1.0",
                  "chapters": [{"results": {"lastErrors": [{"ok": True}, {"ok": False}]}}]}
        result = analyze(legacy, PIN)
        self.assertFalse(result["accepted"])
        self.assertEqual([issue["code"] for issue in result["issues"]],
                         ["runtime-error", "unsupported-natural-contract", "diagnostic-or-forced-execution"])
        self.assertEqual(exception_paths({"lastErrors": [{"ok": True, "result": {"errors": ["ReferenceError"]}}]})[0]
                         ["detail"], "ReferenceError")

    def test_holds_for_wrong_source_and_incomplete_init(self):
        report = campaign()
        report["provenance"]["package_manifest_sha256"] = "wrong"
        report["initialization"]["boot"] = False
        self.assertEqual({issue["code"] for issue in analyze(report, PIN)["issues"]},
                         {"provenance-mismatch", "initialization-incomplete"})

    def test_holds_for_selected_wave_and_forced_victory(self):
        report = campaign()
        report["execution"].update({"start_wave": 17, "mutations": ["destroyAllSatellites"], "forced_victory": True})
        report["samples"] = [row for row in report["samples"] if row["wave"] == 17]
        result = analyze(report, PIN)
        self.assertFalse(result["accepted"])
        self.assertEqual(result["observed_chapters"], [5])
        self.assertIn("diagnostic-or-forced-execution", {issue["code"] for issue in result["issues"]})

    def test_holds_for_synthetic_or_injected_actor(self):
        report = campaign()
        report["execution"]["synthetic"] = True
        report["samples"][0]["injected_meteors"] = ["fixture"]
        self.assertFalse(analyze(report, PIN)["accepted"])

    def test_destruction_alone_cannot_credit_player(self):
        report = campaign()
        report["samples"][-1]["orbital"]["targets"][14]["player_retired"] = False
        self.assertFalse(analyze(report, PIN)["finale"]["passed"])

    def test_victory_panel_cannot_replace_objective_clearance(self):
        report = campaign()
        report["samples"][-1]["gates"]["bossDefeated"] = False
        result = analyze(report, PIN)
        self.assertFalse(result["accepted"])
        self.assertFalse(result["finale"]["finale_objectives_cleared"])

    def test_full_wave_labels_cannot_replace_elapsed_time_or_recovery(self):
        report = campaign()
        for row in report["samples"]:
            row["game_t"] = 1
        report["samples"][1]["progress"]["settling_or_recovering"] = False
        result = analyze(report, PIN)
        self.assertIn("campaign-timing-incomplete", {item["code"] for item in result["issues"]})
        self.assertEqual(result["timing"]["unverified_exit_waves"], [1])

    def test_persistent_drone_candidate_requires_police_and_military_variants(self):
        report = campaign()
        expected = dict(PIN, campaign_revision="persistent-drones")
        result = analyze(report, expected)
        self.assertIn("police_drones", result["encounters"]["12"]["missing"])
        self.assertIn("military_drones", result["encounters"]["17"]["missing"])

    def test_rescue_missing_boarding_stays_held(self):
        report = campaign()
        for row in report["samples"]:
            if row["wave"] == 9:
                row["fleet"]["aircraft"][0]["flight"]["pickupCompleted"] = False
        self.assertFalse(analyze(report, PIN)["rescue"]["9"]["passed"])

    def test_media_chapter_gap_and_overrun(self):
        problems = []
        result = chapter_check({"cumulativeVideo": {"chapters": [
            {"chapter": 1, "wave": 1, "startSec": 0, "endSec": 3},
            {"chapter": 2, "wave": 7, "startSec": 3.5, "endSec": 6},
            {"chapter": 3, "wave": 10, "startSec": 6, "endSec": 99},
        ]}}, 6.0, problems)
        self.assertEqual(result["observed_waves"], [1, 7])
        self.assertEqual([row["code"] for row in problems], ["chapter-gap", "chapter-window-invalid"])

    def test_media_cadence_reports_timing_gaps_without_native_frame_claim(self):
        result = cadence([0, .033, .066, .066, .2], 30)
        self.assertEqual(result["nonincreasing_pts"], 1)
        self.assertEqual(result["gaps_over_two_frame_periods"], 1)
        self.assertGreater(result["estimated_unfilled_frame_slots"], 0)

    def test_rescue_requires_same_visible_aircraft_until_outside_retirement(self):
        report = campaign()
        waves = [row for row in report["samples"] if row["wave"] == 9]
        waves[1]["fleet"]["aircraft"][0]["flight"]["aircraftId"] = "replacement"
        waves[-1]["fleet"]["aircraft"][0]["flight"]["retirementReason"] = "forced-escape-fixture"
        self.assertFalse(analyze(report, PIN)["rescue"]["9"]["passed"])

    def test_report_cannot_lower_the_encounter_bar(self):
        report = campaign()
        next(row for row in report["samples"] if row["wave"] == 5)["encounters"].pop("police_helicopters")
        self.assertIn("police_helicopters", analyze(report, PIN)["encounters"]["5"]["missing"])

    def test_matched_comparison_and_contaminated_metrics(self):
        left, right = paired()
        result = compare(left, right, "strategy")
        self.assertTrue(result["valid"])
        self.assertEqual(result["right_minus_left"]["world_travel"], 6)
        self.assertEqual(result["left"]["frame_ms_p95"], 20)
        self.assertEqual(result["left"]["distinct_entities_by_region"]["meteor"]["north"], 1)
        right["samples"][0]["lastErrors"] = [{"ok": False, "error": "reference error"}]
        self.assertFalse(compare(left, right, "strategy")["valid"])
        right["conditions"]["seed"] += 1
        with self.assertRaises(Hold):
            compare(left, right, "strategy")

    def test_recording_pair_requires_same_strategy(self):
        left, right = paired()
        right["conditions"]["recording"] = True
        with self.assertRaises(Hold):
            compare(left, right, "recording")
        right["conditions"]["strategy"] = "stationary"
        self.assertTrue(compare(left, right, "recording")["valid"])

    def test_software_performance_pair_is_readable_and_unqualified(self):
        left, right = paired()
        for report in (left, right):
            report["conditions"]["renderer"] = report["provenance"]["renderer"] = "ANGLE SwiftShader"
        comparison = compare(left, right, "strategy")
        self.assertTrue(comparison["valid"])
        self.assertFalse(comparison["native_performance_evidence"]["qualified"])
        self.assertIn("software-renderer", comparison["native_performance_evidence"]["limitations"])

    def test_bundle_hash_and_media_validation(self):
        with tempfile.TemporaryDirectory() as root:
            out = Path(root)
            case = out / "case"
            case.mkdir()
            report, _ = paired()
            report["conditions"]["record"] = True
            write_json(case / "report.json", report)
            write_json(case / "review.json", analyze(report, PIN))
            clip = case / "play.webm"
            clip.write_bytes(b"synthetic-media")
            archive = out / "evidence.zip"
            with patch("e08.video_metadata", return_value={"duration_ms": 2500}) as decoder:
                index = make_evidence(archive, [case])
            decoder.assert_called_once()
            self.assertEqual(index["segments"][0]["chapters"][0]["observed_waves"], [1])
            with zipfile.ZipFile(archive) as bundled:
                self.assertEqual(bundled.read("segment-01/play.webm"), clip.read_bytes())
            clip.unlink()
            with self.assertRaises(Hold):
                make_evidence(out / "absent.zip", [case])

    def test_summary_uses_independent_pins_and_holds_focused_cases(self):
        with tempfile.TemporaryDirectory() as root:
            folder = Path(root)
            report, _ = paired()
            report["conditions"]["record"] = False
            write_json(folder / "report.json", report)
            with self.assertRaises(Hold):
                summarize([folder], {})
            rollup = summarize([folder], {PIN["source_sha"]: PIN})
            result = rollup["runs"][folder.name]
            self.assertFalse(result["accepted"])
            self.assertEqual(result["observed_waves"], [1])
            self.assertIsNone(result["video"])

    def test_package_inventory_does_not_substitute_for_source_match(self):
        with tempfile.TemporaryDirectory() as root:
            folder = Path(root)
            asset = folder / "index.html"
            asset.write_text("canonical", encoding="utf-8")
            package = folder / "game.zip"
            with zipfile.ZipFile(package, "x") as archive:
                archive.write(asset, asset.name)
                archive.writestr("PACKAGE-MANIFEST.json", json.dumps({"files": {asset.name: fingerprint(asset)}}))
            expected = {"archive_sha256": fingerprint(package)["sha256"]}
            with patch("e08.require_git", return_value="index.html\0"):
                self.assertEqual(check_game_archive(package, folder, expected), 1)
                asset.write_text("unexpected", encoding="utf-8")
                with self.assertRaisesRegex(Hold, "differ from the pinned source"):
                    check_game_archive(package, folder, expected)


if __name__ == "__main__":
    unittest.main()

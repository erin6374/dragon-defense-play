"""Independent reports for E08 evidence, campaign progression and matched runs."""

import math
import re
import statistics
from collections import defaultdict

from observation import Hold

SCHEMA = "dd-e08-independent-1"
WAVES = list(range(1, 18))
CHAPTERS = ((1, 4), (5, 8), (9, 12), (13, 16), (17, 17))
ERROR_KEYS = {
    "error", "errors", "lasterrors", "pageerror", "pageerrors", "browsererror", "browsererrors",
    "exception", "exceptions", "unhandledrejection", "unhandledrejections", "fatal",
}
MATCH_FIELDS = ("seed", "difficulty", "graphics", "viewport", "start_wave",
                "sample_ms", "horizon_seconds", "renderer", "browser_version", "source_sha", "package_manifest_sha256")
ENCOUNTER_SCHEDULE = {
    "police_helicopters": range(5, 9), "ice": range(6, 9), "drones": range(6, 9),
    "military_ground": range(13, 18), "gunships": range(15, 18), "background_battle": range(13, 18),
    "fighters": (17,), "hunter_meteors": range(5, 17), "orbital": (17,),
}
PERSISTENT_DRONE_SOURCE = "de9f1626ecd02a16e2c44c6d28a6b4a15639f79a"
PERSISTENT_DRONES = {"police_drones": range(6, 13), "military_drones": range(13, 18)}


def is_number(value):
    return type(value) in {int, float} and math.isfinite(value)


def exception_paths(value, path="$"):
    """Canonical lastErrors may contain successful QA log records."""
    result = []
    if isinstance(value, dict):
        for key, content in value.items():
            member = f"{path}.{key}"
            if key.lower().replace("_", "") in ERROR_KEYS and content:
                entries = content if isinstance(content, list) else [content]
                for index, entry in enumerate(entries):
                    if not entry:
                        continue
                    if isinstance(entry, dict) and entry.get("ok") is True:
                        nested = exception_paths(entry, f"{member}[{index}]")
                        if not nested:
                            continue
                        result.extend(nested)
                        continue
                    result.append({"code": "runtime-error", "path": f"{member}[{index}]", "detail": entry})
            else:
                result.extend(exception_paths(content, member))
    elif isinstance(value, list):
        for index, item in enumerate(value):
            result.extend(exception_paths(item, f"{path}[{index}]"))
    return result


def issue(issues, code, detail):
    issues.append({"code": code, "detail": detail})


def rescue_review(samples):
    by_wave = defaultdict(dict)
    count = defaultdict(set)
    for sample in samples:
        wave = sample["wave"]
        if wave not in (9, 10, 11, 12):
            continue
        fleet = sample.get("fleet") or {}
        if type(fleet.get("required")) is int:
            count[wave].add(fleet["required"])
        for row in fleet.get("aircraft", []):
            if row.get("role") != "evacuation" or not row.get("id"):
                continue
            history = by_wave[wave].setdefault(row["id"], {"phases": [], "identities": set(), "escaped": False,
                                                         "boarded": False, "offscreen_retired": False,
                                                         "hidden_in_view": False})
            flight = row.get("flight") or {}
            phase = flight.get("phase")
            if phase in ("approach", "loading", "escort") and phase not in history["phases"]:
                if (flight.get("departure") or {}).get("visible") is True:
                    history["phases"].append(phase)
            if flight.get("aircraftId"):
                history["identities"].add(flight["aircraftId"])
            history["boarded"] |= (flight.get("pickupCompleted") is True
                                   and is_number(flight.get("boardedCount")) and flight["boardedCount"] > 0)
            history["escaped"] |= row.get("outcome") == "escaped"
            history["offscreen_retired"] |= (
                row.get("state") == "retired" and flight.get("retirementReason") == "outside-player-view"
                and (flight.get("departure") or {}).get("visible") is False
            )
            history["hidden_in_view"] |= (
                flight.get("inPlayerView") is True and (flight.get("departure") or {}).get("visible") is False
                and flight.get("phase") in {"approach", "loading", "escort", "safe_escaped"}
            )
    results = {}
    for wave in (9, 10, 11, 12):
        aircraft = by_wave[wave]
        passed = []
        for identity, row in aircraft.items():
            if (row["phases"] == ["approach", "loading", "escort"] and row["identities"] == {identity}
                    and row["boarded"] and row["escaped"] and row["offscreen_retired"] and not row["hidden_in_view"]):
                passed.append(identity)
        required = wave - 8
        results[str(wave)] = {
            "required": required, "observed_required": sorted(count[wave]), "seen_ids": sorted(aircraft),
            "complete_ids": sorted(passed), "passed": count[wave] == {required} and len(passed) == required,
        }
    return results


def finale_review(samples, capital_ship_role):
    finale = [row for row in samples if row["wave"] == 17]
    orbital = [row.get("orbital") or {} for row in finale]
    satellites = [row["active_satellites"] for row in orbital if type(row.get("active_satellites")) is int]
    assets = defaultdict(set)
    retired = defaultdict(set)
    for row in orbital:
        for actor in row.get("targets", []):
            identity, role = actor.get("id"), actor.get("role")
            if not identity or not role:
                continue
            if actor.get("alive") is True:
                assets[role].add(identity)
            if (identity in assets[role] and actor.get("player_retired") is True
                    and actor.get("alive") is False and actor.get("destroyed") is True):
                retired[role].add(identity)
    counts = {"satellite": 12, capital_ship_role: 2, "orbital-gunship": 2}
    boss_peak = max((row.get("boss_meteors", 0) for row in finale), default=0)
    powerups = {pickup for row in finale for pickup in row.get("powerups", [])}
    storm = boss_peak >= 5 and {"blue_fireball", "green_breath", "mega_fire_breath", "purple_ram"} <= powerups
    complete_gates = any(
        row.get("gates", {}).get("bossDefeated") is True and row.get("gates", {}).get("satellitesCleared") is True
        for row in finale
    )
    return {
        "boss_meteors_peak": boss_peak, "powerups_seen": sorted(powerups), "opening_storm_verified": storm,
        "finale_objectives_cleared": complete_gates,
        "satellites_initial_observed": max(satellites, default=None),
        "satellites_remaining_observed": satellites[-1] if satellites else None,
        "observed_targets": {key: sorted(value) for key, value in assets.items()},
        "player_retired": {key: sorted(value) for key, value in retired.items()},
        "passed": storm and complete_gates and bool(satellites and max(satellites) == 12 and satellites[-1] == 0)
        and all(len(assets[role]) == required and assets[role] == retired[role]
                for role, required in counts.items()),
    }


def encounters_review(samples, rules, persistent_drones):
    rules_by_wave = {row["wave"]: row for row in rules if isinstance(row, dict) and type(row.get("wave")) is int}
    observed = defaultdict(set)
    for row in samples:
        if row.get("active") is True:
            observed[row["wave"]].update(category for category, count in row.get("encounters", {}).items()
                                         if is_number(count) and count > 0)
    schedule = ENCOUNTER_SCHEDULE.copy()
    if persistent_drones:
        del schedule["drones"]
        schedule.update(PERSISTENT_DRONES)
    result = {}
    for wave in WAVES:
        rule = rules_by_wave.get(wave)
        required = {"meteors"} | {counter for counter, waves in schedule.items() if wave in waves}
        missing = required - observed[wave]
        result[str(wave)] = {"observed": sorted(observed[wave]), "missing": sorted(missing),
                             "rules_loaded": rule is not None, "passed": rule is not None and not missing}
    return result


def timing_review(samples):
    observed = defaultdict(list)
    unfinished = []
    max_gap = 0
    for row in samples:
        clock = row.get("game_t")
        if row.get("active") is True and row.get("paused") is not True and is_number(clock):
            observed[row["wave"]].append(clock)
    clocks = [row.get("game_t") for row in samples]
    valid = bool(clocks) and all(is_number(value) and value >= 0 for value in clocks)
    if valid:
        deltas = [b - a for a, b in zip(clocks, clocks[1:])]
        valid = not any(delta < -0.001 for delta in deltas)
        max_gap = max(deltas, default=0)
    transitions = []
    previous = None
    for row in samples:
        if row.get("active") is not True:
            continue
        if previous and previous["wave"] != row["wave"]:
            recovered = previous.get("progress", {}).get("settling_or_recovering") is True
            transitions.append({"from": previous["wave"], "to": row["wave"], "recovery_observed": recovered})
            if not recovered:
                unfinished.append(previous["wave"])
        previous = row
    stalled = sorted(wave for wave, values in observed.items() if values[-1] <= values[0])
    elapsed = clocks[-1] - clocks[0] if valid else None
    return {"game_seconds": elapsed, "wall_seconds": samples[-1]["t"] - samples[0]["t"] if samples else None,
            "clock_valid": valid, "largest_game_gap_seconds": max_gap, "transitions": transitions,
            "unverified_exit_waves": unfinished, "active_without_elapsed_time": stalled}


def analyze(report, expected):
    problems = exception_paths(report)
    schema = report.get("schema")
    provenance = report.get("provenance") or {}
    if schema != SCHEMA:
        issue(problems, "unsupported-natural-contract",
              "Legacy or diagnostic reports cannot prove natural starts and progression")
        if report.get("schemaVersion") == "e08-acceptance-1.0" or "narrative17" in report or "cumulativeVideo" in report:
            issue(problems, "diagnostic-or-forced-execution",
                  "The pinned producer harness starts selected waves with QA and can inject entities or force victory")
        return {"schema": schema, "accepted": False, "status": "held", "issues": problems}
    for key in ("source_sha", "package_manifest_sha256", "build", "archive_sha256"):
        if provenance.get(key) != expected.get(key) or not expected.get(key):
            issue(problems, "provenance-mismatch", key)
    init = report.get("initialization") or {}
    for key in ("boot", "combined_ready", "school_overlay_ready", "package_verified", "start_clicked"):
        if init.get(key) is not True:
            issue(problems, "initialization-incomplete", key)
    renderer = provenance.get("renderer")
    if not isinstance(renderer, str) or not renderer.strip():
        issue(problems, "initialization-incomplete", "renderer")
    execution = report.get("execution") or {}
    start = init.get("start_observed") or {}
    if (start.get("wave") != execution.get("start_wave") or start.get("active") is not True
            or start.get("guardian_seed") != report.get("conditions", {}).get("seed")):
        issue(problems, "initialization-incomplete", "selected campaign did not start at the requested wave and seed")
    if (execution.get("method") != "ordinary-browser-input" or execution.get("mutations") != []
            or execution.get("forced_victory") is not False or execution.get("injected_entities") is not False
            or execution.get("diagnostic_flags") != [] or execution.get("synthetic") is not False):
        issue(problems, "diagnostic-or-forced-execution", "Ordinary no-mutation execution proof absent")
    observations = report.get("samples")
    if not isinstance(observations, list) or any(
        not isinstance(row, dict) or type(row.get("wave")) is not int or row["wave"] not in WAVES
        or not is_number(row.get("t")) or row["t"] < 0 for row in (observations or [])
    ):
        raise Hold("Invalid campaign samples")
    samples = observations
    if any(b["t"] <= a["t"] for a, b in zip(samples, samples[1:])):
        issue(problems, "invalid-sample-clock", "Wall-clock sample time must increase")
    if any(row.get("injected_meteors") for row in samples):
        issue(problems, "diagnostic-or-forced-execution", "Production observer saw test meteors")
    if any(row.get("campaign_mode", {}).get("free_flight") or row.get("campaign_mode", {}).get("trial")
           or any(isinstance(entry, dict) and entry.get("ok") is True for entry in row.get("lastErrors", []))
           for row in samples):
        issue(problems, "diagnostic-or-forced-execution", "Campaign observer recorded QA actions or alternate mode")
    changes = []
    for row in samples:
        if row.get("active") is True and (not changes or changes[-1] != row["wave"]):
            changes.append(row["wave"])
    full = changes == WAVES and execution.get("start_wave") == 1 and init.get("start_clicked") is True
    missing = [wave for wave in WAVES if wave not in changes]
    chapters = [index for index, (start, end) in enumerate(CHAPTERS, 1)
                if all(wave in changes for wave in range(start, end+1))]
    if not full:
        issue(problems, "natural-wave-coverage-incomplete", {"observed": changes, "missing": missing})
    if chapters != [1, 2, 3, 4, 5]:
        issue(problems, "chapter-coverage-incomplete", {"observed": chapters})
    timing = timing_review(samples)
    period = report.get("conditions", {}).get("sample_ms", 1000)
    limit = max(2, period / 500) if type(period) is int and 250 <= period <= 5000 else 2
    timing["allowed_game_gap_seconds"] = limit
    if (not timing["clock_valid"] or timing["active_without_elapsed_time"] or timing["unverified_exit_waves"]
            or timing["largest_game_gap_seconds"] > limit or not timing["game_seconds"]):
        issue(problems, "campaign-timing-incomplete", timing)
    persistent = (expected.get("source_sha") == PERSISTENT_DRONE_SOURCE
                  or expected.get("campaign_revision") == "persistent-drones")
    encounters = encounters_review(samples, report.get("scheduled_rules") or [], persistent)
    for wave, row in encounters.items():
        if not row["passed"]:
            issue(problems, "scheduled-encounter-unverified", {"wave": int(wave), "missing": row["missing"]})
    rescues = rescue_review(samples)
    if not all(row["passed"] for row in rescues.values()):
        issue(problems, "rescue-coverage-incomplete", [int(wave) for wave, row in rescues.items() if not row["passed"]])
    finale = finale_review(samples, "orbital-dreadnought" if persistent else "booster")
    if any(row["wave"] == 17 for row in samples) and not finale["opening_storm_verified"]:
        issue(problems, "finale-opening-storm-unverified", finale["powerups_seen"])
    if not finale["passed"]:
        issue(problems, "finale-player-retirement-unverified", finale["satellites_remaining_observed"])
    terminal = report.get("terminal") or {}
    victory = (terminal.get("kind") == "victory" and terminal.get("wave") == 17
               and terminal.get("active") is False and terminal.get("victory_panel") is True
               and bool(samples) and samples[-1]["wave"] == 17 and samples[-1].get("active") is False)
    if not victory:
        issue(problems, "natural-victory-unverified", terminal.get("kind"))
    runtime_error = any(row["code"] == "runtime-error" for row in problems)
    return {"schema": schema, "source_sha": provenance.get("source_sha"),
            "renderer": renderer, "status": "accepted" if not problems else "held",
            "accepted": not problems, "observed_waves": changes, "observed_chapters": chapters,
            "runtime_error": runtime_error, "rescue": rescues, "finale": finale,
            "encounters": encounters, "timing": timing, "issues": problems}


def quantile(values, proportion):
    values = sorted(value for value in values if is_number(value))
    return round(values[max(0, math.ceil(len(values)*proportion)-1)], 4) if values else None


def metrics(report, window):
    rows = [row for row in report["samples"] if row["t"] <= window]
    if len(rows) < 2:
        raise Hold("Matched overlap needs at least two samples in each run")
    first, last = rows[0], rows[-1]
    wall = last["t"] - first["t"]
    game = (last["game_t"] - first["game_t"]
            if is_number(last.get("game_t")) and is_number(first.get("game_t")) else None)
    coords = [row["player"]["position"] for row in rows if row.get("player", {}).get("position")]
    x_travel = sum(abs(b[0]-a[0]) for a,b in zip(coords, coords[1:]))
    xyz_travel = sum(math.dist(a,b) for a,b in zip(coords, coords[1:]))
    altitude = [pos[1] for pos in coords]
    frames = [item for row in rows for item in row.get("frame_ms", []) if is_number(item) and item > 0]
    regions = defaultdict(set)
    for row in rows:
        for entry in row.get("occupancy", []):
            if not entry.get("id") or not is_number(entry.get("x")):
                continue
            kind = entry["kind"]
            region = "north" if entry["x"] < -35 else "south" if entry["x"] > 35 else "central"
            regions[kind].add((region, entry["id"]))
    resources = {}
    for field in ("geometries", "textures", "used_js_heap_bytes", "browser_cpu_seconds"):
        values = [row.get("resources", {}).get(field) for row in rows]
        populated = [value for value in values if is_number(value)]
        if populated:
            resources[field] = {"start": populated[0], "peak": max(populated), "end": populated[-1]}
    return {
        "samples": len(rows), "max_wave_seen": max(row["wave"] for row in rows),
        "health_school_end": last.get("school"), "health_block_end": last.get("block"),
        "shots_delta": (last["shots"]-first["shots"] if is_number(last.get("shots")) and is_number(first.get("shots")) else None),
        "intercepts_delta": (last["intercepts"] - first["intercepts"]
                             if is_number(last.get("intercepts")) and is_number(first.get("intercepts")) else None),
        "game_seconds": game, "observed_wall_seconds": round(wall, 4),
        "game_seconds_per_wall_second": round(game / wall, 5) if wall > 0 and game is not None else None,
        "x_travel": round(x_travel, 3), "world_travel": round(xyz_travel, 3),
        "min_altitude": min(altitude, default=None), "max_altitude": max(altitude, default=None),
        "frame_count": len(frames), "frame_ms_p50": quantile(frames,.5), "frame_ms_p95": quantile(frames,.95),
        "frame_ms_p99": quantile(frames,.99), "frame_ms_max": round(max(frames), 4) if frames else None,
        "draw_calls_p95": quantile([r.get("draw_calls") for r in rows],.95),
        "resources": resources,
        "occupied_regions": {k: sorted({region for region, _ in items}) for k, items in regions.items()},
        "distinct_entities_by_region": {k: {reg: sum(r == reg for r, _ in items)
                                             for reg in ("north", "central", "south")} for k, items in regions.items()},
    }


def compare(left, right, kind):
    if any(doc.get("schema") != SCHEMA for doc in (left, right)):
        raise Hold("Comparison requires independent E08 observations")
    if any(left.get("conditions", {}).get(key) != right.get("conditions", {}).get(key)
           or left.get("conditions", {}).get(key) is None for key in MATCH_FIELDS):
        raise Hold("Comparison requires matching seed, difficulty, source, renderer and sampling settings")
    a, b = (item.get("conditions", {}) for item in (left, right))
    if kind == "strategy":
        if (a.get("strategy"), b.get("strategy")) != ("stationary", "mobile") or a.get("recording") != b.get("recording"):
            raise Hold("Use stationary then mobile with the same recording state")
    elif (a.get("recording"), b.get("recording")) != (False, True) or a.get("strategy") != b.get("strategy"):
        raise Hold("Use recording off then on with the same strategy")
    for item in (left, right):
        settings, provenance = item["conditions"], item.get("provenance", {})
        if (any(settings[key] != provenance.get(key) for key in ("renderer", "source_sha", "package_manifest_sha256"))
                or item.get("execution", {}).get("synthetic") is not False
                or item.get("initialization", {}).get("start_observed", {}).get("guardian_seed") != settings["seed"]
                or not all(item.get("initialization", {}).get(key) is True for key in
                           ("boot", "combined_ready", "school_overlay_ready", "package_verified", "start_clicked"))):
            raise Hold("Comparison requires independently initialized browser runs with matching provenance")
    histories = [item.get("samples", []) for item in (left, right)]
    for rows in histories:
        if any(not is_number(row.get("t")) or row["t"] < 0 for row in rows) or any(
            b["t"] <= a["t"] for a, b in zip(rows, rows[1:])
        ):
            raise Hold("Comparison needs ordered nonnegative sample timestamps")
    if not all(histories):
        raise Hold("No comparable browser samples")
    stop = min(rows[-1]["t"] for rows in histories)
    x, y = metrics(left,stop), metrics(right,stop)
    diff = {key: round(y[key]-x[key],4) for key in x if is_number(x[key]) and is_number(y.get(key))}
    errors = [exception_paths(item) for item in (left, right)]
    valid = not any(errors) and all(item.get("terminal", {}).get("kind") != "error" for item in (left, right))
    limits = []
    renderer = a["renderer"]
    if re.search(r"swiftshader|llvmpipe|software|basic render", renderer, re.I):
        limits.append("software-renderer")
    elif not re.search(r"nvidia|radeon|intel|apple|adreno|mali|geforce|arc graphics", renderer, re.I):
        limits.append("hardware-renderer-unverified")
    if min(x["observed_wall_seconds"], y["observed_wall_seconds"]) < 30:
        limits.append("observed-window-under-30-seconds")
    if min(x["frame_count"], y["frame_count"]) < 30:
        limits.append("fewer-than-30-frame-intervals")
    if any(not is_number(run["game_seconds"]) or run["game_seconds"] < 1 for run in (x, y)):
        limits.append("less-than-one-second-of-observed-gameplay")
    if not valid:
        limits.append("runtime-errors")
    return {"kind": kind, "common_window_seconds": stop, "left": x,"right": y,"right_minus_left": diff,
            "valid": valid, "native_performance_evidence": {"qualified": not limits, "limitations": limits},
            "left_runtime_errors": errors[0], "right_runtime_errors": errors[1]}

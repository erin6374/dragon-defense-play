"""Local durable dry-run reservations and checkpoints."""

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from observation import Hold, now

APPLICATION_ID = 0x44444931

SCHEMA = (
    "CREATE TABLE metadata (source TEXT NOT NULL)",
    """CREATE TABLE owners (
        assignment_id TEXT PRIMARY KEY,
        branch TEXT NOT NULL UNIQUE,
        executor_id TEXT NOT NULL
    )""",
    """CREATE TABLE plans (
        task_id TEXT PRIMARY KEY,
        assignment_id TEXT NOT NULL REFERENCES owners (assignment_id),
        task_sha256 TEXT NOT NULL,
        stage TEXT NOT NULL CHECK (stage IN ('planned', 'reviewed')),
        result TEXT NOT NULL
    )""",
    "CREATE UNIQUE INDEX one_pending ON plans (assignment_id) WHERE stage = 'planned'",
)
EXTENSIONS = (
    """CREATE TABLE continuity (
        id INTEGER PRIMARY KEY,
        report TEXT NOT NULL
    )""",
    """CREATE TABLE adapter_runs (
        task_id TEXT PRIMARY KEY REFERENCES plans (task_id),
        thread_id TEXT NOT NULL UNIQUE,
        state TEXT NOT NULL
    )""",
)
EVIDENCE = """CREATE TABLE evidence (
    source_sha TEXT NOT NULL,
    kind TEXT NOT NULL,
    digest TEXT NOT NULL,
    report TEXT NOT NULL,
    PRIMARY KEY (source_sha, kind, digest)
)"""


@contextmanager
def transaction(connection):
    connection.execute("BEGIN IMMEDIATE")
    with connection:
        yield


@contextmanager
def open_ledger(state_dir, checkout_root, source=None):
    state_dir = state_dir.resolve()
    if state_dir.is_relative_to(checkout_root.resolve()):
        raise Hold("Place the checkpoint directory outside the Git checkout")
    tool_checkout = Path(__file__).resolve().parents[2]
    if state_dir.is_relative_to(tool_checkout):
        raise Hold("Place the checkpoint directory outside the tooling checkout")
    path = state_dir / "dd-infra.sqlite3"
    if source is not None:
        state_dir.mkdir(parents=True, exist_ok=True)
    if path.is_symlink():
        raise Hold("Checkpoint database may not be a symbolic link")
    if source is None and not path.is_file():
        raise Hold("Checkpoint database does not exist")
    db = sqlite3.connect(path, timeout=5, isolation_level="DEFERRED")
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        with transaction(db):
            app = db.execute("PRAGMA application_id").fetchone()[0]
            if app == 0 and source is not None:
                if db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
                    raise Hold("Checkpoint database path contains another application's tables")
                for statement in SCHEMA:
                    db.execute(statement)
                db.execute(f"PRAGMA application_id = {APPLICATION_ID}")
                db.execute("PRAGMA user_version = 1")
                db.execute("INSERT INTO metadata VALUES (?)", (source,))
            elif app != APPLICATION_ID:
                raise Hold("Unrecognized checkpoint database or schema version")
            ledger_source = db.execute("SELECT source FROM metadata").fetchone()[0]
            if source and ledger_source != source:
                raise Hold("Use distinct state directories for live and fixture observations")
            version = db.execute("PRAGMA user_version").fetchone()[0]
            if version == 1:
                for statement in EXTENSIONS:
                    db.execute(statement)
                version = 2
            if version == 2:
                db.execute(EVIDENCE)
                db.execute("PRAGMA user_version = 3")
            elif version != 3:
                raise Hold("Unrecognized checkpoint database schema version")
        yield db
    finally:
        db.close()


def plan(db, result):
    assignment = result["assignment_id"]
    branch = result["branch"]
    executor = result["executor_id"]
    with transaction(db):
        existing = db.execute("SELECT * FROM plans WHERE task_id = ?", (result["task_id"],)).fetchone()
        if existing:
            if existing["task_sha256"] != result["task_sha256"]:
                raise Hold("Task ID already recorded with different content")
            return json.loads(existing["result"])

        for owner in db.execute(
            "SELECT * FROM owners WHERE assignment_id = ? OR branch = ?", (assignment, branch)
        ):
            if tuple(owner) != (assignment, branch, executor):
                raise Hold("Assignment or branch is reserved by a different executor or assignment")
        pending = db.execute(
            "SELECT task_id FROM plans WHERE assignment_id = ? AND stage = 'planned'", (assignment,)
        ).fetchone()
        if pending:
            raise Hold(f"Review pending checkpoint {pending['task_id']} before planning another milestone")
        db.execute(
            "INSERT INTO owners VALUES (?, ?, ?) ON CONFLICT (assignment_id) DO NOTHING",
            (assignment, branch, executor),
        )
        db.execute(
            "INSERT INTO plans VALUES (?, ?, ?, 'planned', ?)",
            (result["task_id"], assignment, result["task_sha256"], json.dumps(result)),
        )
    return result


def status(db):
    return [json.loads(row["result"]) for row in db.execute("SELECT result FROM plans ORDER BY rowid")]


def ingest_evidence(db, source, kind, digest, report):
    with transaction(db):
        existing = db.execute("SELECT report FROM evidence WHERE source_sha=? AND kind=? AND digest=?",
                              (source, kind, digest)).fetchone()
        if existing:
            return json.loads(existing["report"])
        db.execute("INSERT INTO evidence VALUES (?,?,?,?)", (source, kind, digest, json.dumps(report)))
    return report


def continuity(db, report):
    with transaction(db):
        item = db.execute("SELECT report FROM continuity ORDER BY id DESC LIMIT 1").fetchone()
        previous = json.loads(item["report"]) if item else None
        if previous != report:
            db.execute("INSERT INTO continuity (report) VALUES (?)", (json.dumps(report),))
            db.execute("DELETE FROM continuity WHERE id NOT IN (SELECT id FROM continuity ORDER BY id DESC LIMIT 20)")
        return previous


def continuity_history(db):
    return [json.loads(row["report"]) for row in db.execute("SELECT report FROM continuity ORDER BY id DESC")]


def adapter_run(db, task_id, digest, observation=None):
    with transaction(db):
        plan = db.execute("SELECT task_sha256 FROM plans WHERE task_id = ?", (task_id,)).fetchone()
        if plan is None or plan["task_sha256"] != digest:
            raise Hold("Codex adapter recovery requires the exact saved task")
        row = db.execute("SELECT thread_id, state FROM adapter_runs WHERE task_id = ?", (task_id,)).fetchone()
        if observation is None:
            return dict(row) if row else None
        thread = observation["thread_id"]
        if row and row["thread_id"] != thread:
            raise Hold("A different Codex CLI thread is already attached to this task")
        other = db.execute("SELECT task_id FROM adapter_runs WHERE thread_id = ?", (thread,)).fetchone()
        if other and other["task_id"] != task_id:
            raise Hold("This Codex CLI thread is attached to another task")
        if row and (row["state"] == "completed" or (
            row["state"] == "resource_limited" and observation["state"] != "completed"
        )):
            return dict(row)
        db.execute(
            """INSERT INTO adapter_runs VALUES (?, ?, ?)
               ON CONFLICT (task_id) DO UPDATE SET state = excluded.state""",
            (task_id, thread, observation["state"]),
        )
        return observation


def review(db, task_id, executor_id):
    with transaction(db):
        row = db.execute(
            """SELECT plans.result, plans.stage, owners.executor_id
               FROM plans JOIN owners USING (assignment_id) WHERE plans.task_id = ?""",
            (task_id,),
        ).fetchone()
        if row is None or row["executor_id"] != executor_id:
            raise Hold("Task checkpoint and executor must match the recorded reservation")
        result = json.loads(row["result"])
        if row["stage"] == "reviewed":
            return result
        result.update(
            status="reviewed", recorded_at_utc=now(), summary="Local dry-run checkpoint reviewed",
        )
        db.execute("UPDATE plans SET stage = 'reviewed', result = ? WHERE task_id = ?",
                   (json.dumps(result), task_id))
    return result

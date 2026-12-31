"""Saved routines: named repeatable tasks the user can start on click or with one command.

One owner-only JSON file in the data folder (~/.wispx/routines.json) holds a list
of {name, task, mode}. A routine only saves typing the task again: `run <name>`
(or a click in the desktop app) runs its task text through the normal planner,
so the safety gate, confirmations and modes apply exactly as if it was typed.
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path

FILE_NAME = "routines.json"
MAX_ROUTINES = 50
MAX_NAME = 60
MAX_TASK = 500
MODES = ("drive", "dry-run")


class RoutinesError(ValueError):
    """A routine name, task or file the store refuses."""


def routine_key(name: str) -> str:
    """How names are compared: case and repeated spaces do not matter."""
    return " ".join(name.split()).casefold()


def _check_name(name: object) -> str:
    if not isinstance(name, str):
        raise RoutinesError("routine name is empty")
    name = " ".join(name.split())
    if not name or len(name) > MAX_NAME or not name.isprintable():
        raise RoutinesError(f"routine name must be printable and at most {MAX_NAME} characters")
    return name


def _check_task(task: object) -> str:
    if not isinstance(task, str) or "\n" in task or "\r" in task:
        raise RoutinesError("routine task is one line of text")
    task = " ".join(task.split())
    if not task or len(task) > MAX_TASK or not task.isprintable():
        raise RoutinesError(f"routine task must be one line of printable text, at most {MAX_TASK} characters")
    return task


def _check_mode(mode: object) -> str:
    value = "drive" if mode in (None, "") else str(mode)
    if value not in MODES:
        raise RoutinesError("routine mode must be drive or dry-run")
    return value


class RoutineStore:
    def __init__(self, path: str | Path):
        self.path = Path(path).expanduser()

    def load(self) -> list[dict]:
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return []
        except (OSError, ValueError):
            raise RoutinesError(f"cannot read routines file {self.path}") from None
        rows = raw.get("routines") if isinstance(raw, dict) else None
        if not isinstance(rows, list):
            raise RoutinesError(f"routines file {self.path} does not hold a list of routines")
        out: list[dict] = []
        for row in rows:
            if not isinstance(row, dict):
                continue
            try:
                out.append(
                    {
                        "name": _check_name(row.get("name")),
                        "task": _check_task(row.get("task")),
                        "mode": _check_mode(row.get("mode")),
                    }
                )
            except RoutinesError:
                continue
        return out

    def _save(self, rows: list[dict]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps({"routines": rows}, indent=1, ensure_ascii=False)
        fd, tmp = tempfile.mkstemp(prefix=".routines-", suffix=".tmp", dir=str(self.path.parent))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(payload)
            os.replace(tmp, self.path)
        finally:
            try:
                os.unlink(tmp)
            except OSError:
                pass

    def list(self) -> list[dict]:
        return self.load()

    def add(self, name: str, task: str, mode: str | None = None) -> dict:
        name, task, mode = _check_name(name), _check_task(task), _check_mode(mode)
        rows = self.load()
        key = routine_key(name)
        for row in rows:
            if routine_key(row["name"]) == key:
                row["task"], row["mode"] = task, mode
                self._save(rows)
                return row
        if len(rows) >= MAX_ROUTINES:
            raise RoutinesError(f"at most {MAX_ROUTINES} routines can be saved")
        row = {"name": name, "task": task, "mode": mode}
        rows.append(row)
        self._save(rows)
        return row

    def get(self, name: str) -> dict | None:
        key = routine_key(name)
        for row in self.load():
            if routine_key(row["name"]) == key:
                return row
        return None

    def remove(self, name: str) -> str | None:
        key = routine_key(name)
        rows = self.load()
        for i, row in enumerate(rows):
            if routine_key(row["name"]) == key:
                self._save(rows[:i] + rows[i + 1 :])
                return str(row["name"])
        return None

    def match(self, text: str) -> dict | None:
        """The routine named by `run <name>` (a trailing period is tolerated), else None."""
        cleaned = " ".join((text or "").split())
        verb, _, rest = cleaned.partition(" ")
        if verb.casefold() != "run" or not rest.strip():
            return None
        key = routine_key(rest)
        for row in self.load():
            if routine_key(row["name"]) in (key, key.removesuffix(".")):
                return row
        return None


def for_data_dir(data_dir: str | Path) -> RoutineStore:
    return RoutineStore(Path(data_dir) / FILE_NAME)


# ------------------------------------------------------------------ sharing
SHARE_FORMAT = "wispx-routine"
SHARE_VERSION = 1
MAX_SHARE_BYTES = 16 * 1024


def export_routine(row: dict, *, description: str = "", category: str = "", tags: list[str] | None = None) -> dict:
    """A portable share document for one routine. Never includes schedules or runs."""
    doc: dict = {
        "format": SHARE_FORMAT,
        "version": SHARE_VERSION,
        "name": _check_name(row.get("name")),
        "task": _check_task(row.get("task")),
        "mode": _check_mode(row.get("mode")),
    }
    if description:
        doc["description"] = str(description)[:300]
    if category:
        doc["category"] = str(category)[:60]
    if tags:
        doc["tags"] = [str(t)[:30] for t in tags[:8]]
    return doc


def read_share(data: object) -> dict:
    """Validate an imported/shared routine. Strict: only name, task and mode are
    kept; schedules, triggers and unknown fields are ignored so an imported
    routine can never arrive pre-scheduled or trusted."""
    if not isinstance(data, dict) or data.get("format") != SHARE_FORMAT or data.get("version") != SHARE_VERSION:
        raise RoutinesError("not a Wispx routine share file")
    return {
        "name": _check_name(data.get("name")),
        "task": _check_task(data.get("task")),
        "mode": _check_mode(data.get("mode")),
    }


def parse_share_text(text: str) -> dict:
    if not isinstance(text, str) or not text.strip() or len(text.encode("utf-8")) > MAX_SHARE_BYTES:
        raise RoutinesError("share text is empty or too large")
    try:
        data = json.loads(text)
    except ValueError:
        raise RoutinesError("share text is not valid routine JSON") from None
    return read_share(data)


def share_text(row: dict, **extra) -> str:
    return json.dumps(export_routine(row, **extra), indent=1, ensure_ascii=False)

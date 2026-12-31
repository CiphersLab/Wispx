"""Saved routines (`run <name>`), the routines CLI and the stdin stop channel."""

from __future__ import annotations

import asyncio
import json
import threading
import time
from types import SimpleNamespace

import pytest
from PIL import Image

from wispx import cli, providers
from wispx.act import backend
from wispx.act.quartz import DryRunBackend
from wispx.capture import backends, displays
from wispx.config import Config
from wispx.routines import RoutineStore, RoutinesError, for_data_dir, routine_key
from wispx.safety.killswitch import KillSwitch
from wispx.types import DisplayGeometry

# ----------------------------------------------------------------------- store
def test_store_add_list_update_remove(tmp_path):
    store = for_data_dir(tmp_path)
    row = store.add("Check mail", "Open Mail and check new mail")
    assert row == {"name": "Check mail", "task": "Open Mail and check new mail", "mode": "drive"}
    assert store.list() == [row]
    assert store.path.name == "routines.json"

    # same name (case/spacing ignored) updates in place
    store.add("  check   MAIL ", "Open Mail and read the unread messages", "dry-run")
    assert store.list() == [
        {"name": "Check mail", "task": "Open Mail and read the unread messages", "mode": "dry-run"}
    ]
    assert store.remove("check mail") == "Check mail"
    assert store.list() == []
    assert store.remove("check mail") is None


def test_store_rejects_bad_input(tmp_path):
    store = RoutineStore(tmp_path / "routines.json")
    with pytest.raises(RoutinesError):
        store.add("", "task")
    with pytest.raises(RoutinesError):
        store.add("ok", "")
    with pytest.raises(RoutinesError):
        store.add("ok", "two\nlines")
    with pytest.raises(RoutinesError):
        store.add("ok", "task", "background")
    assert store.list() == []


def test_match_only_run_plus_name(tmp_path):
    store = for_data_dir(tmp_path)
    store.add("check mail", "Open Mail and check new mail")
    assert routine_key("  Check   Mail ") == "check mail"
    assert store.match("run check mail")["task"] == "Open Mail and check new mail"
    assert store.match("Run Check Mail.")["name"] == "check mail"
    assert store.match("check mail") is None
    assert store.match("run something else") is None
    assert store.match("run ") is None


# ------------------------------------------------------------------------- CLI
def _config_file(tmp_path):
    conf = tmp_path / "c.toml"
    conf.write_text(f'data_dir = "{tmp_path.as_posix()}"\nruns_dir = "{(tmp_path / "runs").as_posix()}"\n', encoding="utf-8")
    return conf


def test_routines_cli_add_list_remove_json(tmp_path, capsys):
    conf = _config_file(tmp_path)
    base = ["routines", "--config", str(conf), "--json"]

    assert cli.main([*base, "add", "check mail", "Open Mail and check new mail"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["ok"] and data["routines"][0]["name"] == "check mail"

    assert cli.main([*base, "list"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert [r["task"] for r in data["routines"]] == ["Open Mail and check new mail"]

    assert cli.main([*base, "remove", "nope"]) == 1
    data = json.loads(capsys.readouterr().out)
    assert not data["ok"] and "nope" in data["error"]

    assert cli.main([*base, "remove", "check mail"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["ok"] and data["routines"] == []


# ------------------------------------------------------------------ run <name>
def test_run_by_routine_name_plans_the_saved_task(tmp_path, monkeypatch, capsys):
    display = DisplayGeometry(1, 0, 0, 64, 48)
    seen: list[str] = []

    async def stream(messages, **kwargs):
        seen.append(messages[-1].content)
        yield 'done "ok"\n'

    provider = SimpleNamespace(name="fake:demo", supports_images=True, supports_audio_in=False, stream=stream)
    monkeypatch.setattr(providers, "get_provider", lambda *_: provider)
    monkeypatch.setattr(backend, "make_input_backend", lambda live: DryRunBackend())
    monkeypatch.setattr(displays, "pick_display", lambda _: display)
    monkeypatch.setattr(displays, "cursor_position", lambda: (0, 0))
    monkeypatch.setattr(backends, "make_backend", lambda *_: SimpleNamespace(name="fake", grab=lambda *_: Image.new("RGB", (64, 48))))
    cfg = Config(provider="fake:demo", decider="local", fps=100, runs_dir=str(tmp_path), data_dir=str(tmp_path))
    monkeypatch.setattr(cli, "load_config", lambda *_: cfg)
    RoutineStore(tmp_path / "routines.json").add("check mail", "Open Mail and check new mail")
    monkeypatch.delenv("WISPX_STOP_ON_STDIN", raising=False)

    rc = cli.main(["run", "--text", "run check mail", "--no-tap"])
    out = capsys.readouterr().out
    assert rc == 0
    assert "routine: check mail" in out
    assert seen and "Task: Open Mail and check new mail" in seen[0]


# --------------------------------------------------------- stdin control lines
class QueueStream:
    def __init__(self):
        self.q: list[str | None] = []
        self.ev = threading.Event()

    def feed(self, line: str):
        self.q.append(line)
        self.ev.set()

    def close(self):
        self.q.append(None)
        self.ev.set()

    def __iter__(self):
        return self

    def __next__(self):
        while True:
            if self.q:
                item = self.q.pop(0)
                if item is None:
                    raise StopIteration
                return item
            self.ev.clear()
            self.ev.wait(0.05)


def _fake_brain():
    return SimpleNamespace(paused=False)


def _wait_for(predicate, timeout=2.0):
    end = threading.Event()
    for _ in range(int(timeout / 0.01)):
        if predicate():
            return True
        end.wait(0.01)
    return predicate()


def test_stdin_control_stop_pause_resume_eof():
    ks = KillSwitch()
    brain = _fake_brain()
    stream = QueueStream()
    ctl = cli.StdinControl(brain, ks, stream=stream)
    ctl.start()
    stream.feed("pause\n")
    assert _wait_for(lambda: brain.paused)
    stream.feed("resume\n")
    assert _wait_for(lambda: not brain.paused)
    stream.feed("stop\n")
    assert _wait_for(lambda: ks.stopped)
    assert ks.reason == "stop requested"

    ks2, brain2, stream2 = KillSwitch(), _fake_brain(), QueueStream()
    ctl2 = cli.StdinControl(brain2, ks2, stream=stream2)
    ctl2.start()
    stream2.close()
    assert _wait_for(lambda: ks2.stopped)
    assert ks2.reason == "host app closed the pipe"


def test_stdin_control_confirm_answers(capsys):
    from wispx.commands import parse_line
    from wispx.safety.gate import Verdict

    ks = KillSwitch()
    brain = _fake_brain()
    stream = QueueStream()
    ctl = cli.StdinControl(brain, ks, stream=stream)
    ctl.start()
    cmd = parse_line("click 10 10", width=100, height=100)
    verdict = Verdict("confirm", "sends: press return")

    async def ask(answer: str) -> bool:
        task = asyncio.create_task(ctl.confirm(cmd, verdict))
        while not task.done():
            out = capsys.readouterr().out
            if out.startswith("CONFIRM "):
                payload = json.loads(out.split("CONFIRM ", 1)[1].splitlines()[0])
                assert payload["command"] and payload["reason"] == "sends: press return"
                stream.feed(f"confirm {payload['id']} {answer}\n")
                break
            await asyncio.sleep(0.01)
        return await task

    assert asyncio.run(ask("yes")) is True
    assert asyncio.run(ask("no")) is False


def test_pause_gate_holds_until_resumed_and_releases_input():
    from wispx.brain.loop import Brain

    released = []
    fake = SimpleNamespace(
        paused=True,
        _paused_total=0.0,
        killswitch=KillSwitch(),
        interrupted=asyncio.Event(),
        executor=SimpleNamespace(
            release_all=lambda: released.append(True) or [SimpleNamespace(describe=lambda: "mouse left")]
        ),
        clock=SimpleNamespace(now=time.monotonic),
        print=lambda _line: None,
        _log=lambda *_a, **_k: None,
    )

    async def scenario():
        task = asyncio.create_task(Brain._wait_if_paused(fake))
        await asyncio.sleep(0.25)
        assert not task.done()
        fake.paused = False
        await task
        assert fake._paused_total >= 0.2
        assert released == [True]

        # stop wakes a paused run at once
        fake2 = SimpleNamespace(**{**fake.__dict__, "paused": True, "_paused_total": 0.0})
        fake2.executor = SimpleNamespace(release_all=lambda: [])
        task2 = asyncio.create_task(Brain._wait_if_paused(fake2))
        await asyncio.sleep(0.15)
        fake2.killswitch.trigger("stop requested")
        await asyncio.wait_for(task2, 1.0)

    asyncio.run(scenario())


# ------------------------------------------------------------ templates + share
def test_templates_list_and_render(tmp_path, capsys):
    from wispx.routine_templates import find_template, render_template, template_list

    rows = template_list()
    assert len(rows) >= 6 and any(t["category"] == "Social media" for t in rows)
    post = find_template("x-post")
    assert "{message}" in post["task"]
    rendered = render_template(post, {"message": "hello world"})
    assert "hello world" in rendered and "{message}" not in rendered

    conf = _config_file(tmp_path)
    assert cli.main(["routines", "--config", str(conf), "--json", "templates"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["ok"] and any(t["id"] == "x-post" for t in data["templates"])


def test_share_export_import_and_unknown_fields_dropped(tmp_path, capsys):
    from wispx.routines import RoutinesError, parse_share_text, share_text

    conf = _config_file(tmp_path)
    base = ["routines", "--config", str(conf), "--json"]
    assert cli.main([*base, "add", "check mail", "Open Mail and check new mail"]) == 0
    capsys.readouterr()
    assert cli.main([*base, "share", "check mail"]) == 0
    shared = json.loads(capsys.readouterr().out)
    assert shared["format"] == "wispx-routine" and shared["task"] == "Open Mail and check new mail"

    # imported data may not carry schedules / unknown fields
    evil = {**shared, "name": "shared task", "schedule": {"at": "2027-01-01T09:00"}, "autoRun": True}
    clean = parse_share_text(json.dumps(evil))
    assert clean == {"name": "shared task", "task": "Open Mail and check new mail", "mode": "drive"}
    with pytest.raises(RoutinesError):
        parse_share_text("not json")
    with pytest.raises(RoutinesError):
        parse_share_text(json.dumps({**shared, "format": "something-else"}))

    out_file = tmp_path / "shared.json"
    out_file.write_text(share_text(clean), encoding="utf-8")
    assert cli.main([*base, "import", str(out_file)]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["ok"] and [r["name"] for r in data["routines"]] == ["check mail", "shared task"]
    # no silent overwrite
    assert cli.main([*base, "import", str(out_file)]) == 1
    assert "already exists" in json.loads(capsys.readouterr().out)["error"]
    assert cli.main([*base, "import", str(out_file), "--replace"]) == 0

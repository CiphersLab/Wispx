"""AI task designer: reply parsing, environment context, provider turn, CLI JSON."""

from __future__ import annotations

import asyncio
import io
import json

from wispx import cli
from wispx.design import (
    clean_draft,
    demo_reply,
    design_turn,
    environment_summary,
    parse_design_reply,
)
from wispx.providers.fake import FakeProvider


def test_parse_reply_question_draft_and_garbage():
    asked = parse_design_reply("Which Chrome profile should I use — Person 1 or Work?")
    assert asked["ready"] is False and asked["draft"] is None and "profile" in asked["message"]

    reply = json.dumps(
        {
            "message": "Here is your task.",
            "ready": True,
            "draft": {
                "name": "  Publish pinterest   pin ",
                "description": "Image then pin",
                "task": "Open Chrome, use profile {profile}, ask ChatGPT for an image about {topic}, download it, stop before publishing.",
                "vars": [
                    {"key": "profile", "label": "Chrome profile"},
                    {"key": "topic", "label": "Topic", "placeholder": "cats"},
                    {"key": "bad key!", "label": "ignored"},
                ],
            },
        }
    )
    got = parse_design_reply("```json\n" + reply + "\n```")
    assert got["ready"] is True
    assert got["draft"]["name"] == "Publish pinterest pin"
    assert [v["key"] for v in got["draft"]["vars"]] == ["profile", "topic"]

    broken = parse_design_reply('{"message":"x","draft":{"name":"only name"}}')
    assert broken["ready"] is False


def test_clean_draft_limits():
    assert clean_draft({"name": "", "task": "x"}) is None
    d = clean_draft({"name": "n" * 100, "task": "t" * 900, "description": "d" * 500, "vars": []})
    assert d and len(d["name"]) == 60 and len(d["task"]) == 500 and len(d["description"]) == 300


def test_environment_summary_is_local_and_has_no_paths():
    text = environment_summary()
    assert "Operating system:" in text and "Installed browsers:" in text
    assert "Users" not in text and "\\" not in text


def test_design_turn_sends_history_environment_and_draft():
    script = json.dumps(
        {
            "message": "Draft is ready.",
            "ready": True,
            "draft": {"name": "Open X", "description": "", "task": "Open x.com and stop.", "vars": []},
        }
    )
    provider = FakeProvider(script=[script], chunk=20)
    history = [
        {"role": "user", "content": "Open X and read my feed"},
        {"role": "assistant", "content": "Which browser?"},
        {"role": "user", "content": "Chrome, Work profile"},
    ]
    result = asyncio.run(design_turn(provider, history, {"name": "Old draft", "task": "old"}))
    assert result["ok"] and result["ready"] and result["draft"]["name"] == "Open X"
    # empty or assistant-last history is refused
    bad = asyncio.run(design_turn(provider, [{"role": "assistant", "content": "hi"}]))
    assert bad["ok"] is False


def test_demo_reply_makes_a_draft_from_the_message():
    out = demo_reply([{"role": "user", "content": "Open Chrome and check the news"}])
    assert out["ready"] and out["draft"]["task"] == "Open Chrome and check the news"
    assert out["draft"]["name"]
    assert demo_reply([])["ready"] is False


def test_design_cli_json_with_demo_provider(tmp_path, monkeypatch, capsys):
    conf = tmp_path / "c.toml"
    conf.write_text('provider = "fake:demo"\ndata_dir = "' + tmp_path.as_posix() + '"\n', encoding="utf-8")
    req = {"messages": [{"role": "user", "content": "Open Chrome and search for ali junaid on Pinterest"}], "draft": None}
    monkeypatch.setattr("sys.stdin", io.StringIO(json.dumps(req)))
    assert cli.main(["design", "--config", str(conf), "--json"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["ok"] and out["ready"] and "Pinterest" in out["draft"]["task"]

    monkeypatch.setattr("sys.stdin", io.StringIO("not json"))
    assert cli.main(["design", "--config", str(conf), "--json"]) == 2

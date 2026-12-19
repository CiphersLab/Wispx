"""`wispx setup` and `wispx config`: user config updates without touching keys."""

from __future__ import annotations

import tomllib

import pytest

from wispx import config as config_mod
from wispx.audio import local_speech
from wispx.cli import main
from wispx.config import ConfigError, load_config, set_user_config


@pytest.fixture
def models(monkeypatch, tmp_path):
    installed = set()
    calls = []

    monkeypatch.setattr(local_speech, "python_supported", lambda: True)
    monkeypatch.setattr(local_speech, "runtime_available", lambda: True)
    monkeypatch.setattr(local_speech, "installed", lambda spec: spec in installed)
    monkeypatch.setenv("WISPX_MODELS_DIR", str(tmp_path / "models"))

    def install(spec, progress=lambda _: None):
        calls.append(spec)
        progress(0.5)
        progress(1.0)
        installed.add(spec)
        return tmp_path / spec

    monkeypatch.setattr(local_speech, "install", install)
    return calls, installed


@pytest.fixture
def opencode_signed_in(monkeypatch):
    from wispx.providers import opencode

    monkeypatch.setattr(opencode, "find_opencode", lambda cfg: "/usr/bin/opencode")
    monkeypatch.setattr(opencode, "login_status", lambda binary: "signed-in")


def test_set_user_config_preserves_comments_keys_and_tables(tmp_path):
    path = tmp_path / "config.toml"
    path.write_text(
        "# my settings\n"
        'provider = "openrouter:google/gemini-3.1-flash-lite"\n'
        'decider = "openai:gpt-6-luna"\n'
        "\n"
        "[ollama]\n"
        "think = true\n",
        encoding="utf-8",
    )
    returned = set_user_config({"provider": "opencode:", "stt": "parakeet:v3"}, path)
    assert returned == path
    text = path.read_text(encoding="utf-8")
    assert "# my settings" in text and "[ollama]" in text and "think = true" in text
    data = tomllib.loads(text)
    assert data["provider"] == "opencode:"
    assert data["decider"] == "openai:gpt-6-luna"
    assert data["stt"] == "parakeet:v3"
    assert data["ollama"] == {"think": True}


def test_set_user_config_creates_a_new_file(tmp_path):
    path = tmp_path / "nested" / "config.toml"
    set_user_config({"provider": "opencode:", "decider": "local", "stt": "whisper:small"}, path)
    assert tomllib.loads(path.read_text(encoding="utf-8")) == {
        "provider": "opencode:",
        "decider": "local",
        "stt": "whisper:small",
    }


def test_set_user_config_refuses_to_overwrite_invalid_toml(tmp_path):
    path = tmp_path / "config.toml"
    path.write_text("not = [valid\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="cannot read config"):
        set_user_config({"stt": "parakeet:v3"}, path)
    assert path.read_text(encoding="utf-8") == "not = [valid\n"


def test_config_set_and_get_cli(tmp_path, capsys):
    path = tmp_path / "config.toml"
    assert main(["config", "set", "stt", "whisper:small", "--config", str(path)]) == 0
    assert "stt = whisper:small" in capsys.readouterr().out
    assert main(["config", "get", "stt", "--config", str(path)]) == 0
    assert capsys.readouterr().out.strip() == "whisper:small"


def test_setup_yes_downloads_and_writes_config(tmp_path, models, opencode_signed_in, capsys):
    calls, installed = models
    path = tmp_path / "config.toml"
    assert main(["setup", "--yes", "--config", str(path)]) == 0
    assert calls == ["parakeet:v3"] and "parakeet:v3" in installed
    cfg = tomllib.loads(path.read_text(encoding="utf-8"))
    assert cfg == {"provider": "opencode:", "decider": "local", "stt": "parakeet:v3"}
    out = capsys.readouterr().out
    assert "OpenCode CLI: signed in" in out and "Speech model ready: parakeet:v3" in out


def test_setup_interactive_chooses_whisper_and_keeps_existing_settings(
    tmp_path, models, opencode_signed_in, monkeypatch, capsys
):
    calls, _ = models
    path = tmp_path / "config.toml"
    path.write_text('# keep me\nprovider = "demo"\n', encoding="utf-8")
    answers = iter(["y", "2"])
    monkeypatch.setattr("builtins.input", lambda prompt="": next(answers))
    assert main(["setup", "--config", str(path)]) == 0
    assert calls == ["whisper:small"]
    text = path.read_text(encoding="utf-8")
    assert "# keep me" in text
    cfg = tomllib.loads(text)
    assert cfg["provider"] == "opencode:" and cfg["decider"] == "local" and cfg["stt"] == "whisper:small"
    out = capsys.readouterr().out
    assert "~670 MB" in out and "~250 MB" in out and "3) Not now" in out


def test_setup_can_skip_voice(tmp_path, models, opencode_signed_in, capsys):
    calls, _ = models
    path = tmp_path / "config.toml"
    assert main(["setup", "--yes", "--skip-voice", "--config", str(path)]) == 0
    assert calls == []
    cfg = tomllib.loads(path.read_text(encoding="utf-8"))
    assert "stt" not in cfg and cfg["provider"] == "opencode:"


def test_setup_without_runtime_reports_error_and_keeps_provider(
    tmp_path, models, opencode_signed_in, monkeypatch, capsys
):
    monkeypatch.setattr(local_speech, "runtime_available", lambda: False)
    path = tmp_path / "config.toml"
    assert main(["setup", "--yes", "--config", str(path)]) == 1
    cfg = tomllib.loads(path.read_text(encoding="utf-8"))
    assert cfg == {"provider": "opencode:", "decider": "local"}
    out = capsys.readouterr().out
    assert "error: On-device speech is not part of this brain" in out


def test_setup_already_installed_model_skips_download(tmp_path, models, opencode_signed_in, monkeypatch, capsys):
    calls, installed = models
    installed.add("parakeet:v3")
    path = tmp_path / "config.toml"
    monkeypatch.setattr(config_mod, "USER_CONFIG", path)
    assert main(["setup", "--yes", "--voice", "parakeet:v3"]) == 0
    assert calls == []
    assert tomllib.loads(path.read_text(encoding="utf-8"))["stt"] == "parakeet:v3"
    assert "Speech model already installed" in capsys.readouterr().out
    assert load_config(path).stt == "parakeet:v3"

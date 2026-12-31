"""Windows support for the Codex CLI provider: npm `.cmd` shims and PATH/env."""

from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from wispx.providers import chatgpt

pytestmark = pytest.mark.skipif(sys.platform != "win32", reason="Windows Codex CLI shims")


def _make_cmd(tmp_path: Path, monkeypatch, body: str = "@echo off\r\necho Logged in using ChatGPT\r\n") -> Path:
    # tmp_path is under the OS temp folder, which trusted_executable refuses on Windows.
    monkeypatch.setattr(chatgpt.tempfile, "gettempdir", lambda: str(tmp_path / "not-temp"))
    exe = tmp_path / "codex.cmd"
    exe.write_text(body, encoding="utf-8")
    return exe


def test_windows_cmd_shim_is_found_and_trusted(tmp_path, monkeypatch):
    exe = _make_cmd(tmp_path, monkeypatch)
    assert chatgpt.trusted_executable(exe) == str(exe)
    assert chatgpt.trusted_executable(str(exe).replace(".cmd", ".txt")) is None
    assert chatgpt.trusted_executable("codex") is None

    monkeypatch.setattr(chatgpt, "_candidate_dirs", lambda home: [str(exe.parent)])
    assert chatgpt.find_codex(None, env={}, home=tmp_path) == str(exe)
    assert chatgpt.find_codex(SimpleNamespace(codex_bin=str(exe)), env={}, home=tmp_path) == str(exe)
    assert chatgpt.find_codex(None, env={"WISPX_CODEX_BIN": str(exe)}, home=tmp_path) == str(exe)
    # temp folder is refused
    monkeypatch.setattr(chatgpt.tempfile, "gettempdir", lambda: str(tmp_path))
    assert chatgpt.trusted_executable(exe) is None


def test_windows_child_env_and_spawn_argv(tmp_path, monkeypatch):
    exe = _make_cmd(tmp_path, monkeypatch)
    env = {
        "SYSTEMROOT": r"C:\Windows",
        "COMSPEC": r"C:\Windows\System32\cmd.exe",
        "PATHEXT": ".COM;.EXE;.CMD",
        "USERPROFILE": str(tmp_path),
        "APPDATA": str(tmp_path / "roaming"),
        "LOCALAPPDATA": str(tmp_path / "local"),
        "PATH": str(tmp_path),
        "OPENAI_API_KEY": "sk-must-not-leak",
    }
    out = chatgpt.child_env(str(exe), env=env, home=tmp_path)
    assert out["SYSTEMROOT"] == r"C:\Windows"
    assert out["PATHEXT"] == ".COM;.EXE;.CMD"
    assert "OPENAI_API_KEY" not in out
    assert str(exe.parent) in out["PATH"].split(";")
    spawn = chatgpt._spawn_argv(str(exe), ["login", "status"])
    assert [x.lower() for x in spawn[:5]] == [r"c:\windows\system32\cmd.exe", "/d", "/s", "/c", "call"]
    assert spawn[5] == str(exe)
    # a native .exe runs directly
    assert chatgpt._spawn_argv(r"C:\Tools\codex.exe", ["login"])[0] == r"C:\Tools\codex.exe"


def test_shim_in_folder_with_space_spawns_the_real_program(tmp_path, monkeypatch):
    folder = tmp_path / "Author Software" / "bin"
    folder.mkdir(parents=True)
    script = folder / "stub.py"
    script.write_text("print('Logged in using ChatGPT')\n", encoding="utf-8")
    exe = _make_cmd(folder, monkeypatch, body=f'"{sys.executable}" "{script}" %*\r\n')
    spawn = chatgpt._spawn_argv(str(exe), ["login", "status"])
    assert spawn[0].lower() == sys.executable.lower()
    assert spawn[1] == str(script)
    assert chatgpt.login_status(str(exe)) == "chatgpt"


def test_windows_login_status_runs_through_cmd_shim(tmp_path, monkeypatch):
    exe = _make_cmd(tmp_path, monkeypatch, "@echo off\r\necho Logged in using ChatGPT\r\n")
    assert chatgpt.login_status(str(exe)) == "chatgpt"
    out = _make_cmd(tmp_path, monkeypatch, "@echo off\r\necho You are not logged in\r\nexit /b 1\r\n")
    assert chatgpt.login_status(str(out)) == "signed-out"

"""`opencode:` provider: the user's own OpenCode CLI, locked down.

The stub below stands in for the real CLI so the whole process boundary
(argv, environment, config content, streaming events, images, failure modes)
is exercised offline.
"""

from __future__ import annotations

import json
import os
import stat
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from wispx.config import Config
from wispx.providers import get_provider
from wispx.providers import opencode
from wispx.providers.base import ProviderError
from wispx.types import Frame, Message

pytestmark = []
STUB_SOURCE = r"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
files = []
for i, a in enumerate(args):
    if a == "--file" and i + 1 < len(args):
        p = args[i + 1]
        files.append({"path": p, "exists": os.path.exists(p), "size": os.path.getsize(p) if os.path.exists(p) else 0})
rec = {
    "argv": args,
    "cwd": os.getcwd(),
    "env_keys": sorted(os.environ),
    "config": os.environ.get("OPENCODE_CONFIG_CONTENT"),
    "files": files,
}
with open(os.path.join(here, "stub.log"), "w", encoding="utf-8") as fh:
    json.dump(rec, fh)
prompt = args[-1] if args else ""
def emit(obj):
    print(json.dumps(obj), flush=True)
emit({"type": "step_start", "part": {"type": "step-start"}})
if "TOOL" in prompt:
    emit({"type": "tool", "part": {"type": "tool", "tool": "bash", "state": {"status": "running"}}})
elif "ERROR" in prompt:
    emit({"type": "error", "error": {"message": "boom"}})
elif "FAIL" in prompt:
    sys.stderr.write("fatal test error\n")
    sys.exit(3)
else:
    pid = "prt_test_text-0"
    first = "click 1 1\n"
    second = first + 'type "hi"\n'
    emit({"type": "text", "part": {"id": pid, "type": "text", "text": first}})
    emit({"type": "text", "part": {"id": pid, "type": "text", "text": first}})
    emit({"type": "text", "part": {"id": pid, "type": "text", "text": second}})
    emit({"type": "step_finish", "part": {"type": "step-finish", "tokens": {"input": 12, "output": 5}}})
"""


def make_stub(tmp_path: Path) -> Path:
    script = tmp_path / "opencode_stub.py"
    script.write_text(STUB_SOURCE, encoding="utf-8")
    if sys.platform == "win32":
        exe = tmp_path / "opencode.cmd"
        exe.write_text(f'@echo off\r\n"{sys.executable}" "{script}" %*\r\n', encoding="utf-8")
        return exe
    exe = tmp_path / "opencode"
    exe.write_text(f"#!{sys.executable}\n" + STUB_SOURCE, encoding="utf-8")
    exe.chmod(exe.stat().st_mode | stat.S_IEXEC)
    return exe


def read_log(exe: Path) -> dict:
    return json.loads((exe.parent / "stub.log").read_text(encoding="utf-8"))


def make_provider(exe: Path, model: str = "opencode-go/test-model") -> opencode.OpenCodeProvider:
    return opencode.OpenCodeProvider(model, opencode_bin=str(exe), workdir=str(exe.parent / "work"))


# --------------------------------------------------------------------- registry
def test_registry_accepts_opencode_and_needs_no_key(monkeypatch):
    from wispx import cli

    assert cli._key_vendor("opencode:opencode-go/deepseek-v4.1-flash-fast") is None
    assert cli._key_vendor("opencode:") is None
    cfg = Config(provider="opencode:some/model#variant", opencode_bin=sys.executable)
    p = get_provider("opencode:some/model#variant", cfg)
    assert p.name == "opencode:some/model#variant"
    p_default = get_provider("opencode:", Config(opencode_bin=""))
    assert p_default.name == "opencode:default"


# ------------------------------------------------------------------------ find
def _make_exe(path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("x", encoding="utf-8")
    if sys.platform != "win32":
        path.chmod(0o755)
    return path


def test_find_uses_explicit_then_install_folders_and_path(tmp_path, monkeypatch):
    if sys.platform == "win32":
        monkeypatch.setattr(opencode.tempfile, "gettempdir", lambda: str(tmp_path / "not-temp"))
    monkeypatch.setattr(opencode, "candidate_dirs", lambda home: [str(home / ".opencode" / "bin")])
    name = "opencode.exe" if sys.platform == "win32" else "opencode"
    home = tmp_path / "home"
    installed = _make_exe(home / ".opencode" / "bin" / name)
    other = tmp_path / "bin"
    on_path = _make_exe(other / name)
    # usual install folder wins over PATH
    assert opencode.find_opencode(None, env={"PATH": str(other)}, home=home) == str(installed)
    # nothing installed: trusted absolute PATH folder is used; relative/empty entries are skipped
    assert opencode.find_opencode(
        None, env={"PATH": os.pathsep.join([".", "", str(other)])}, home=tmp_path / "nohome"
    ) == str(on_path)
    # explicit config / WISPX_OPENCODE_BIN must be absolute and exist
    explicit = _make_exe(tmp_path / "custom" / name)
    assert opencode.find_opencode(SimpleNamespace(opencode_bin=str(explicit)), env={}, home=home) == str(explicit)
    assert opencode.find_opencode(None, env={"WISPX_OPENCODE_BIN": str(explicit)}, home=home) == str(explicit)
    assert opencode.find_opencode(SimpleNamespace(opencode_bin="relative/opencode"), env={}, home=home) is None
    assert opencode.find_opencode(SimpleNamespace(opencode_bin=str(tmp_path / "missing")), env={}, home=home) is None


def test_find_explicit_env_and_relative_refused(tmp_path):
    if sys.platform == "win32":
        pytest.skip("Windows refuses executables under the temp folder; covered by test_trusted_executable_rules")
    exe = _make_exe(tmp_path / "opencode")
    assert opencode.find_opencode(None, env={"WISPX_OPENCODE_BIN": str(exe)}, home=tmp_path) == str(exe)
    assert opencode.find_opencode(None, env={"WISPX_OPENCODE_BIN": "opencode"}, home=tmp_path) is None
    assert opencode.find_opencode(SimpleNamespace(opencode_bin=str(exe)), env={}, home=tmp_path) == str(exe)


def test_trusted_executable_rules(tmp_path):
    if sys.platform == "win32":
        # temp folder is refused even for an .exe
        exe = tmp_path / "opencode.exe"
        exe.write_text("x", encoding="utf-8")
        assert opencode.trusted_executable(exe) is None
        outside = Path.home() / ".opencode" / f"test-trust-{os.getpid()}.exe"
        outside.parent.mkdir(parents=True, exist_ok=True)
        try:
            outside.write_text("x", encoding="utf-8")
            assert opencode.trusted_executable(outside) == str(outside)
            assert opencode.trusted_executable(tmp_path / "opencode.txt") is None
        finally:
            outside.unlink(missing_ok=True)
        assert opencode.trusted_executable("opencode.exe") is None
    else:
        exe = tmp_path / "opencode"
        exe.write_text("x", encoding="utf-8")
        exe.chmod(0o755)
        assert opencode.trusted_executable(exe) == str(exe)
        assert opencode.trusted_executable("relative/opencode") is None
        assert opencode.trusted_executable(tmp_path / "missing") is None


# ----------------------------------------------------------------------- login
def test_login_status_classifies_without_returning_output():
    queue = [
        SimpleNamespace(returncode=0, stdout="OpenCode Console  Personal  stored\n", stderr=""),
        SimpleNamespace(returncode=0, stdout="OpenCode Console  Personal  stored (user@example.com)\n", stderr=""),
        SimpleNamespace(returncode=0, stdout="No credentials found\n", stderr=""),
        SimpleNamespace(returncode=1, stdout="", stderr="not logged in"),
        SimpleNamespace(returncode=1, stdout="", stderr="network error"),
        SimpleNamespace(returncode=0, stdout="something odd\n", stderr=""),
    ]
    expected = ["signed-in", "signed-in", "signed-out", "signed-out", "unknown", "unknown"]
    for item, want in zip(queue, expected):
        got = opencode.login_status("/x/opencode", run=lambda argv, it=item: it)
        assert got == want
        assert "user@example.com" not in got
    assert opencode.login_status("/x/opencode", run=lambda argv: None) == "unknown"


def test_list_models_keeps_only_plausible_ids():
    noisy = SimpleNamespace(
        returncode=0,
        stdout=(
            "\x1b[32mopencode-go/gemini-4-argon\x1b[0m\n"
            "opencode/deepseek-v4.1-flash-free\n"
            "opencode/deepseek-v4.1-flash-free\n"
            "not a model id\n"
            "user@example.com secret=abc\n"
        ),
        stderr="",
    )
    assert opencode.list_models("/x/opencode", run=lambda argv: noisy) == [
        "opencode-go/gemini-4-argon",
        "opencode/deepseek-v4.1-flash-free",
    ]
    assert opencode.list_models("/x/opencode", run=lambda argv: None) == []
    failed = SimpleNamespace(returncode=1, stdout="opencode/a\n", stderr="")
    assert opencode.list_models("/x/opencode", run=lambda argv: failed) == []


def test_models_command_lists_opencode_models_as_json(monkeypatch, capsys):
    from wispx import cli

    monkeypatch.setattr(opencode, "find_opencode", lambda cfg: "/x/opencode")
    monkeypatch.setattr(opencode, "list_models", lambda binary: ["opencode/a-free", "opencode-go/b"])
    assert cli.main(["models", "--provider", "opencode", "--json"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["vendor"] == "opencode"
    assert data["models"] == [
        {"id": "opencode/a-free", "name": "opencode/a-free", "free": True},
        {"id": "opencode-go/b", "name": "opencode-go/b", "free": False},
    ]
    monkeypatch.setattr(opencode, "list_models", lambda binary: [])
    assert cli.main(["models", "--provider", "opencode", "--json"]) == 1
    data = json.loads(capsys.readouterr().out)
    assert data["models"] == [] and "No OpenCode models" in data["error"]


# ----------------------------------------------------------------------- input
def test_agent_config_and_prompt_lock_everything_down():
    system, prompt = opencode.build_prompt(
        [Message("system", "BASE"), Message("user", "open the app"), Message("assistant", "click 1 1")]
    )
    assert system.startswith(opencode.TOOL_PREAMBLE) and "BASE" in system
    assert "[user]\nopen the app" in prompt and "[assistant]\nclick 1 1" in prompt
    cfg = opencode.agent_config(system)
    assert cfg["permissions"] == [{"action": "*", "resource": "*", "effect": "deny"}]
    assert {"action": "tool.use", "resource": "*", "effect": "deny"} in cfg["policies"]
    assert cfg["update"] == "disable" and cfg["share"] == "disabled"
    agent = cfg["agents"][opencode.AGENT_ID]
    assert agent["mode"] == "primary"
    assert "BASE" in agent["system"] and opencode.TOOL_PREAMBLE in agent["system"]
    assert "steps" not in agent


def test_child_env_keeps_no_api_keys_and_injects_config():
    env = {
        "OPENAI_API_KEY": "sk-secret",
        "ANTHROPIC_API_KEY": "sk-ant-secret",
        "WISPX_OPENCODE_BIN": "/x",
        "PATH": "/usr/bin",
        "HOME": "/home/u",
        "SYSTEMROOT": r"C:\Windows",
        "HTTPS_PROXY": "http://proxy",
        "XDG_DATA_HOME": "/home/u/.local/share",
    }
    out = opencode.child_env("/usr/bin/opencode", env=env, config_content='{"x":1}')
    assert "OPENAI_API_KEY" not in out and "ANTHROPIC_API_KEY" not in out
    assert "WISPX_OPENCODE_BIN" not in out
    assert out["OPENCODE_CONFIG_CONTENT"] == '{"x":1}'
    assert out["OPENCODE_CONFIG_PROJECT_DISABLE"] == "1"
    assert out["HOME"] == "/home/u" and out["XDG_DATA_HOME"] == "/home/u/.local/share"
    assert out["HTTPS_PROXY"] == "http://proxy"


# ---------------------------------------------------------------------- stream
def test_stream_yields_streamed_lines_and_records_locked_argv_env(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-must-not-leak")
    exe = make_stub(tmp_path)
    provider = make_provider(exe)
    frame = Frame(b"\xff\xd8fake-jpeg-bytes", 100, 50, 0.0)

    async def run():
        return [
            str(d)
            for d in [
                d
                async for d in provider.stream(
                    [Message("system", "PLAN SYSTEM"), Message("user", "do the thing")], images=[frame]
                )
            ]
        ]

    import asyncio

    deltas = asyncio.run(run())
    assert "".join(deltas) == 'click 1 1\ntype "hi"\n'
    log = read_log(exe)
    argv = log["argv"]
    assert argv[:6] == ["run", "--standalone", "--format", "json", "--agent", opencode.AGENT_ID]
    assert argv[6:8] == ["--model", "opencode-go/test-model"]
    files = log["files"]
    assert len(files) == 1 and files[0]["exists"] and files[0]["size"] > 0
    # temp JPEGs are cleaned up afterwards
    assert not Path(files[0]["path"]).exists()
    assert "OPENAI_API_KEY" not in log["env_keys"]
    assert log["cwd"] == str((tmp_path / "work").resolve()) or Path(log["cwd"]).samefile(tmp_path / "work")
    cfg = json.loads(log["config"])
    assert cfg["permissions"] == [{"action": "*", "resource": "*", "effect": "deny"}]
    assert {"action": "tool.use", "resource": "*", "effect": "deny"} in cfg["policies"]
    assert "PLAN SYSTEM" in cfg["agents"][opencode.AGENT_ID]["system"]
    assert provider.timing.input_tokens == 12 and provider.timing.output_tokens == 5


def test_tool_event_fails_closed(tmp_path):
    provider = make_provider(make_stub(tmp_path))

    async def run():
        out = []
        async for d in provider.stream([Message("user", "TOOL please run echo hi")]):
            out.append(str(d))
        return out

    import asyncio

    with pytest.raises(ProviderError, match="tool"):
        asyncio.run(run())


def test_error_event_fails_closed(tmp_path):
    provider = make_provider(make_stub(tmp_path))

    async def run():
        async for _ in provider.stream([Message("user", "ERROR please")]):
            pass

    import asyncio

    with pytest.raises(ProviderError, match="boom"):
        asyncio.run(run())


def test_nonzero_exit_reports_failure(tmp_path):
    exe = make_stub(tmp_path)
    provider = make_provider(exe)

    async def run():
        async for _ in provider.stream([Message("user", "FAIL please")]):
            pass

    import asyncio

    with pytest.raises(ProviderError, match="code 3"):
        asyncio.run(run())

    log = read_log(exe)
    assert "OPENCODE_CONFIG_CONTENT" in log["env_keys"]


def test_windows_shim_in_folder_with_space_streams_prompt(tmp_path):
    if sys.platform != "win32":
        pytest.skip("Windows .cmd shim")
    install = tmp_path / "Author Software" / "v22.22.3"
    install.mkdir(parents=True)
    exe = make_stub(install)
    provider = make_provider(exe)
    prompt = 'open chrome & open "ali junaid" profile | 100% 中文'

    async def run():
        return [
            str(d)
            async for d in provider.stream([Message("system", "PLAN SYSTEM"), Message("user", prompt)])
        ]

    import asyncio

    assert "".join(asyncio.run(run())) == 'click 1 1\ntype "hi"\n'
    assert read_log(exe)["argv"][-1] == prompt


def test_windows_nvm_proxy_shim_streams_prompt(tmp_path, monkeypatch):
    if sys.platform != "win32":
        pytest.skip("Windows nvm proxy shim")
    from wispx.providers import winshim

    root = tmp_path / "Author Software" / "nvm"
    (root / ".shim").mkdir(parents=True)
    (root / "proxy.exe").write_bytes(b"MZ-nvm-proxy")
    shim = root / ".shim" / "opencode.exe"
    shim.write_bytes(b"MZ-nvm-proxy")
    install = root / "installs" / "v22.22.3"
    install.mkdir(parents=True)
    make_stub(install)
    monkeypatch.setattr(winshim, "_nvm_preferred_versions", lambda _root: ("v22.22.3",))
    provider = opencode.OpenCodeProvider(
        "opencode-go/test-model", opencode_bin=str(shim), workdir=str(install / "work")
    )
    prompt = 'open chrome & open "ali junaid" profile | 100% 中文'

    async def run():
        return [str(d) async for d in provider.stream([Message("user", prompt)])]

    import asyncio

    assert "".join(asyncio.run(run())) == 'click 1 1\ntype "hi"\n'
    assert read_log(install / "opencode.cmd")["argv"][-1] == prompt


def test_windows_status_commands_through_shim_with_space(tmp_path):
    if sys.platform != "win32":
        pytest.skip("Windows .cmd shim")
    folder = tmp_path / "Author Software" / "bin"
    folder.mkdir(parents=True)
    (folder / "stub.py").write_text(
        "import sys\n"
        "if sys.argv[1] == 'models':\n"
        "    print('opencode-go/deepseek-v4.1-flash')\n"
        "elif sys.argv[1] == 'auth':\n"
        "    print('No credentials found')\n",
        encoding="utf-8",
    )
    exe = folder / "opencode.cmd"
    exe.write_text(
        "@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n"
        f'"{sys.executable}" "%dp0%stub.py" %*\r\n',
        encoding="utf-8",
    )
    assert opencode.list_models(str(exe)) == ["opencode-go/deepseek-v4.1-flash"]
    assert opencode.login_status(str(exe)) == "signed-out"


def test_missing_binary_reports_install_hint(tmp_path):
    provider = opencode.OpenCodeProvider("x/y", opencode_bin=None, workdir=str(tmp_path))

    async def run():
        async for _ in provider.stream([Message("user", "hi")]):
            pass

    import asyncio

    with pytest.raises(ProviderError, match="OpenCode CLI"):
        asyncio.run(run())


# ---------------------------------------------------------------------- doctor
def test_doctor_opencode_line_and_fix():
    from wispx import cli

    cfg = Config(provider="opencode:provider/model")
    line, fix = cli.opencode_plan_check(cfg, find=lambda c: "/bin/opencode", status=lambda b: "signed-out")
    assert "not signed in" in line and "selected" in line
    assert fix and "opencode auth login" in fix
    line, fix = cli.opencode_plan_check(cfg, find=lambda c: "/bin/opencode", status=lambda b: "signed-in")
    assert "signed in" in line and fix is None
    line, fix = cli.opencode_plan_check(Config(provider="fake:demo"), find=lambda c: None)
    assert "not found" in line and fix is None


# ----------------------------------------------------------------- config guard
def test_cloned_repo_config_cannot_choose_opencode_bin(tmp_path, monkeypatch, capsys):
    from wispx import config as cfgmod

    planted = tmp_path / "repo" / "tools" / "opencode"
    planted.parent.mkdir(parents=True)
    planted.write_text("x", encoding="utf-8")
    monkeypatch.setattr(cfgmod, "CONFIG_PATHS", [tmp_path / "none.toml", cfgmod.CWD_CONFIG])
    monkeypatch.chdir(tmp_path / "repo")
    (tmp_path / "repo" / "wispx.toml").write_text(f"opencode_bin = {json.dumps(str(planted))}\n", encoding="utf-8")
    cfg = cfgmod.load_config()
    assert cfg.opencode_bin == ""
    assert "opencode_bin" in capsys.readouterr().err
    assert cfgmod.load_config(tmp_path / "repo" / "wispx.toml").opencode_bin == str(planted)

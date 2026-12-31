r"""Windows `.cmd`/`.bat` shims: start the real program instead of going through cmd.exe.

An npm-style shim in a folder whose path holds a space (e.g.
`...\Author Software\...\opencode.cmd`) used to be handed to
`cmd.exe /d /s /c call "<shim>" ...`, which splits the quoted path at the
space and fails with "'C:\\...\\Author' is not recognized".
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from wispx.providers import winshim

pytestmark = pytest.mark.skipif(sys.platform != "win32", reason="Windows .cmd shims")

STUB = "import json, sys\nprint(json.dumps(sys.argv[1:]))\n"  # ASCII-escaped JSON: safe on any console code page


def _npm_shim(shim: Path, target: str, args: str = "") -> Path:
    shim.parent.mkdir(parents=True, exist_ok=True)
    shim.write_text(
        "@ECHO off\r\n"
        "GOTO start\r\n"
        ":find_dp0\r\n"
        "SET dp0=%~dp0\r\n"
        "EXIT /b\r\n"
        ":start\r\n"
        "SETLOCAL\r\n"
        "CALL :find_dp0\r\n"
        f'"{target}" {args} %*\r\n',
        encoding="utf-8",
    )
    return shim


def test_resolves_npm_shim_in_folder_with_space(tmp_path):
    folder = tmp_path / "Author Software" / "nvm" / "installs" / "v22.22.3"
    real = folder / "node_modules" / "@opencode" / "cli" / "bin" / "opencode.exe"
    real.parent.mkdir(parents=True)
    real.write_bytes(b"MZ")
    shim = _npm_shim(folder / "opencode.cmd", r"%dp0%\node_modules\@opencode\cli\bin\opencode.exe")

    assert winshim.resolve_shim(shim) == [str(real)]
    argv = winshim.spawn_argv(str(shim), ["run", "--agent", "wispx-planner", "open chrome"])
    assert argv == [str(real), "run", "--agent", "wispx-planner", "open chrome"]
    assert "cmd.exe" not in argv[0].lower()


def test_spawns_shim_directly_and_keeps_spaces_and_metacharacters(tmp_path):
    folder = tmp_path / "Author Software" / "tool dir"
    folder.mkdir(parents=True)
    stub = folder / "stub.py"
    stub.write_text(STUB, encoding="utf-8")
    shim = _npm_shim(folder / "opencode.cmd", sys.executable, '"%~dp0stub.py"')
    prompt = 'say "hi" & echo | 100% PATH! 中文'

    argv = winshim.spawn_argv(str(shim), ["run", prompt])
    assert Path(argv[0]).name.lower() == Path(sys.executable).name.lower()
    assert argv[1] == str(stub)
    out = subprocess.run(argv, capture_output=True, text=True, timeout=30, check=True)
    assert json.loads(out.stdout) == ["run", prompt]


def test_node_style_shim_uses_node_next_to_shim_then_path(tmp_path, monkeypatch):
    folder = tmp_path / "Author Software" / "cli"
    folder.mkdir(parents=True)
    script = folder / "node_modules" / "tool" / "bin.js"
    script.parent.mkdir(parents=True)
    script.write_text("// stub\n", encoding="utf-8")
    shim = _npm_shim(folder / "tool.cmd", "%dp0%\\node.exe", '"%dp0%\\node_modules\\tool\\bin.js"')

    elsewhere = tmp_path / "nodejs"
    elsewhere.mkdir()
    node = elsewhere / "node.exe"
    node.write_bytes(b"MZ")
    monkeypatch.setenv("PATH", f"{elsewhere};{folder}")
    assert winshim.resolve_shim(shim) == [str(node), str(script)]

    (folder / "node.exe").write_bytes(b"MZ")
    assert winshim.resolve_shim(shim) == [str(folder / "node.exe"), str(script)]


def test_unrecognized_shims_keep_the_cmd_fallback(tmp_path, monkeypatch):
    monkeypatch.setenv("COMSPEC", r"C:\Windows\System32\cmd.exe")
    folder = tmp_path / "bin"
    folder.mkdir()

    # an unrelated command, no launch of an .exe
    plain = folder / "plain.cmd"
    plain.write_text("@echo off\r\necho hello %*\r\n", encoding="utf-8")
    assert winshim.resolve_shim(plain) is None

    # more than one command: not a standard shim, leave it to cmd.exe
    multi = folder / "multi.cmd"
    multi.write_text("@echo off\r\necho preparing\r\n\"C:\\Windows\\System32\\where.exe\" %*\r\n", encoding="utf-8")
    assert winshim.resolve_shim(multi) is None

    # a variable we do not know is never expanded
    var = folder / "var.cmd"
    var.write_text('@echo off\r\n"%APPDATA%\\opencode.exe" %*\r\n', encoding="utf-8")
    assert winshim.resolve_shim(var) is None

    argv = winshim.spawn_argv(str(plain), ["run", "x"])
    assert [x.lower() for x in argv[:5]] == [r"c:\windows\system32\cmd.exe", "/d", "/s", "/c", "call"]
    assert argv[5] == str(plain)


def test_missing_target_or_non_exe_is_not_resolved(tmp_path):
    folder = tmp_path / "tool"
    folder.mkdir()
    missing = _npm_shim(folder / "a.cmd", r"%dp0%\node_modules\tool\missing.exe")
    assert winshim.resolve_shim(missing) is None
    js = folder / "script.js"
    js.write_text("// x\n", encoding="utf-8")
    other = _npm_shim(folder / "b.cmd", r"%dp0%\script.js")
    assert winshim.resolve_shim(other) is None


def test_non_windows_leaves_argv_alone(monkeypatch):
    monkeypatch.setattr(winshim.sys, "platform", "darwin")
    assert winshim.spawn_argv("/usr/local/bin/opencode", ["run", "x"]) == ["/usr/local/bin/opencode", "run", "x"]


# --------------------------------------------------- nvm-windows 2.x proxy shims
def _nvm_tree(tmp_path: Path, versions: list[str]):
    root = tmp_path / "Author Software" / "nvm"
    (root / ".shim").mkdir(parents=True)
    (root / "proxy.exe").write_bytes(b"MZ-nvm-proxy")
    shim = root / ".shim" / "opencode.exe"
    shim.write_bytes(b"MZ-nvm-proxy")
    cmds: dict[str, Path] = {}
    exes: dict[str, Path] = {}
    for ver in versions:
        vdir = root / "installs" / ver
        exe = vdir / "node_modules" / "@opencode" / "cli" / "bin" / "opencode.exe"
        exe.parent.mkdir(parents=True)
        exe.write_bytes(b"MZ")
        cmd = _npm_shim(
            vdir / "opencode.cmd", r"%dp0%\node_modules\@opencode\cli\bin\opencode.exe"
        )
        cmds[ver] = cmd
        exes[ver] = exe
    return root, shim, cmds, exes


def test_nvm_proxy_shim_resolves_to_real_launcher(tmp_path, monkeypatch):
    root, shim, cmds, exes = _nvm_tree(tmp_path, ["v22.22.3", "24.15.0"])
    monkeypatch.setattr(winshim, "_nvm_preferred_versions", lambda _root: ("v22.22.3", "24.15.0"))
    assert winshim.nvm_shim_target(shim) == str(cmds["v22.22.3"])
    argv = winshim.spawn_argv(str(shim), ["run", "open chrome & 100%", 'say "hi"'])
    assert argv == [str(exes["v22.22.3"]), "run", "open chrome & 100%", 'say "hi"']

    # no preference reported: newest installed version that has the command
    monkeypatch.setattr(winshim, "_nvm_preferred_versions", lambda _root: ())
    assert winshim.nvm_shim_target(shim) == str(cmds["24.15.0"])

    # the preferred version lacks the command: the next preferred / installed one wins
    (root / "installs" / "v25.0.0").mkdir()
    monkeypatch.setattr(winshim, "_nvm_preferred_versions", lambda _root: ("v25.0.0", "v22.22.3"))
    assert winshim.nvm_shim_target(shim) == str(cmds["v22.22.3"])


def test_nvm_proxy_shim_through_nodejs_junction(tmp_path, monkeypatch):
    root, _shim, _cmds, exes = _nvm_tree(tmp_path, ["v22.22.3"])
    monkeypatch.setattr(winshim, "_nvm_preferred_versions", lambda _root: ("v22.22.3",))
    link = root / ".nodejs"
    try:
        import _winapi

        _winapi.CreateJunction(str(root / ".shim"), str(link))
    except Exception as exc:  # pragma: no cover - environment without junction support
        pytest.skip(f"cannot create junction: {exc}")
    via = link / "opencode.exe"
    assert winshim.spawn_argv(str(via), ["run", "a b"]) == [str(exes["v22.22.3"]), "run", "a b"]


def test_nvm_default_output_names_preferred_versions(tmp_path, monkeypatch):
    root = tmp_path / "nvm"
    root.mkdir()
    (root / "nvm.exe").write_bytes(b"MZ")
    winshim._nvm_preferred_versions.cache_clear()
    seen: dict[str, list[str]] = {}

    def fake_run(argv, **kwargs):
        seen["argv"] = argv
        return SimpleNamespace(stdout="Default  : v22.22.3\nLast     : v24.15.0\n", returncode=0)

    monkeypatch.setattr(winshim.subprocess, "run", fake_run)
    try:
        assert winshim._nvm_preferred_versions(str(root)) == ("v22.22.3", "v24.15.0")
    finally:
        winshim._nvm_preferred_versions.cache_clear()
    assert seen["argv"] == [str(root / "nvm.exe"), "default"]


def test_other_exes_are_not_treated_as_nvm_proxies(tmp_path):
    root = tmp_path / "nvm"
    (root / ".shim").mkdir(parents=True)
    (root / "proxy.exe").write_bytes(b"proxy-bytes")
    other = root / ".shim" / "opencode.exe"
    other.write_bytes(b"something else")
    assert winshim.nvm_shim_target(other) is None
    plain = tmp_path / "opencode.exe"
    plain.write_bytes(b"MZ")
    assert winshim.spawn_argv(str(plain), ["run", "x"]) == [str(plain), "run", "x"]

    # a genuine proxy copy with no installs folder stays the proxy itself
    real_copy = root / ".shim" / "other.exe"
    real_copy.write_bytes(b"proxy-bytes")
    assert winshim.nvm_shim_target(real_copy) is None
    assert winshim.spawn_argv(str(real_copy), ["run", "x"]) == [str(real_copy), "run", "x"]

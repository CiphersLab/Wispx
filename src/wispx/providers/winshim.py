"""Starting a Windows CLI launcher (`.cmd` shim or nvm-windows proxy) without cmd.exe.

npm installs command-line tools as a small `.cmd` wrapper next to the real
program. Windows cannot start a `.cmd` directly, so the usual trick is
``cmd.exe /d /s /c call "<shim>" <args>``. That breaks as soon as any path or
argument holds a space or a quote (cmd re-quotes the batch path and splits it
at the space), and every argument would pass through cmd's metacharacter
parsing on the way.

So read the shim first. A standard npm-style shim only does setup work and
then launches one `.exe` from its own folder, forwarding `%*`. Resolve that
line and start the `.exe` directly: the normal Windows argument quoting then
carries spaces, quotes, `&`, `|`, `%` and non-ASCII text intact. Only a shim
we cannot read that way falls back to cmd.exe.

nvm-windows 2.x (shim mode) puts its own `proxy.exe` copy under
`<root>/.shim/<name>.exe`, reached on PATH through the `<root>/.nodejs`
junction, and that proxy builds a cmd.exe line when it forwards to a `.cmd`
launcher — so it mangles arguments with spaces or quotes too. Its real target
is `<root>/installs/<version>/<name>.cmd|exe|bat`, which we resolve and start
directly (and then treat like any launcher above).
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path
from typing import Sequence

_SHIM_SUFFIXES = {".cmd", ".bat"}
_EXE_SUFFIXES = {".exe", ".com"}
_MAX_SHIM_BYTES = 64 * 1024

# `%~dp0` is the shim's folder (with a trailing backslash); npm shims copy it
# into `dp0` and use `%dp0%`.
_DP0 = re.compile(r"%~dp0|%dp0%", re.IGNORECASE)
_SET_DP0 = re.compile(r'^@?set\s+"?dp0=%~dp0"?\s*$', re.IGNORECASE)
_LABEL = re.compile(r"^:[A-Za-z0-9_]+$")
_BOILERPLATE = (
    "rem ",
    "rem\t",
    "::",
    "@echo",
    "echo off",
    "echo on",
    "setlocal",
    "endlocal",
    "goto ",
    "exit /b",
    "call :find_dp0",
)
# cmd.exe operators that would make the line more than one simple command.
_OPERATORS = set("&|<>^()")


class _Unresolved(Exception):
    pass


def _is_boilerplate(raw: str) -> bool:
    s = raw.strip()
    if not s:
        return True
    low = s.lower()
    if _SET_DP0.match(low) or _LABEL.match(s):
        return True
    return low.startswith(_BOILERPLATE)


def _split_cmdline(line: str) -> list[str]:
    """Whitespace tokens, removing double quotes; any cmd operator outside quotes fails."""
    tokens: list[str] = []
    i, n = 0, len(line)
    while i < n:
        while i < n and line[i] in " \t":
            i += 1
        if i >= n:
            break
        buf: list[str] = []
        quoted = False
        while i < n and (quoted or line[i] not in " \t"):
            ch = line[i]
            if ch == '"':
                quoted = not quoted
            elif not quoted and ch in _OPERATORS:
                raise _Unresolved
            else:
                buf.append(ch)
            i += 1
        if quoted:
            raise _Unresolved
        tokens.append("".join(buf))
    return tokens


def _expand(token: str, folder: str) -> str:
    had_dp0 = bool(_DP0.search(token))
    text = _DP0.sub(lambda _m: folder + os.sep, token)
    if "%" in text or "!" in text:  # another variable (or `%*`) we do not know
        raise _Unresolved
    # `%dp0%` already ends in a backslash in real shims; collapse any doubling.
    return os.path.normpath(text) if had_dp0 and text else text


def _find_on_path(name: str) -> str | None:
    for entry in os.environ.get("PATH", "").split(os.pathsep):
        entry = entry.strip().strip('"')
        if not entry or not os.path.isabs(entry):
            continue
        candidate = os.path.join(entry, name)
        if os.path.isfile(candidate):
            return candidate
    return None


def _find_program(token: str, folder: str) -> str | None:
    if not token:
        return None
    path = os.path.normpath(token)
    base = os.path.basename(path).lower()
    if os.path.isabs(path) and os.path.isfile(path):
        return path if Path(path).suffix.lower() in _EXE_SUFFIXES else None
    if base in {"node", "node.exe"}:
        # npm's node shim prefers node.exe next to the shim, then node on PATH.
        local = os.path.join(folder, "node.exe")
        return local if os.path.isfile(local) else _find_on_path("node.exe")
    return None


def resolve_shim(shim: str | Path) -> list[str] | None:
    """[program, *fixed_args] for a standard npm-style `.cmd` shim, else None.

    Only a shim made of setup boilerplate and one launch line ending in `%*`
    is resolved; anything else is left to cmd.exe. The program must be an
    existing `.exe`/`.com` (after expanding the shim's own folder).
    """
    p = Path(shim)
    try:
        if p.stat().st_size > _MAX_SHIM_BYTES:
            return None
        text = p.read_text(encoding="utf-8", errors="replace").lstrip("\ufeff")
    except OSError:
        return None
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    commands = [line.strip() for line in lines if not _is_boilerplate(line)]
    if len(commands) != 1:
        return None
    line = commands[0]
    if line.startswith("@"):
        line = line[1:].lstrip()
    try:
        tokens = _split_cmdline(line)
    except _Unresolved:
        return None
    if len(tokens) < 2 or tokens[-1] != "%*":
        return None
    tokens = tokens[:-1]
    if any("%*" in token for token in tokens):
        return None
    folder = os.path.dirname(os.path.abspath(str(p)))
    try:
        expanded = [_expand(token, folder) for token in tokens]
    except _Unresolved:
        return None
    program = _find_program(expanded[0], folder)
    if program is None:
        return None
    return [program, *expanded[1:]]


_VERSION_NAME = re.compile(r"^v?\d+(?:\.\d+)+$")


def _same_file(a: Path, b: Path) -> bool:
    try:
        if os.path.samefile(a, b):
            return True
    except OSError:
        return False
    # nvm falls back to copies when hardlinks cannot cross drives.
    try:
        return a.stat().st_size == b.stat().st_size and a.read_bytes() == b.read_bytes()
    except OSError:
        return False


@lru_cache(maxsize=16)
def _nvm_preferred_versions(root: str) -> tuple[str, ...]:
    """Version folders `nvm.exe default` names (Default first, then Last)."""
    nvm = os.path.join(root, "nvm.exe")
    if not os.path.isfile(nvm):
        return ()
    try:
        done = subprocess.run(
            [nvm, "default"],
            capture_output=True,
            text=True,
            timeout=3,
            stdin=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except (OSError, subprocess.SubprocessError):
        return ()
    found: dict[str, str] = {}
    for line in (done.stdout or "").splitlines():
        key, _, value = line.partition(":")
        k = key.strip().lower()
        v = value.strip()
        if k in {"default", "last"} and _VERSION_NAME.match(v):
            found[k] = v if v.startswith("v") else "v" + v
    out: list[str] = []
    for k in ("default", "last"):
        if k in found and found[k] not in out:
            out.append(found[k])
    return tuple(out)


def _version_key(name: str) -> tuple[int, ...]:
    return tuple(int(n) for n in re.findall(r"\d+", name))


def _nvm_install_launcher(root: Path, name: str) -> str | None:
    installs = root / "installs"
    if not installs.is_dir():
        return None
    try:
        versions = [d.name for d in installs.iterdir() if d.is_dir()]
    except OSError:
        return None
    order: list[str] = []
    for ver in (*_nvm_preferred_versions(str(root)), *sorted(versions, key=_version_key, reverse=True)):
        if ver not in order:
            order.append(ver)
    for ver in order:
        for filename in (f"{name}.exe", f"{name}.cmd", f"{name}.bat"):
            target = installs / ver / filename
            if target.is_file():
                return str(target)
    return None


def nvm_shim_target(exe: str | Path) -> str | None:
    """Real launcher behind an nvm-windows 2.x `.shim/<name>.exe` proxy, or None.

    Recognized only when the file goes through `<root>/.nodejs` (a junction to
    `.shim`) or `.shim` itself and matches `<root>/proxy.exe`. The nvm Default
    version wins, then Last, then the newest install holding the command.
    """
    p = Path(exe)
    if p.suffix.lower() != ".exe":
        return None
    name = p.stem
    try:
        real = Path(os.path.realpath(str(p)))
    except OSError:
        real = p
    roots: list[tuple[Path, Path]] = []
    if real.parent.name.lower() == ".shim":
        roots.append((real.parent.parent, real))
    for parent in p.parents:
        if parent.name.lower() == ".nodejs":
            roots.append((parent.parent, parent.parent / ".shim" / p.name))
            break
    seen: set[str] = set()
    for root, shim_file in roots:
        key = os.path.normcase(str(root))
        if key in seen:
            continue
        seen.add(key)
        proxy = root / "proxy.exe"
        if not (shim_file.is_file() and proxy.is_file() and _same_file(shim_file, proxy)):
            continue
        target = _nvm_install_launcher(root, name)
        if target:
            return target
    return None


def spawn_argv(program: str, args: Sequence[str]) -> list[str]:
    """argv for starting `program` with `args` (posix) / `win32`."""
    if sys.platform == "win32":
        suffix = Path(program).suffix.lower()
        if suffix in _SHIM_SUFFIXES:
            resolved = resolve_shim(program)
            if resolved:
                return [*resolved, *args]
            comspec = os.environ.get("COMSPEC") or "cmd.exe"
            return [comspec, "/d", "/s", "/c", "call", program, *args]
        if suffix == ".exe":
            target = nvm_shim_target(program)
            if target:
                return spawn_argv(target, args)
    return [program, *args]

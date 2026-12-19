"""OpenCode CLI provider: plans through the user's own `opencode` login.

`opencode:<provider/model>` runs the OpenCode CLI (`opencode run --standalone
--format json`) the user already installed and signed in. The user keeps their
own credentials in OpenCode; Wispx never reads, copies or opens them, and never
prints the CLI's own output (it may contain account details).

Lockdown (fail closed), mirroring the Codex provider in `chatgpt.py`:

- The binary must be an absolute, trusted executable (`opencode_bin` /
  WISPX_OPENCODE_BIN, the usual install folders, or absolute PATH folders).
- The child gets a trimmed environment: no API keys or other provider secrets.
- `OPENCODE_CONFIG_CONTENT` replaces the user's config for this process: every
  tool permission is denied (`permissions: * deny`, `policies: tool.use deny`),
  MCP servers and plugins from the user's config are not loaded, the agent is
  our own `wispx-planner` with one step, and the caller's system prompt is its
  `system`. A project config is not read (`OPENCODE_CONFIG_PROJECT_DISABLE=1`)
  and the working directory is an empty folder.
- If OpenCode reports a tool event at all, the step is stopped with
  ProviderError. Text events are streamed as command lines and still go through
  the brain's LineParser, safety gate and mode like every other provider.
- Screenshots are attached with `--file` (one temp JPEG per frame, deleted
  afterwards).

`opencode:` with no model uses OpenCode's own default model. Verified against
OpenCode v2.0.27 on Windows.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import uuid
from collections import deque
from pathlib import Path
from typing import Any, AsyncIterator, Sequence

from ..commands import model_space
from ..redact import redact_provider_text
from .base import Delta, Frame, Message, ProviderError, StreamTiming, ToolSpec

VERSION_TESTED = "2.0.27"
AGENT_ID = "wispx-planner"
SIGN_IN_HINT = "Run `opencode auth login` in a terminal and sign in, then try again."
INSTALL_HINT = (
    "Wispx could not find a trusted OpenCode CLI. Install OpenCode yourself (https://opencode.ai), "
    "sign in with `opencode auth login`, or set opencode_bin / WISPX_OPENCODE_BIN to its absolute path."
)

TOOL_PREAMBLE = (
    "You are running inside Wispx through the OpenCode CLI. You must not use tools; none are available. "
    "Answer only with Wispx command lines, one per line, as the system instructions describe "
    '(for example: click 412 230, type "hello", done "summary"). '
    "Wispx checks every line with its safety gate before anything happens.\n\n"
)

# Must be JSON-serialisable config content for OpenCode v2.
TOOL_DENY_CONFIG: dict[str, Any] = {
    "update": "disable",
    "share": "disabled",
    "permissions": [{"action": "*", "resource": "*", "effect": "deny"}],
    "policies": [{"action": "tool.use", "resource": "*", "effect": "deny"}],
    "snapshots": False,
}

_TOOL_EVENT_TYPES = {
    "tool",
    "tool_use",
    "tool_use_start",
    "tool_call",
    "tool_calls",
    "tool-invocation",
    "tool-result",
    "tool-started",
    "tool-completed",
}
_TOOL_PART_TYPES = {"tool", "tool-invocation", "tool_use", "tool_call", "tool-result"}


# ---------------------------------------------------------------- finding the CLI
def _is_windows() -> bool:
    return sys.platform == "win32"


def candidate_dirs(home: Path) -> list[str]:
    """Usual install folders, searched before PATH."""
    dirs = [
        str(home / ".opencode" / "bin"),
        str(home / ".local" / "bin"),
        str(home / ".bun" / "bin"),
        str(home / ".npm-global" / "bin"),
    ]
    if _is_windows():
        appdata = os.environ.get("APPDATA") or str(home / "AppData" / "Roaming")
        local = os.environ.get("LOCALAPPDATA") or str(home / "AppData" / "Local")
        dirs = [
            str(Path(local) / "Programs" / "opencode"),
            str(Path(appdata) / "npm"),
            *dirs,
            r"C:\Program Files\opencode",
            r"C:\Program Files (x86)\opencode",
            # Common node global layouts for npm/pnpm installs.
            str(Path(appdata) / "npm" / "node_modules" / "@opencode" / "cli" / "bin"),
        ]
        return dirs
    dirs += ["/opt/homebrew/bin", "/usr/local/bin"]
    dirs += sorted(str(p) for p in home.glob(".nvm/versions/node/*/bin"))
    return dirs


def path_dirs(env: dict[str, str]) -> list[str]:
    """PATH folders that may be searched: absolute only, never empty, relative or the current folder."""
    try:
        cwd = os.path.realpath(os.getcwd())
    except OSError:
        cwd = None
    out: list[str] = []
    for entry in env.get("PATH", "").split(os.pathsep):
        if not entry or not os.path.isabs(entry) or os.path.realpath(entry) == cwd:
            continue
        out.append(entry)
    return out


def trusted_executable(path: str | Path) -> str | None:
    """Absolute path to an executable file we are willing to run, else None.

    POSIX: owned by root or the user, not writable by others, including parents.
    Windows: an absolute path outside the system temp folder with an executable
    extension. Windows ACL ownership could not be checked reliably without a
    native dependency, so the user's own explicit install paths are trusted and
    relative or current-folder paths are always refused.
    """
    p = Path(path)
    if not p.is_absolute():
        return None
    try:
        real = p.resolve(strict=True)
    except (OSError, RuntimeError):
        return None
    if not real.is_file():
        return None
    if _is_windows():
        if real.suffix.lower() not in {".exe", ".cmd", ".bat", ".com"}:
            return None
        temp = os.path.realpath(tempfile.gettempdir())
        if os.path.normcase(str(real)).startswith(os.path.normcase(temp) + os.sep):
            return None
        return str(p)
    # POSIX: reuse the Codex provider's ownership rules when available.
    from . import chatgpt

    return chatgpt.trusted_executable(str(p))


def _candidate_names() -> list[str]:
    if _is_windows():
        return ["opencode.exe", "opencode.cmd", "opencode.bat"]
    return ["opencode"]


def find_opencode(config: Any = None, env: dict[str, str] | None = None, home: Path | None = None) -> str | None:
    """Absolute path to the user's OpenCode CLI, or None. Looks only; never installs.

    An explicit `opencode_bin` / WISPX_OPENCODE_BIN must be an absolute path to
    a trusted executable; nothing else is tried. Otherwise the usual install
    folders come first, then absolute PATH folders; every candidate must pass
    `trusted_executable`.
    """
    env = os.environ if env is None else env
    explicit = (getattr(config, "opencode_bin", "") or env.get("WISPX_OPENCODE_BIN") or "").strip()
    if explicit:
        p = os.path.expanduser(explicit)
        return trusted_executable(p) if os.path.isabs(p) else None
    seen: set[str] = set()
    for folder in [*candidate_dirs(home or Path.home()), *path_dirs(env)]:
        if folder in seen or not os.path.isdir(folder):
            continue
        seen.add(folder)
        for name in _candidate_names():
            found = trusted_executable(os.path.join(folder, name))
            if found:
                return found
    return None


def _safe_owner_dir(path: str) -> bool:
    if _is_windows():
        return os.path.isdir(path)
    from . import chatgpt

    return chatgpt._safe_owner(Path(path))


_KEEP_ENV = {
    # POSIX
    "HOME",
    "USER",
    "LOGNAME",
    "SHELL",
    "TMPDIR",
    "LANG",
    "TERM",
    # proxies and certificates (no provider keys)
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
    "HTTPS_PROXY",
    "HTTP_PROXY",
    "NO_PROXY",
    "ALL_PROXY",
    "https_proxy",
    "http_proxy",
    "no_proxy",
    "all_proxy",
    # XDG locations: OpenCode's own auth/config/data live here
    "XDG_CONFIG_HOME",
    "XDG_DATA_HOME",
    "XDG_STATE_HOME",
    "XDG_CACHE_HOME",
    "XDG_RUNTIME_DIR",
    # Windows essentials
    "SYSTEMROOT",
    "WINDIR",
    "SYSTEMDRIVE",
    "COMSPEC",
    "PATHEXT",
    "OS",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "APPDATA",
    "LOCALAPPDATA",
    "TEMP",
    "TMP",
    "PROGRAMDATA",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "COMMONPROGRAMFILES",
    "USERNAME",
    "USERDOMAIN",
    "NUMBER_OF_PROCESSORS",
    "PROCESSOR_ARCHITECTURE",
    "__CF_USER_TEXT_ENCODING",
}


def child_env(
    opencode: str, env: dict[str, str] | None = None, home: Path | None = None, config_content: str | None = None
) -> dict[str, Any]:
    """A trimmed environment for OpenCode: no provider API keys, a trusted PATH,
    and the lockdown config injected through OPENCODE_CONFIG_CONTENT."""
    env = os.environ if env is None else env
    out: dict[str, Any] = {k: v for k, v in env.items() if k in _KEEP_ENV or k.startswith("LC_")}
    folders = [
        os.path.dirname(opencode),
        os.path.dirname(os.path.realpath(opencode)),
        *candidate_dirs(home or Path.home()),
        *(_system_path()),
    ]
    path: list[str] = []
    for f in folders:
        if f not in path and _safe_owner_dir(f):
            path.append(f)
    # Dirs where node shims (.cmd) live next to the node executable.
    for d in path_dirs(env):
        if d not in path and _safe_owner_dir(d) and any(os.path.exists(os.path.join(d, n)) for n in _candidate_names()):
            # Keep PATH dirs that contain opencode itself (for its helper binaries).
            path.append(d)
    out["PATH"] = os.pathsep.join(path)
    out["OPENCODE_CONFIG_PROJECT_DISABLE"] = "1"
    if config_content is not None:
        out["OPENCODE_CONFIG_CONTENT"] = config_content
    return out


def _system_path() -> list[str]:
    if _is_windows():
        root = os.environ.get("SYSTEMROOT") or r"C:\Windows"
        return [str(Path(root) / "System32"), root]
    return ["/usr/bin", "/bin", "/usr/sbin", "/sbin"]


def _spawn_argv(opencode: str, args: Sequence[str]) -> list[str]:
    """On Windows a `.cmd`/`.bat` shim must go through cmd.exe; `.exe` runs directly."""
    if _is_windows() and Path(opencode).suffix.lower() in {".cmd", ".bat"}:
        comspec = os.environ.get("COMSPEC") or "cmd.exe"
        return [comspec, "/d", "/s", "/c", "call", opencode, *args]
    return [opencode, *args]


# ----------------------------------------------------------------------- status
def _run_status(
    argv: list[str], timeout: float = 10.0, env: dict[str, Any] | None = None
) -> subprocess.CompletedProcess | None:
    try:
        return subprocess.run(
            argv,
            capture_output=True,
            text=True,
            timeout=timeout,
            stdin=subprocess.DEVNULL,
            env=env,
            cwd=str(Path.home()),
        )
    except (OSError, subprocess.SubprocessError):
        return None


def login_status(opencode: str, run: Any = None) -> str:
    """ "signed-in", "signed-out" or "unknown": runs `opencode auth list` and
    reduces the output to a category. Output can name accounts, so it is never
    returned or printed."""
    if run is None:

        def run(argv: list[str]) -> subprocess.CompletedProcess | None:
            env = child_env(opencode, {**os.environ, "OPENCODE_CONFIG_CONTENT": "{}"})
            return _run_status(_spawn_argv(argv[0], argv[1:]), env=env)

    r = run([opencode, "auth", "list"])
    if r is None:
        return "unknown"
    text = f"{r.stdout or ''}\n{r.stderr or ''}".lower()
    if "not logged" in text or "no credentials" in text or "no accounts" in text or "no auth" in text:
        return "signed-out"
    if r.returncode != 0:
        return "signed-out" if "no " in text else "unknown"
    if "stored" in text or "logged in" in text or "credentials" in text:
        return "signed-in"
    if "no " in text and ("auth" in text or "credential" in text or "account" in text):
        return "signed-out"
    return "unknown"


_ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
_MODEL_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:@+-]*(?:/[A-Za-z0-9._:@+-]+)+$")


def list_models(opencode: str, run: Any = None) -> list[str]:
    """Model ids `opencode models` reports for the signed-in account. Only
    plausible `provider/model` ids are returned; raw output is never echoed."""
    if run is None:

        def run(argv: list[str]) -> subprocess.CompletedProcess | None:
            env = child_env(opencode, os.environ)
            return _run_status(_spawn_argv(argv[0], argv[1:]), timeout=20.0, env=env)

    r = run([opencode, "models"])
    if r is None or r.returncode != 0:
        return []
    out: list[str] = []
    seen: set[str] = set()
    for raw in (r.stdout or "").splitlines():
        line = _ANSI.sub("", raw).strip()
        if not _MODEL_ID.match(line) or line in seen:
            continue
        seen.add(line)
        out.append(line)
    return out


# ------------------------------------------------------------------------ input
def agent_config(system_prompt: str) -> dict[str, Any]:
    """The lockdown config passed via OPENCODE_CONFIG_CONTENT for one turn."""
    cfg = dict(TOOL_DENY_CONFIG)
    cfg["agents"] = {
        AGENT_ID: {
            "description": "Wispx planner (no tools)",
            "mode": "primary",
            "system": system_prompt,
        }
    }
    return cfg


def build_prompt(messages: Sequence[Message], max_chars: int = 160_000) -> tuple[str, str]:
    """(system instructions, one prompt message for `opencode run`)."""
    system = "\n\n".join(m.content for m in messages if m.role == "system" and m.content)
    convo = [m for m in messages if m.role != "system" and m.content]
    if len(convo) == 1:
        text = convo[0].content
    else:
        text = "\n\n".join(f"[{m.role}]\n{m.content}" for m in convo)
    if not text.strip():
        text = "Look at the screen and choose the next commands."
    return TOOL_PREAMBLE + system, text[:max_chars]


def _is_tool_event(event: dict[str, Any]) -> bool:
    etype = str(event.get("type") or "")
    part = event.get("part") if isinstance(event.get("part"), dict) else {}
    ptype = str(part.get("type") or "")
    if etype in _TOOL_EVENT_TYPES or ptype in _TOOL_PART_TYPES:
        return True
    if "tool" in part and part.get("tool"):
        return True
    # OpenCode v2 session event envelopes can wrap the payload.
    data = event.get("data")
    if isinstance(data, dict) and data is not event:
        return _is_tool_event(data)
    return False


def _event_text(event: dict[str, Any]) -> tuple[str | None, str]:
    """(text, part id) for a model text event, else (None, "")."""
    part = event.get("part") if isinstance(event.get("part"), dict) else {}
    ptype = str(part.get("type") or "")
    if str(event.get("type")) == "error":
        return None, ""
    if ptype == "text" or event.get("type") == "text":
        text = part.get("text") if isinstance(part.get("text"), str) else event.get("text")
        if isinstance(text, str):
            return text, str(part.get("id") or "text")
        delta = part.get("delta") or event.get("delta")
        if isinstance(delta, str):
            return delta, str(part.get("id") or "delta")
    delta = event.get("delta") if isinstance(event.get("delta"), str) else None
    if delta is not None and event.get("type") in {"text", "delta", "content_block_delta"}:
        return delta, "delta"
    return None, ""


def _event_usage(event: dict[str, Any], timing: StreamTiming) -> None:
    part = event.get("part") if isinstance(event.get("part"), dict) else {}
    for holder in (event, part):
        tokens = holder.get("tokens") if isinstance(holder, dict) else None
        if isinstance(tokens, dict):
            inp = tokens.get("input") or tokens.get("input_tokens") or tokens.get("prompt")
            out = tokens.get("output") or tokens.get("output_tokens") or tokens.get("completion")
            if isinstance(inp, int):
                timing.input_tokens = inp
            if isinstance(out, int):
                timing.output_tokens = out


# --------------------------------------------------------------------- provider
class OpenCodeProvider:
    """Plans with the user's OpenCode CLI (its own signed-in providers)."""

    supports_images = True
    supports_audio_in = False

    def __init__(
        self,
        model: str = "",
        *,
        opencode_bin: str | None = None,
        workdir: str | None = None,
        turn_timeout_s: float = 120.0,
    ):
        self.model = "" if model in ("", "default") else model
        self.vendor = "opencode"
        self.name = f"opencode:{self.model or 'default'}"
        self.opencode_bin = opencode_bin
        self.workdir = workdir
        self.turn_timeout_s = turn_timeout_s
        self.coordinate_space = model_space(self.model.split("/")[-1]) if self.model else "pixels"
        self.timing = StreamTiming()

    # -- command line
    def _command(self, system_prompt: str, prompt: str, images: Sequence[Path]) -> tuple[list[str], str]:
        if not self.opencode_bin:
            raise ProviderError(INSTALL_HINT)
        config_content = json.dumps(agent_config(system_prompt), separators=(",", ":"))
        args: list[str] = ["run", "--standalone", "--format", "json", "--agent", AGENT_ID]
        if self.model:
            args += ["--model", self.model]
        for img in images:
            args += ["--file", str(img)]
        args.append(prompt)
        return _spawn_argv(self.opencode_bin, args), config_content

    # -- stream
    async def stream(
        self,
        messages: list[Message],
        *,
        images: Sequence[Frame] = (),
        tools: Sequence[ToolSpec] = (),
        max_tokens: int = 800,
    ) -> AsyncIterator[str]:
        self.timing = StreamTiming()
        system_prompt, prompt = build_prompt(messages)
        workdir = Path(self.workdir) if self.workdir else Path(tempfile.gettempdir()) / "wispx-opencode-workdir"
        workdir.mkdir(parents=True, exist_ok=True)
        written: list[Path] = []
        try:
            for frame in images:
                p = workdir / f"frame-{uuid.uuid4().hex[:12]}.jpg"
                p.write_bytes(frame.jpeg)
                written.append(p)
            argv, config_content = self._command(system_prompt, prompt, written)
            env = child_env(self.opencode_bin or "", os.environ, config_content=config_content)
            self.timing.request_start = time.monotonic()
            try:
                proc = await asyncio.create_subprocess_exec(
                    *argv,
                    cwd=str(workdir),
                    env=env,
                    stdin=asyncio.subprocess.DEVNULL,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
            except OSError as exc:
                raise ProviderError(f"could not start the OpenCode CLI ({exc.strerror or exc})") from exc
            assert proc.stdout is not None and proc.stderr is not None
            err_tail: deque[str] = deque(maxlen=8)

            async def drain_err() -> None:
                try:
                    while line := await proc.stderr.readline():
                        err_tail.append(line.decode("utf-8", "replace").rstrip()[:300])
                except (OSError, asyncio.CancelledError):
                    pass

            err_task = asyncio.create_task(drain_err())
            emitted = 0
            part_text: dict[str, str] = {}
            try:
                loop = asyncio.get_running_loop()
                deadline = loop.time() + self.turn_timeout_s
                while True:
                    remaining = deadline - loop.time()
                    if remaining <= 0:
                        raise TimeoutError
                    try:
                        async with asyncio.timeout(remaining):
                            raw = await proc.stdout.readline()
                    except (ValueError, asyncio.LimitOverrunError):
                        continue
                    if not raw:
                        break
                    line = raw.decode("utf-8", "replace").strip()
                    if not line:
                        continue
                    try:
                        event = json.loads(line)
                    except ValueError:
                        # Non-JSON line (startup notice): ignore; never echo stdout (may hold account details).
                        continue
                    if not isinstance(event, dict):
                        continue
                    if _is_tool_event(event):
                        raise ProviderError(
                            "OpenCode tried to use a tool, which Wispx does not allow; the step was stopped"
                        )
                    if event.get("type") == "error":
                        err = event.get("error") if isinstance(event.get("error"), dict) else {}
                        data = err.get("data") if isinstance(err.get("data"), dict) else {}
                        msg = str(err.get("message") or data.get("message") or "unknown")
                        raise ProviderError(f"OpenCode error: {redact_provider_text(msg)[:240]}")
                    _event_usage(event, self.timing)
                    text, pid = _event_text(event)
                    if text is None:
                        continue
                    prev = part_text.get(pid, "")
                    if text == prev:
                        continue
                    if text.startswith(prev):
                        delta = text[len(prev) :]
                        part_text[pid] = text
                    else:
                        # Some versions stream independent deltas per part id.
                        delta = text if not prev else text
                        part_text[pid] = (prev + delta) if not text.startswith(prev) and pid == "delta" else text
                    if not delta:
                        continue
                    self.timing.mark_headers()
                    self.timing.mark_token()
                    yield Delta(delta, emitted, 0)
                    emitted += len(delta)
                # stdout closed
                try:
                    async with asyncio.timeout(5):
                        rc = await proc.wait()
                except TimeoutError:
                    rc = None
                if rc is None:
                    raise ProviderError("the OpenCode CLI did not exit after closing its output")
                if rc != 0:
                    tail = " | ".join(list(err_tail)[-3:])
                    detail = f": {redact_provider_text(tail)[:300]}" if tail else ""
                    raise ProviderError(f"OpenCode exited with code {rc}{detail}")
            except TimeoutError as exc:
                raise ProviderError(f"the OpenCode turn took longer than {self.turn_timeout_s:.0f} s") from exc
            finally:
                if proc.returncode is None:
                    try:
                        proc.kill()
                    except (ProcessLookupError, OSError):
                        pass
                    try:
                        async with asyncio.timeout(3):
                            await proc.wait()
                    except (TimeoutError, ProcessLookupError, OSError):
                        pass
                err_task.cancel()
                try:
                    await err_task
                except (asyncio.CancelledError, Exception):
                    pass
                self.timing.mark_done()
        finally:
            for p in written:
                try:
                    p.unlink(missing_ok=True)
                except OSError:
                    pass


def create(model: str, config: Any) -> OpenCodeProvider:
    data_dir = Path(getattr(config, "data_dir", "") or Path.home() / ".wispx").expanduser()
    workdir = data_dir / "opencode-workdir"
    try:
        workdir.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    return OpenCodeProvider(
        model,
        opencode_bin=find_opencode(config),
        workdir=str(workdir),
    )

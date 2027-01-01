"""AI task designer: turn a described task into a Wispx routine through chat.

Text only: no screen capture and no input. The configured provider answers as
a designer that knows what Wispx can do (and what it refuses to do), asks only
the missing questions and returns a structured draft routine the desktop app
can test as a Dry run before saving or running it live.
"""

from __future__ import annotations

import json
import os
import platform
import re
from pathlib import Path
from typing import Any, AsyncIterator

from .types import Message

MAX_HISTORY = 16
MAX_MESSAGE_CHARS = 2000
MAX_NAME = 60
MAX_DESCRIPTION = 300
MAX_TASK = 500
MAX_VARS = 6

DESIGNER_SYSTEM = """You are the Wispx Task Designer. You help the user turn an idea into one \
clear, repeatable routine (a saved task) that Wispx's screen agent can run on this computer.

What Wispx can do:
- Control the mouse and keyboard: click, type, scroll, drag, press keys and shortcuts.
- Open apps and websites in the browser, switch browser profiles, use tabs, downloads.
- Read the screen (screenshots) and adapt to what is actually shown.

Safety rules (never design around them):
- Wispx never types passwords, card numbers or other secrets; the user must already be signed in.
- Posting, sending, deleting, paying and closing apps always stop for the user's confirmation. \
Never tell the model to bypass that; instead end such steps with "stop at the Post/Send button and \
wait for confirmation before continuing".
- Wispx cannot reliably solve CAPTCHAs, 2FA prompts or phone verification; ask the user to handle those.
- One routine = one focused task. If the user describes several unrelated jobs, ask which one to start with.

How to reply:
- Reply with ONE JSON object and nothing else:
  {"message": "<your reply to the user>", "ready": false, "draft": null}
  or when you have enough information:
  {"message": "<short reply>", "ready": true, "draft": {"name": "...", "description": "...", "task": "...", "vars": [{"key": "topic", "label": "Topic", "placeholder": "..."}]}}
- Ask at most 2-3 short, specific questions at a time, and only what is truly missing: target site/app,
  which account or browser profile if several exist, what content/topic/image, where to save files,
  and whether the last step should wait for confirmation.
- Use the environment details you are given (installed browsers, browser profile names, OS, screen) to ask
  better questions instead of asking what you already know.
- The draft "task" must be plain text of at most 500 characters: concrete, ordered steps the screen agent
  can follow on the current screen; mention content that changes between runs as {placeholders} listed in "vars".
  Always include "stop and wait for confirmation before posting/sending" for publish or send steps.
- "name" is at most 60 characters; "description" at most 200 characters.
- Do not ask for information you do not need; if the user already gave enough, set ready true and give the draft now."""


def _profile_names(local_state: Path) -> list[str]:
    try:
        data = json.loads(local_state.read_text(encoding="utf-8"))
        cache = data.get("profile", {}).get("info_cache", {})
        names = []
        for info in cache.values():
            name = info.get("name") if isinstance(info, dict) else None
            if isinstance(name, str) and name.strip() and name.strip() not in names:
                names.append(name.strip()[:40])
        return names[:12]
    except (OSError, ValueError, AttributeError):
        return []


def environment_summary() -> str:
    """Read-only local facts the designer may know (no paths with usernames, no secrets)."""
    local = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
    lines = [f"Operating system: {platform.system()} {platform.release()}"]
    browsers: list[str] = []
    profiles: list[str] = []
    chrome = local / "Google" / "Chrome" / "Application" / "chrome.exe"
    if chrome.is_file():
        browsers.append("Google Chrome")
        names = _profile_names(local / "Google" / "Chrome" / "User Data" / "Local State")
        if names:
            profiles.append("Chrome profiles: " + ", ".join(names))
    edge = local / "Microsoft" / "Edge" / "Application" / "msedge.exe"
    if edge.is_file():
        browsers.append("Microsoft Edge")
        names = _profile_names(local / "Microsoft" / "Edge" / "User Data" / "Local State")
        if names:
            profiles.append("Edge profiles: " + ", ".join(names))
    firefox = local / "Mozilla Firefox" / "firefox.exe"
    if firefox.is_file():
        browsers.append("Mozilla Firefox")
    lines.append("Installed browsers: " + (", ".join(browsers) if browsers else "none detected"))
    lines.extend(profiles)
    lines.append("The Downloads folder is available for saving downloaded files.")
    return "\n".join(lines)


def _clean_history(messages: object) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    if not isinstance(messages, list):
        return out
    for item in messages[-MAX_HISTORY:]:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        content = item.get("content")
        if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
            out.append({"role": role, "content": content.strip()[:MAX_MESSAGE_CHARS]})
    return out


def _clean_vars(raw: object) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    if not isinstance(raw, list):
        return out
    for item in raw[:MAX_VARS]:
        if not isinstance(item, dict):
            continue
        key = item.get("key")
        if not isinstance(key, str) or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,30}", key) or key in seen:
            continue
        seen.add(key)
        label = item.get("label") if isinstance(item.get("label"), str) else key
        placeholder = item.get("placeholder") if isinstance(item.get("placeholder"), str) else ""
        out.append({"key": key, "label": label.strip()[:60] or key, "placeholder": placeholder.strip()[:80]})
    return out


def clean_draft(raw: object) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    name = raw.get("name")
    task = raw.get("task")
    if not isinstance(name, str) or not isinstance(task, str):
        return None
    name = " ".join(name.split())[:MAX_NAME]
    task = " ".join(task.split())[:MAX_TASK]
    if not name or not task:
        return None
    desc = raw.get("description") if isinstance(raw.get("description"), str) else ""
    return {
        "name": name,
        "description": " ".join(desc.split())[:MAX_DESCRIPTION],
        "task": task,
        "vars": _clean_vars(raw.get("vars")),
    }


def parse_design_reply(text: str) -> dict[str, Any]:
    """(message, ready, draft) from the model's reply; plain prose is treated as a question."""
    raw = (text or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```[a-zA-Z]*\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw).strip()
    data: Any = None
    start, end = raw.find("{"), raw.rfind("}")
    if start >= 0 and end > start:
        try:
            data = json.loads(raw[start : end + 1])
        except ValueError:
            data = None
    if isinstance(data, dict):
        message = data.get("message") if isinstance(data.get("message"), str) else ""
        draft = clean_draft(data.get("draft"))
        if draft is not None:
            return {"message": message.strip() or "Here is a draft task:", "ready": True, "draft": draft}
        return {"message": message.strip() or "Tell me a bit more about the task.", "ready": False, "draft": None}
    if not raw:
        return {"message": "I did not get a reply from the model. Try again.", "ready": False, "draft": None}
    return {"message": raw[:2000], "ready": False, "draft": None}


def _messages_for_model(history: list[dict[str, str]], draft: object) -> list[Message]:
    env = environment_summary()
    system = DESIGNER_SYSTEM + "\n\nEnvironment on this computer:\n" + env
    if isinstance(draft, dict):
        clean = clean_draft(draft)
        if clean:
            system += "\n\nCurrent draft (from earlier turns): " + json.dumps(clean, ensure_ascii=False)
    # Providers expect typed Message objects (they read m.role / m.content); plain dicts raised
    # AttributeError: 'dict' object has no attribute 'role' for every real provider.
    return [Message("system", system), *[Message(m["role"], m["content"]) for m in history]]


async def collect_stream(stream: AsyncIterator[Any]) -> str:
    parts: list[str] = []
    async for delta in stream:
        parts.append(str(delta))
    return "".join(parts)


async def design_turn(provider: Any, messages: object, draft: object = None) -> dict[str, Any]:
    history = _clean_history(messages)
    if not history or history[-1]["role"] != "user":
        return {"ok": False, "error": "Describe the task you want first."}
    model_messages = _messages_for_model(history, draft)
    text = await collect_stream(provider.stream(model_messages, images=[], tools=[], max_tokens=1200))
    parsed = parse_design_reply(text)
    return {"ok": True, **parsed}


def demo_reply(messages: object) -> dict[str, Any]:
    """Offline Demo provider: turn the latest user message straight into a draft."""
    history = _clean_history(messages)
    if not history or history[-1]["role"] != "user":
        return {"message": "Describe the task you want first.", "ready": False, "draft": None}
    text = history[-1]["content"].strip()
    words = " ".join(text.split())[:42]
    draft = clean_draft(
        {
            "name": words[:MAX_NAME],
            "description": "Offline demo draft — edit it or answer with changes.",
            "task": text[:MAX_TASK],
            "vars": [],
        }
    )
    return {
        "message": "Here is a draft task from your description (offline demo provider). Test it as a demo, edit it, or tell me what to change.",
        "ready": draft is not None,
        "draft": draft,
    }

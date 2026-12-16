<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/wispx-readme-hero-dark.png">
    <img src="assets/wispx-readme-hero-light.png" alt="Wispx — Talk, it clicks. Open-source alternative to OpenAI Skydive: a voice-and-screen companion for Windows, Linux and macOS that works with any model." width="880">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-3b82f6" alt="MIT license">
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux%20%7C%20macOS-8b5cf6" alt="Windows, Linux and macOS">
  <img src="https://img.shields.io/badge/desktop-Electron%20%2B%20React-2dd4bf" alt="Electron + React + TypeScript">
</p>

Wispx is an open-source **alternative to OpenAI Skydive**: a voice-and-screen companion
that works with any model on Windows, Linux and macOS. You speak or type what you want,
and Wispx plans the steps, flies a companion to the spot on screen and acts — with every
line checked by a safety gate first. It works with OpenAI, Anthropic, Gemini, OpenRouter,
DeepSeek, local models, and the CLI plans you already pay for: **Claude Code**,
**Codex** and **OpenCode**.

> Wispx builds on [Freefall](https://github.com/walidboulanouar/freefall) (MIT) and adds
> more than a rebrand: a cross-platform **Electron + React + TypeScript desktop app** in
> `desktop/`, an **OpenCode CLI planner provider** (`opencode:`, verified with OpenCode
> v2.0.27), new original Wispx brand artwork and a Windows-first setup. The original
> copyright notice is kept in [LICENSE](LICENSE); credits and the full change list are
> in [NOTICE](NOTICE).

## Status

| Part | State |
| --- | --- |
| Python brain (`src/wispx`) | Rebranded and runnable; see [Quick start](#quick-start) |
| Rust clients (`clients/`) | Windows and Linux preview clients; shared protocol and core |
| Desktop app (`desktop/`) | Electron + React + TypeScript shell built; brain/WebSocket wiring is next (replaces the frozen Swift app in `app/`) |
| Planner providers | API-key / local vendors, Codex CLI, **OpenCode CLI** (`opencode:`, verified with v2.0.27) |
| MCP server | `wispx mcp` — usable from Claude Code, Codex and OpenCode |

## Quick start

Requires Python 3.11+.

```bash
python -m venv .venv
.venv/Scripts/activate        # Windows;  source .venv/bin/activate on macOS/Linux
pip install -e ".[dev]"
wispx doctor
```

Try the offline demo (no key, no network):

```bash
wispx run --provider fake:demo --decider local --text hi
```

Dry run on your real screen with a model key in the environment:

```bash
export OPENROUTER_API_KEY=...
wispx run --dry-run --text "search for Jev in the browser" \
  --provider openrouter:anthropic/claude-haiku-5.5 --decider openai:gpt-6-luna
```

Add `--live` only when you want it to act; Esc twice stops everything.

### Providers

| Spec | Uses |
| --- | --- |
| `openai:<model>`, `anthropic:<model>`, `gemini:<model>` | Provider APIs |
| `openrouter:<model>`, `deepseek:<model>`, `vercel:<model>` | Hosted gateways / models |
| `ollama:<model>`, `lmstudio:<model>`, `vllm:<model>`, `openai-compatible:<model>` | Local or self-hosted servers |
| `codex:<model>` / `chatgpt:<model>` | Your Codex CLI (ChatGPT plan), locked down |
| `opencode:<provider/model>` | Your OpenCode CLI and its signed-in providers, locked down (`opencode:` alone uses its default model) |
| `claude:<model>` | Your Claude Code CLI (Claude subscription) — planned; not built yet |
| `fake:demo` | Offline scripted model for demos and tests |

Decision models (`--decider`): `local` (offline heuristics), `structured:<provider string>`,
`openai:gpt-6-luna`, `jev`, `nemotron`.

### Voice

```bash
wispx run --voice --provider gemini:gemini-3.1-flash-lite
wispx run --voice-file hello.wav --provider gemini:gemini-3.1-flash-lite
wispx run --voice-file hola.wav --stt whisper-local --stt-language es
```

Speech can stay on your machine with `--stt whisper-local` (a local Whisper server on
loopback) or an on-device speech model installed with `wispx speech-model install <model>`.

## How it works

![Wispx architecture: screen stream and voice feed a planner model; a fast decision model answers quick judgments; each command line passes a safety gate and goes to the OS executor, and fresh frames flow back.](assets/wispx-feature-how-it-works.png)

```
Screen stream ─┐
               ├─▶ Planner model (one command per line) ─▶ Safety gate ─▶ Executor (OS client)
Voice / text ──┘          ▲ fast yes/no judgments go to the decision model
```

- Commands run line by line as the model streams them.
- Sending, deleting, paying and entering credentials ask first; Esc twice stops everything.
- Dry-run posts nothing; Background acts in the target app without moving your pointer;
  Drive uses your real mouse and keyboard; Guide explains and points but never acts.
- Password fields are never read or sent.
- Everything the brain speaks to every client goes over one documented WebSocket protocol
  (`protocol/wispx-protocol.v1.json`, kept for compatibility).

## Four modes, one safety gate

![Wispx modes: Dry run plans and posts nothing; Background acts in the target app while your pointer stays put; Drive uses your real mouse and keyboard; Guide explains, points and draws but never clicks or types.](assets/wispx-feature-modes.png)

| Mode | What it does | Your pointer |
| --- | --- | --- |
| **Dry run** | Plans every step and shows where it would act. Posts nothing. | untouched |
| **Background** | Acts inside the target app through accessibility. | never moves |
| **Drive** | Uses your real mouse and keyboard. Move it to take over. | moves — you take over |
| **Guide** | Explains, points and draws on screen. Never acts. | never moves |

Esc twice stops everything in every mode, and password fields are never read or sent.

## Why Wispx

![Why Wispx: open source MIT, any model including Claude Code, Codex and OpenCode, Windows Linux and macOS, commands run as they stream, safety gate built in, you stay in control.](assets/wispx-feature-why.png)

Wispx is an open-source alternative to OpenAI Skydive that is not tied to one vendor or
one operating system.

|  | Wispx | OpenAI Skydive | HeyClicky |
| --- | --- | --- | --- |
| Open source | Yes, MIT | No | No (an old MIT snapshot exists) |
| Models | Any: OpenAI, Anthropic, Gemini, OpenRouter, local, Claude Code, Codex, OpenCode | OpenAI only | Chosen by the vendor |
| Platforms | Windows, Linux and macOS | macOS | macOS and Windows |
| Price | Free, you pay your model usage | ChatGPT Pro, from $100 a month | Free tier, $20 and $100 plans |

Details for other products as of December 2026.

## Repository layout

```
src/wispx/        Python brain (planner loop, safety gate, providers, MCP server, server)
tests/            brain tests
clients/          Rust workspace: core, windows, linux, protocol, brain gate/lines
desktop/          Electron + React + TypeScript desktop app (replaces app/)
app/              frozen macOS Swift app, kept as UX/behaviour reference
protocol/         WebSocket protocol spec
assets/           Wispx logo, README artwork and icons (generated by scripts/brand/)
scripts/          build, packaging and brand scripts
```

## Desktop app

```bash
cd desktop
npm install
npm run dev          # Electron shell (React + TypeScript)
npm run typecheck && npm run build
```

The shell has the tray icon, popover window, `Ctrl+Shift+Space` shortcut, mode
switch (Dry run / Background / Drive / Guide), provider overview and branding.
The next step is wiring it to the Rust client core and brain over the existing
protocol. See [`desktop/README.md`](desktop/README.md).

## Brand assets

The Wispx mark — a single luminous "W" wisp with a companion spark at its tip — is
generated from `scripts/brand/generate_brand.py`:

```bash
python scripts/brand/generate_brand.py
```

Outputs live in `assets/brand/` (`wispx-mark.svg`, lockups, `wispx-icon-*.png`,
`wispx-icon.ico`) and `assets/`.

## License

MIT — see [LICENSE](LICENSE). Original work Copyright (c) 2026 Freefall contributors;
fork modifications Copyright (c) 2026 Wispx contributors. See [NOTICE](NOTICE) for
attribution and the list of changes.

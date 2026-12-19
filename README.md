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
  <img src="https://img.shields.io/badge/providers-OpenCode%20%C2%B7%20Codex%20%C2%B7%20API%20%C2%B7%20local-f472b6" alt="OpenCode, Codex, API keys and local models">
</p>

**Wispx** is an open-source **alternative to OpenAI Skydive**: a voice and screen
companion for **Windows, Linux and macOS** that works with any model. You speak or type
what you want, and Wispx plans the steps, flies a companion to the right spot on screen
and acts — with every command line checked by a safety gate first. It works with
OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, local models, and CLI plans: **OpenCode**
(including **free models** — no API key needed), **Codex** (Windows, macOS and Linux) and
**Claude Code** (planned).

<p align="center">
  <img src="assets/wispx-app-onboarding.png" alt="Wispx desktop app onboarding: Try the free demo or use your OpenCode login with free models" width="320">
  &nbsp;&nbsp;
  <img src="assets/wispx-app-electron.png" alt="Wispx Electron desktop app running a Dry run task and showing planned commands" width="320">
</p>

<p align="center"><sub><b>Videos:</b> 1:19 how it works · 1:47 setup guide</sub></p>

**How Wispx works** — 1:19 · voiceover + captions

https://github.com/user-attachments/assets/39f56ba8-0050-4c27-8aef-0b7b7c40616d

**Setup guide: Wispx + OpenCode free models** — 1:47 · voiceover + captions

https://github.com/user-attachments/assets/9b38ee22-797f-4701-bb23-9c635989848e

<sub>The MP4 files are also in <a href="videos/">videos/</a> and attached to the <a href="https://github.com/CiphersLab/Wispx/releases/tag/desktop-v0.1.1">desktop-v0.1.1 release</a>.</sub>

> Wispx builds on [Freefall](https://github.com/walidboulanouar/freefall) (MIT) and adds
> much more than a rebrand: a cross-platform **Electron + React + TypeScript desktop app**
> in `desktop/`, an **OpenCode CLI planner provider** (`opencode:`, verified with OpenCode
> v2.0.27), original Wispx brand artwork and a Windows-first setup. The original copyright
> notice is kept in [LICENSE](LICENSE); credits and the full change list are in
> [NOTICE](NOTICE).

## Status

| Part | State |
| --- | --- |
| Python brain (`src/wispx`) | Working on Windows, Linux and macOS; test suite passes (8 MSI tests need PowerShell script execution allowed) |
| Rust clients (`clients/`) | Shared protocol and core; Windows and Linux preview clients |
| Desktop app (`desktop/`) | Electron + React + TypeScript app with onboarding and provider setup. Runs the bundled Python brain for Dry run and Drive (live, with confirmation), and the bundled native Rust client (`wispx-windows` / `wispx-linux`; not bundled on macOS yet) against a local brain for Background and Guide. Packaged by the Desktop release workflow. Voice capture and the companion overlay come next |
| Swift macOS app (`app/`) | Frozen as the UX/behaviour reference while Electron supersedes it |
| Planner providers | OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Vercel, local servers, Codex CLI (Windows, macOS, Linux), **OpenCode CLI** (free models available) |
| Claude Code CLI provider | Planned (`claude:`); Anthropic API key via `anthropic:` works today |
| MCP server | `wispx mcp` — usable from Claude Code, Codex, OpenCode and Cursor |

## Download & install (for non-technical users)

Wispx ships as a normal desktop app — **no terminal, no Python, no Node needed**.
Builds for Windows, macOS and Linux are built by the
[Desktop release workflow](.github/workflows/desktop-release.yml) (standalone Python
brain bundled inside the app) and attached to
[Releases](https://github.com/CiphersLab/Wispx/releases/latest) when a version is tagged.

**Download the latest build:** [github.com/CiphersLab/Wispx/releases/latest](https://github.com/CiphersLab/Wispx/releases/latest) — pick the file for your OS in the table below. Verify it against `SHA256SUMS.txt` on the same release page if you like.

| OS | Installer | How to install |
| --- | --- | --- |
| **Windows 10/11** | `Wispx.Setup.<version>.exe` (NSIS) | Double-click, follow the wizard. Until releases are code-signed, choose **More info → Run anyway** if SmartScreen appears. Wispx starts in the system tray near the clock. |
| **macOS 14+** | `Wispx-<version>.dmg` (Intel x64 build; runs on Apple silicon with Rosetta) | Open the DMG, drag **Wispx** to **Applications**, then open it. For an unsigned build, open **System Settings → Privacy & Security → Open Anyway** once. |
| **Linux x64** | `Wispx-<version>.AppImage` or `wispx-desktop_<version>_amd64.deb` | AppImage: right-click → Properties → allow executing, then double-click. `.deb`: install with your software app or `sudo apt install ./wispx-desktop_*.deb`. |

> Early builds are unsigned by default, so the OS may show the warning above once.
> The release workflow supports Windows code signing and Apple notarization when the
> certificates are added as repository secrets (`WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD`,
> `MAC_CSC_LINK` / `MAC_CSC_KEY_PASSWORD`, `APPLE_ID` / `APPLE_APP_SPECIFIC_PASSWORD` /
> `APPLE_TEAM_ID`). Current preview builds support **Dry run** and **Drive (live, with
> confirmation)** using the bundled Python brain, and **Background / Guide** through the
> bundled native Rust client (`wispx-windows` on Windows, `wispx-linux` on Linux).
> Voice capture and the companion overlay are still in progress.

### Platform status

| Platform | Installer | Background / Guide | On-device speech setup | Notes |
| --- | --- | --- | --- | --- |
| **Windows 10/11** | NSIS `.exe` | Bundled `wispx-windows.exe` (rust preview) | Yes | Tray app + Desktop and Start Menu shortcuts. Native Windows backends are still a preview (see `clients/windows/README.md`). |
| **Linux x64** | AppImage, `.deb` | Bundled `wispx-linux` (rust preview) | Yes | X11 verified in CI; Wayland portal paths are less exercised. |
| **macOS 14+** | DMG (Intel x64) | **Not bundled in the Electron app yet** — uses the frozen Swift app in `app/` as reference | Yes | Electron DMG runs Dry run and Drive through the Python brain; Background/Guide stay disabled there. |

New builds are attached to [Releases](https://github.com/CiphersLab/Wispx/releases)
whenever a `desktop-v*` tag is pushed (maintainers: bump `desktop/package.json`, tag,
and push the tag).

### First run (non-technical flow)

1. **Open Wispx** from the tray/menu-bar icon or Start menu.
2. **Choose how Wispx thinks** on the welcome screen:
   - **Try the free demo** — offline, no account, no key. Runs a scripted model on your
     real screen in Dry run.
   - **Use my OpenCode login** — if you already use OpenCode on this computer, pick a
     model from the dropdown (or leave **OpenCode default**) and click **Connect OpenCode**.
     **This path costs nothing per request** for free models; the list comes from your
     signed-in OpenCode account.
   - **Use an API key or local model** — OpenRouter, OpenAI, Anthropic or Gemini (key is
     stored encrypted with your OS credential storage), or Ollama / LM Studio / vLLM.
3. **Ask something** in plain language, e.g. “open the Downloads folder”. Wispx starts
   in **Dry run**: it plans the steps and shows what it would do, clicking nothing.
4. **See the plan** in the task panel. For Dry run nothing on your computer is touched.
5. **Go live when ready**: pick **Drive**, type a request, and confirm the warning.
   Wispx then controls your real mouse and keyboard; press **Esc twice** at any time to
   stop. Sending, deleting, paying and passwords still ask first.

Background and Guide modes run through the native Rust client bundled in the desktop
installer on Windows and Linux (the Electron app starts a local `wispx serve` brain on
loopback and connects the client to it). Push-to-talk microphone capture and the companion
overlay come next. The `desktop/README.md` explains the native build, packaging workflow
and local builds.

To publish installers, maintainers tag a version:

```bash
git tag desktop-v0.1.0
git push origin desktop-v0.1.0
```

or run **Actions → Desktop release → Run workflow** to build downloadable artifacts
without creating a release. Signing/notarization certificates can be added to the
repository later; until then installers are unsigned.

## Free setup: install OpenCode + Wispx together (no API key)

Wispx can run **completely free** — no OpenAI, Anthropic or OpenRouter key — by using
**OpenCode's free models** (model names ending in `-free`, for example
`opencode/deepseek-v4.1-flash-free`). OpenCode provides the free models; availability and
limits are set by OpenCode and can change over time.

### Step 1 — Install OpenCode

- **Windows 10/11 x64:** download OpenCode's standalone CLI zip:
  <https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-x64.zip>
  (ARM64: `opencode-windows-arm64.zip`). Extract `opencode.exe` into
  `%USERPROFILE%\.opencode\bin\` — create that folder if it does not exist. Wispx
  searches this folder automatically (or put the folder on your `PATH`). Check it in
  PowerShell:

  ```powershell
  New-Item -ItemType Directory -Force "$env:USERPROFILE\.opencode\bin" | Out-Null
  Expand-Archive "$env:USERPROFILE\Downloads\opencode-windows-x64.zip" -DestinationPath "$env:USERPROFILE\.opencode\bin" -Force
  & "$env:USERPROFILE\.opencode\bin\opencode.exe" --version
  ```

  If the zip extracts into a subfolder, move `opencode.exe` directly into
  `%USERPROFILE%\.opencode\bin\`.

- **macOS / Linux:**

  ```bash
  curl -fsSL https://opencode.ai/v2/install | bash
  opencode --version
  ```

  Homebrew on macOS: `brew install anomalyco/tap/opencode-v2`. Standalone binaries for
  macOS (Apple silicon / Intel) and Linux (x64 / arm64, glibc / musl) are linked at
  <https://opencode.ai/docs/>.

### Step 2 — Sign in to OpenCode

```bash
opencode auth login      # choose OpenCode Console (or a provider you already use)
opencode auth list       # should show a stored account
```

Wispx never reads OpenCode's credentials; it only asks OpenCode's own status command and
runs its CLI.

### Step 3 — Pick a free model

```bash
opencode models
```

On Windows PowerShell filter with `opencode models | Select-String free`; on macOS/Linux
use `opencode models | grep free`. Pick any name ending in `-free`, for example
`opencode/deepseek-v4.1-flash-free`, `opencode/mimo-v2.6-flash-free`,
`opencode/hy4-flash-free` or `opencode/nemotron-3.5-lightning-free`. Smoke-test your
choice:

```bash
opencode run -m opencode/deepseek-v4.1-flash-free "Reply with OK"
```

### Step 4 — Connect OpenCode to the Wispx desktop app

1. Install Wispx for your OS from [Releases](https://github.com/CiphersLab/Wispx/releases/latest).
2. Open Wispx and on the welcome screen choose **Use my OpenCode login**.
3. Pick a model from the **OpenCode model** dropdown — it lists the models available to
   your OpenCode login (from `opencode models`, free models grouped first), or leave it on
   **OpenCode default** — then click **Connect OpenCode**.
4. Ask a task such as `open the Downloads folder`. Wispx starts in **Dry run** and shows
   the planned commands in the task panel; nothing is clicked.
5. When ready, select **Drive**, enter the task and confirm. Press **Esc twice** to stop.
   Sending, deleting, paying and password fields still ask first.

**If Wispx says it cannot find OpenCode** (for example a custom install folder), add this
to `~/.config/wispx/config.toml` on macOS/Linux, or
`C:\Users\<you>\.config\wispx\config.toml` on Windows, or set the `WISPX_OPENCODE_BIN`
environment variable:

```toml
opencode_bin = "C:\\Users\\<you>\\.opencode\\bin\\opencode.exe"
```

### Step 5 — Optional: use OpenCode as an MCP host for Wispx

You can also let OpenCode's own agent call Wispx (observe the screen, run a task, stop)
by adding Wispx as a local MCP server in `~/.config/opencode/opencode.json`:

```json
{
  "mcp": {
    "servers": {
      "wispx": { "type": "local", "command": ["wispx", "mcp"] }
    }
  }
}
```

See [Use it from other agents (MCP)](#use-it-from-other-agents-mcp) for the tool list.
The `wispx` command is available when you install the Python brain from source
(`pip install -e .`, see [Quick start](#quick-start)); the desktop app bundles its own
copy for running tasks.

### Step 6 — Optional: on-device voice input (no key)

After **Connect OpenCode**, the desktop onboarding asks whether to download an on-device
speech model — **Parakeet v3** (about 670 MB, English + 24 European languages) or
**Whisper small** (about 250 MB, 99 languages) — or skip for now. Nothing is downloaded
unless you choose it. Voice input then needs no OpenAI key and the audio stays on your
computer; you can also set it up later from **Settings → Voice**.

From a terminal, the same flow is:

```bash
wispx setup                 # asks before linking OpenCode and before downloading a voice model
wispx setup --yes           # non-interactive: OpenCode planner + parakeet:v3
wispx setup --skip-voice    # link OpenCode only
wispx config set stt parakeet:v3   # switch the voice model later
wispx models --provider opencode   # list the models your OpenCode login can use
```

`wispx setup` updates `~/.config/wispx/config.toml` (`provider = "opencode:"`,
`decider = "local"` and, when chosen, `stt = "parakeet:v3"`), keeping your existing keys,
comments and tables. On-device speech needs the `local-stt` extra (installed by
`scripts/install.sh` on Python 3.12/3.13 and included in packaged desktop builds); no
Python packages are installed at runtime.

### Optional: same free model from the command line

```bash
wispx doctor   # OpenCode CLI line should say signed in
wispx run --dry-run --decider local \
  --provider opencode:opencode/deepseek-v4.1-flash-free \
  --text "open the Downloads folder"
```

### Troubleshooting the free setup

| Symptom | Fix |
| --- | --- |
| `OpenCode CLI not found` | Put `opencode.exe` in `%USERPROFILE%\.opencode\bin\` or set `opencode_bin` / `WISPX_OPENCODE_BIN` to its full path. On macOS/Linux confirm `which opencode` works. |
| `not signed in` | Run `opencode auth login`, then `opencode auth list`. |
| Model error / model not found | Run `opencode models` again and pick a current name ending in `-free` (free models change). |
| Task runs but nothing happens in Dry run | Expected — Dry run never clicks. Use **Drive** after confirming. |
| OpenCode window/URL error | Update OpenCode to the latest version (`opencode upgrade`). Tested with v2.0.27 and model `opencode-go/deepseek-v4.1-flash-fast`; `-free` variants use the same provider path. |
| Voice says `needs-runtime` | Install the `local-stt` extra (`pip install -e ".[local-stt]"` in a source checkout on Python 3.12/3.13), or use a packaged desktop build (it bundles the runtime). |
| On-device model download fails | Check the internet connection and rerun `wispx setup` or `wispx speech-model install parakeet:v3`; partial downloads are removed automatically. |

## Features

![Why Wispx: open source MIT, any model including Claude Code, Codex and OpenCode, Windows Linux and macOS, commands run as they stream, safety gate built in, you stay in control.](assets/wispx-feature-why.png)

- **Cross-platform desktop app.** An Electron + React + TypeScript shell for Windows,
  Linux and macOS with a tray icon, popover, global shortcut (`Ctrl+Shift+Space`, or
  `Cmd+Shift+Space` on macOS), mode switch and provider overview. It replaces the frozen
  macOS-only Swift app; wiring it to the brain over WebSocket is the current next step.

- **Any model.** One `vendor:model` spec picks the planner: OpenAI, Anthropic, Gemini,
  OpenRouter, DeepSeek, Vercel, Ollama, LM Studio, vLLM or any OpenAI-compatible server.
  Or use your **OpenCode** login (`opencode:<provider/model>`), your **Codex CLI**
  (`codex:<model>` / `chatgpt:<model>`), or an offline demo model.

- **OpenCode CLI provider, locked down.** `opencode:<provider/model>` runs
  `opencode run --standalone --format json` with a trimmed environment (no API keys), an
  empty working folder, and an injected lockdown config that denies every tool and
  disables MCP servers/plugins for that process. It streams command lines, passes
  screenshots with `--file`, and fails closed if OpenCode reports a tool event. Verified
  against OpenCode v2.0.27 on Windows. `opencode:` alone uses OpenCode's default model.

- **Continuous screen.** Change-gated, downscaled, timestamped screen frames with a ring
  buffer. Multi-display aware, with per-app private capture on supported clients.

- **Voice in, voice that can stay local.** Push to talk from the microphone or a WAV
  file, partial transcripts checked while you speak, optional local Whisper server
  (`--stt whisper-local`) and on-device speech models (`parakeet:v3`, `canary:180m-flash`,
  `whisper:small`, `whisper:turbo`).

- **Commands run as they stream.** The planner writes one command per line (`click`,
  `type`, `press`, `drag`, `scroll`, …) and each line is parsed, risk-checked and
  dispatched while the model is still writing the next one.

- **Fast decision model.** Bounded questions — is this speech for me, is the step done,
  is this action risky, is the plan stale — go to a typed decision backend: OpenAI
  Decisions, structured output from any provider, TypeSafe, NVIDIA Nemotron, or the
  offline `local` heuristic.

- **Instant commands without a model.** "Scroll down", "next tab", "zoom in", "press
  cmd+t", "click", "type hello", "open Safari", "again" run in about a millisecond with
  no model call, through the same safety gate and mode.

- **Four modes, one safety gate.** Dry run, Background, Drive and Guide; Esc twice stops
  everything; touching the mouse or keyboard pauses where the mode allows it.

- **MCP server and brain server.** `wispx mcp` lets Claude Code, Codex, OpenCode or
  Cursor observe the screen, start tasks and send commands through the same safety gate.
  `wispx serve` runs the planner, decision model and task list behind a local WebSocket.

- **Six clocks and replay.** Every action logs observation, transport, inference,
  dispatch, app response and feedback time to local JSONL. `wispx replay` prints the
  table; `wispx bench` measures capture and provider latency.

- **Out of your way.** Dry run unless asked otherwise; confirmations before sending,
  deleting, paying or entering credentials; password fields are never read; no telemetry.

## Quick start

Step-by-step setup for each provider — **OpenCode**, **Codex**, **Claude**, OpenAI,
OpenRouter, Gemini and local models — is in
[Run with your provider](#run-with-your-provider--step-by-step) below.

Requirements: Python 3.11+; Node 20+ for the Electron desktop app; Rust only for the
native Windows/Linux clients.

```bash
git clone https://github.com/CiphersLab/Wispx.git
cd Wispx

python -m venv .venv
.venv\Scripts\activate          # Windows;  source .venv/bin/activate on macOS/Linux
pip install -e ".[dev]"

wispx doctor                    # permissions, keys, local servers, CLI plans
```

Using OpenCode? `wispx setup` links it (no API key) and offers to download the on-device
voice model (see [Step 6](#step-6--optional-on-device-voice-input-no-key)).

Try the offline demo (no key, no network):

```bash
wispx run --provider fake:demo --decider local --text hi
```

Dry run on your real screen with a model key in the environment:

```bash
export OPENROUTER_API_KEY=...       # Windows PowerShell: $env:OPENROUTER_API_KEY="..."
wispx run --dry-run --text "search for Jev in the browser" \
  --provider openrouter:anthropic/claude-haiku-5.5 --decider openai:gpt-6-luna
```

When the dry run looks right, add `--live` and confirm. Esc twice stops everything.

Use your OpenCode login instead of an API key:

```bash
wispx doctor                                   # shows the OpenCode CLI line and sign-in state
wispx run --dry-run --provider opencode:opencode-go/deepseek-v4.1-flash-fast \
  --text "open the Downloads folder"
```

Talk instead of typing:

```bash
wispx run --voice --provider gemini:gemini-3.1-flash-lite
wispx run --voice-file hello.wav --provider gemini:gemini-3.1-flash-lite
wispx replay runs/                  # timing table of the last run
```

## Run with your provider — step by step

Every recipe has the same shape: sign in or set the key, ask `wispx doctor` what it sees
(it never prints key values), try a **dry run** first, then add `--live` when the plan
looks right. Adding `--decider local` keeps the safety judgments offline while you test a
new provider.

### OpenCode (uses your existing OpenCode login — no API key)

1. Install OpenCode and sign in:

   ```bash
   opencode auth login          # choose your provider or OpenCode Console
   opencode auth list           # shows stored credentials; Wispx never reads them itself
   opencode models              # list the models you can use
   ```

2. Check that Wispx can see and run it:

   ```bash
   wispx doctor
   # OpenCode CLI: OpenCode CLI at ...\opencode.cmd, signed in; use it with --provider opencode:<provider/model>
   ```

3. Dry run with a model from `opencode models` (on Windows, `opencode models | findstr opencode`):

   ```bash
   wispx run --dry-run --decider local \
     --provider opencode:opencode-go/deepseek-v4.1-flash-fast \
     --text "open the Downloads folder"
   ```

4. Go live when the dry run looks right:

   ```bash
   wispx run --live --decider local \
     --provider opencode:opencode-go/deepseek-v4.1-flash-fast \
     --text "open the Downloads folder"
   ```

Notes: `--provider opencode:` with no model uses OpenCode's own default model. Wispx runs
the CLI for each planning turn with all OpenCode tools denied, MCP servers/plugins off,
no API keys in the child environment, and screenshots attached via `--file`; any tool
event fails the step. If Wispx cannot find the binary, set
`opencode_bin = "C:\\path\\to\\opencode.cmd"` in `~/.config/wispx/config.toml` or export
`WISPX_OPENCODE_BIN`. Works on Windows, Linux and macOS.

### Codex CLI (ChatGPT plan — no API key)

1. Install the Codex CLI, sign in, and confirm the status command:

   ```bash
   codex login                  # Sign in with ChatGPT
   codex login status           # reports ChatGPT / API key / not logged in
   ```

2. Check Wispx:

   ```bash
   wispx doctor
   # ChatGPT plan: Codex CLI at /usr/local/bin/codex, signed in with ChatGPT; use it with --provider chatgpt:
   ```

3. Dry run, then live:

   ```bash
   wispx run --dry-run --decider local --provider codex: --text "open the Downloads folder"
   wispx run --live    --decider local --provider codex: --text "open the Downloads folder"
   ```

`--provider codex:<model>` or `--provider chatgpt:<model>` picks a specific Codex model;
without one it uses Codex's default. Like the OpenCode provider, Codex runs locked down
(read-only, no shell/apps/MCP, one command-output tool) and every line still passes the
safety gate. On Windows, Wispx finds native `codex.exe` installs and npm `codex.cmd`
shims (`%APPDATA%\npm`, `%LOCALAPPDATA%\Programs\codex`, or `PATH`) and runs `.cmd`
shims through `cmd.exe` with a trimmed environment. The same Codex sign-in works on
Windows, macOS and Linux.

### Claude (Anthropic)

Anthropic models work today with an **Anthropic API key**:

1. Create a key in the Anthropic Console and export it:

   ```bash
   export ANTHROPIC_API_KEY=sk-ant-...      # PowerShell: $env:ANTHROPIC_API_KEY="sk-ant-..."
   ```

2. Confirm Wispx sees the key (name only, never the value):

   ```bash
   wispx doctor
   ```

3. Dry run, then live (`claude:<model>` is an alias for `anthropic:<model>`):

   ```bash
   wispx run --dry-run --decider local \
     --provider anthropic:claude-haiku-5-5 --text "open the Downloads folder"
   ```

Using another variable name: `--key-env anthropic=MY_CLAUDE_KEY`.

**Claude Code CLI subscription:** a `claude-code:` provider is **planned but not built
yet**. It needs verification against an installed `claude` CLI, and Anthropic's terms
restrict routing Claude plans through other apps; Anthropic's own API (`anthropic:`) is
the supported path for now. See [Claude Code](#claude-code).

### OpenAI (API key)

```bash
export OPENAI_API_KEY=sk-...      # PowerShell: $env:OPENAI_API_KEY="sk-..."
wispx doctor                      # lists the OpenAI key as available (name only, never the value)
wispx run --dry-run --provider openai:gpt-6-luna --decider local --text "open the Downloads folder"
```

`openai:gpt-6-luna` also works as the fast decision model (`--decider openai:gpt-6-luna`)
when `OPENAI_API_KEY` is set; without it Wispx falls back to the offline `local` decider.

### OpenRouter (one key, many models)

```bash
export OPENROUTER_API_KEY=sk-or-...
wispx models --provider openrouter --vision    # list vision-capable models
wispx run --dry-run --decider local \
  --provider openrouter:anthropic/claude-haiku-5.5 --text "open the Downloads folder"
```

### Google Gemini

```bash
export GEMINI_API_KEY=...         # GOOGLE_API_KEY works too
wispx run --dry-run --provider gemini:gemini-3.1-flash-lite --decider local --text "open the Downloads folder"
```

### DeepSeek and other hosted APIs

```bash
export DEEPSEEK_API_KEY=...
wispx run --dry-run --provider deepseek:deepseek-flash --decider local --text "open the Downloads folder"
```

`deepseek:asr` is also available for speech-to-text (`--stt deepseek:asr`). Vercel AI
Gateway uses `AI_GATEWAY_API_KEY` with `vercel:<model>`.

### Local models (no key, nothing leaves your machine)

- **Ollama**

  ```bash
  ollama serve
  ollama pull qwen3-vl:8b
  wispx doctor                                       # shows Ollama running
  wispx run --dry-run --provider ollama:qwen3-vl:8b --decider local --text "open the Downloads folder"
  ```

- **LM Studio** — start its local server (default `http://localhost:1234/v1`) and use
  `--provider lmstudio:<model>`.

- **vLLM** or any OpenAI-compatible server — start it on `http://localhost:8000/v1` and
  use `--provider vllm:<model>` (or `--provider openai-compatible:<model>`). Different
  port or host: set `WISPX_VLLM_BASE_URL=http://127.0.0.1:PORT/v1`, likewise
  `WISPX_OLLAMA_BASE_URL`, `WISPX_LMSTUDIO_BASE_URL` or
  `WISPX_OPENAI_COMPATIBLE_BASE_URL`.

- **Use a local model as the decision model too:** `--decider structured:vllm:<model>`.

For any provider, a useful check is sending one tiny request:
`wispx doctor --ping --ping-spec <provider:model>` (this may incur provider charges).

## Desktop app (Electron + React + TypeScript)

```bash
cd desktop
npm install
npm run dev        # development window
npm run typecheck  # TypeScript
npm run build      # bundles main, preload and renderer into out/
npm run dist       # installers via electron-builder (NSIS / DMG / AppImage+deb)
```

What works today:

- Onboarding that needs no terminal: **Try the free demo**, **Use my OpenCode login**
  (optional model), or **API key / local model** setup. API keys are encrypted with
  Electron `safeStorage` (OS credential storage) in the main process and only passed to
  the bundled brain as an environment variable; they are never shown again or written to
  logs. Provider and model preferences live in the app's user-data folder.
- After **Connect OpenCode**, onboarding offers an optional on-device voice model
  (Parakeet v3 or Whisper small; downloads with live progress and saves `stt` in the user
  config). Voice input then needs no OpenAI key and audio stays on the computer.
- A tray app with frameless popover, single-instance lock, global shortcut
  (`Ctrl+Shift+Space`, or `Cmd+Shift+Space` on macOS) and a branded UI.
- Real task runs: the main process starts the bundled standalone Python brain
  (`resources/brain/wispx(.exe)`, built with PyInstaller) via `wispx run`, streams its
  plan/result lines into the task panel, and supports **Stop**. **Dry run** never posts
  input; **Drive** runs live only after an explicit confirmation dialog. **Background**
  and **Guide** start a local `wispx serve` brain and launch the bundled native Rust
  client (`resources/native/wispx-windows.exe` or `wispx-linux`) against it; the modes
  stay disabled if that binary is not in the build.
- Packaging via electron-builder: NSIS on Windows, DMG on macOS, AppImage + deb on Linux.
  `desktop/README.md` has the bundle and release instructions.

Next steps: push-to-talk voice capture, the companion overlay, and the permission
onboarding flow. The frozen Swift app in `app/` remains the reference for UX and edge
cases. Installers are unsigned until release signing keys/certificates are configured.

## Command line

Run `wispx doctor` first. On macOS it reports Screen Recording, Accessibility, Input
Monitoring and Microphone; on Windows it reports capture, input elevation and the
microphone extra. It never prints key values, only names and presence.

### Voice that stays on your machine

`--stt whisper-local` turns speech into text on a Whisper server bound to loopback
(`127.0.0.1` or `::1`). Wispx refuses redirects, ignores proxies for that call, and sends
no key. The text of your request still goes to the model you picked. Live mode is refused
while this is on because Live streams the microphone to its model.

```bash
git clone --depth 1 --branch v1.9.5 https://github.com/ggml-org/whisper.cpp
cmake -S whisper.cpp -B whisper.cpp/build -DCMAKE_BUILD_TYPE=Release -DWHISPER_BUILD_SERVER=ON -DWHISPER_SDL2=OFF -DWHISPER_CURL=OFF
cmake --build whisper.cpp/build -j 8 --target whisper-server
curl -L --fail -o whisper.cpp/models/ggml-base.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.bin
shasum -a 256 whisper.cpp/models/ggml-base.bin   # 60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe
whisper.cpp/build/bin/whisper-server --host 127.0.0.1 --port 8178 \
  --inference-path /v1/audio/transcriptions -l auto -m whisper.cpp/models/ggml-base.bin
wispx doctor --stt whisper-local
```

Use a multilingual model (not `.en`) for languages other than English, and `-l auto`
(server default is English). Another port:
`WISPX_WHISPER_LOCAL_BASE_URL=http://127.0.0.1:PORT/v1`.

On-device speech models installed by `wispx speech-model install <model>` (or by
`wispx setup` / desktop onboarding, which offer Parakeet v3 and Whisper small):

| Model | Download | Notes |
| --- | --- | --- |
| `parakeet:v3` | 670 MB | recommended, 25 European languages |
| `canary:180m-flash` | 580 MB | English, French, German or Spanish, selected with `stt_language` |
| `whisper:small` | 250 MB | 99 languages, weaker on single words |
| `whisper:turbo` | 1.1 GB | 99 languages, slower on Intel Macs |

```bash
wispx speech-model install parakeet:v3
wispx serve --stt parakeet:v3
wispx config set stt parakeet:v3   # make it the default voice model
wispx speech-model remove parakeet:v3
```

Speech language: `--stt-language es` (ISO 639-1; `fr`, `de`, `pt-BR`, `ar`, `zh`, `ja`, …
or set `stt_language = "fr"` in `~/.config/wispx/config.toml`).

### Per-app notes

Notes are extra instructions for one app only. They are sent only while that app is the
target or in front, never for other apps, and never turn confirmations off. Up to 10
apps, 5 notes each, stored in `~/.wispx/app-notes.json`. Set `app_notes = false` to
disable them.

```bash
wispx notes add Mail "Sign emails with 'Best, Sam'"
wispx notes
wispx notes remove Mail
wispx notes clear
```

## Providers and models

| Provider string | Uses |
| --- | --- |
| `openai:<model>` | OpenAI Responses API, streamed |
| `anthropic:<model>` / `claude:<model>` | Anthropic Messages API (API key) |
| `gemini:<model>` | Google Gemini, streamed |
| `openrouter:<model>` | Any model on OpenRouter |
| `deepseek:<model>` | DeepSeek Chat Completions |
| `vercel:<model>` | Vercel AI Gateway |
| `ollama:<model>`, `lmstudio:<model>`, `vllm:<model>`, `openai-compatible:<model>` | Local or self-hosted servers |
| `codex:<model>` / `chatgpt:<model>` | Your Codex CLI (ChatGPT plan), locked down |
| `opencode:<provider/model>` | Your OpenCode CLI and signed-in providers, locked down; `opencode:` uses its default model |
| `claude-code:<model>` | Claude Code CLI plan — planned; not built yet |
| `fake:demo` | Offline scripted model for demos and tests |
| `openai-realtime:<model>`, `gemini-live:<model>`, `gemini-computer-use:<model>` | Realtime / computer-use models |

Keys are read from environment variables at call time and are never stored in config:
`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` / `GOOGLE_API_KEY`,
`OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY`, `AI_GATEWAY_API_KEY`, … Use another variable
name with `--key-env anthropic=MY_CLAUDE_KEY`. See `.env.example`.

Decision models (`--decider`):

| Spec | Uses |
| --- | --- |
| `local` | Offline heuristics (fallback when no key is set) |
| `structured:<provider string>` | JSON answers from any provider above |
| `openai:gpt-6-luna` | OpenAI Decisions API |
| `jev` / `jev:openrouter:typesafe/jev-1.14` | TypeSafe (direct or through OpenRouter) |
| `nemotron` | NVIDIA Nemotron on your own vLLM/SGLang server, text only |
| `opencode:<model>` | Works through the OpenCode provider as a structured answerer when its output is plain text |

### OpenCode CLI in detail

- **Discovery:** `opencode_bin` config or `WISPX_OPENCODE_BIN` (must be absolute and
  trusted), else usual install folders, else absolute `PATH` folders. A cloned repo's
  `wispx.toml` may not set `opencode_bin`.
- **Isolation:** trimmed environment (no provider keys), empty working folder,
  `OPENCODE_CONFIG_PROJECT_DISABLE=1`, and `OPENCODE_CONFIG_CONTENT` replaces the user's
  config for that process: `permissions: * → deny`, `policies: tool.use → deny`, updates
  and sharing off, and a private `wispx-planner` agent carrying the system prompt.
- **Fail closed:** any tool event or error event stops the step with `ProviderError`; a
  non-zero exit reports a redacted stderr tail; timeouts stop the child process.
- **Images:** every screen frame is written to a temp JPEG and attached with `--file`,
  then deleted after the turn.
- **No credential access:** Wispx only runs the CLI the user already signed in with; it
  never reads or prints OpenCode's credentials or raw output.

### Claude Code

Anthropic API access works today with `anthropic:<model>` (or the `claude:<model>` alias
using `ANTHROPIC_API_KEY`). A subscription-plan Claude Code CLI provider (`claude-code:`)
is planned but not built: it needs verification against the installed CLI, and
Anthropic's terms restrict routing Claude plans through third-party apps, so this will be
opt-in and clearly labelled if added.

## Live mode (preview)

Live mode keeps one realtime multimodal model connected: it hears you continuously, sees
the screen as it changes (about one frame per second while you talk, fewer when idle)
and acts through tool calls while you are still speaking.

- **Tools:** `act` runs command lines; `find` resolves a described target from the
  target app's accessibility tree first and falls back to a grounding model; `check`
  asks the decision model whether something is done; `say` shows text; `task` hands
  longer multi-step work to the regular planner.
- **Same safety:** every action passes the same gate — confirmations for send, delete,
  payment and credentials, Dry run/Background/Drive modes, Esc twice. Raw coordinates are
  accepted only near something `find` returned.
- **Privacy:** Live streams voice and screen to the Live model while on. Private mode
  captures and reads only the chosen app, masks the rest, and never reads password field
  values.
- **Providers:** `live_provider` in `wispx.toml`: `gemini-live:<model>` (default) or
  `openai-realtime:<model>`; `qwen:<model>` (Qwen Omni realtime) is experimental and
  untested; `fake:fixture` runs offline for tests.
- **Try it:** turn on **Live** in the desktop app, or headless:
  `app/build/wispx-client connect --target-app FixtureApp --mode background --live`.
  `wispx bench live` compares Live mode with the planner loop on `FixtureApp`.

## Use it from other agents (MCP)

`wispx mcp` serves the Model Context Protocol over stdio. For HTTP, set
`WISPX_MCP_TOKEN` to a random secret and start `wispx mcp --http 127.0.0.1:8766`; send
`Authorization: Bearer <token>` on every request to `http://127.0.0.1:8766/mcp`. Put
provider keys in the environment the server starts in.

**Claude Code**

```bash
claude mcp add wispx -- wispx mcp
```

**Codex** (`~/.codex/config.toml`)

```toml
[mcp_servers.wispx]
command = "wispx"
args = ["mcp"]
```

**OpenCode** (`~/.config/opencode/opencode.json`)

```json
{
  "mcp": {
    "servers": {
      "wispx": { "type": "local", "command": ["wispx", "mcp"] }
    }
  }
}
```

**Cursor** (`.cursor/mcp.json`)

```json
{ "mcpServers": { "wispx": { "command": "wispx", "args": ["mcp"] } } }
```

| Tool | What it does |
| --- | --- |
| `wispx_observe` | Latest screen frame plus label, mode and tasks |
| `wispx_run_task` | Start a task (`text`, `mode`, optional `provider` and `decider`); returns a task id |
| `wispx_task_status`, `wispx_tasks` | Follow one task or list them |
| `wispx_act` | Send command lines, validated and passed through the safety gate |
| `wispx_decide` | Ask the decision model typed questions about the current frame |
| `wispx_point` | Hand one mouse step to the optional pointer lane |
| `wispx_stop` | Stop the planner and cancel pending commands |
| `wispx_set_mode` | Switch between `dry-run`, `background`, `drive` and `guide` while idle |

Run `wispx serve` with a client connected and the MCP server drives it through the same
brain. With no client connected, it captures the screen itself and runs in dry-run only.

## How it works

![Wispx architecture: screen stream and voice feed a planner model; a fast decision model answers quick judgments; each command line passes a safety gate and goes to the OS executor, and fresh frames flow back.](assets/wispx-feature-how-it-works.png)

```
Screen stream ─┐
               ├─▶ Planner model (one command per line) ─▶ Safety gate ─▶ Executor (OS client)
Voice / text ──┘          ▲ fast yes/no judgments go to the decision model
```

- Commands run line by line as the model streams them.
- Sending, deleting, paying and entering credentials ask first; Esc twice stops everything.
- Password fields are never read or sent.
- Everything the brain says to every client goes over one documented WebSocket protocol
  (`protocol/wispx-protocol.v1.json`, kept compatible with the upstream protocol).

**Why it feels fast:** continuous change-gated screen frames instead of screenshot
turns; line-by-line dispatch so the first click runs while the second line is still being
written; quick judgments on a small decision model; risk checks that overlap with
streaming. `wispx bench` and `wispx bench live` measure your own capture and provider
latency locally.

## Four modes, one safety gate

![Wispx modes: Dry run plans and posts nothing; Background acts in the target app while your pointer stays put; Drive uses your real mouse and keyboard; Guide explains, points and draws but never clicks or types.](assets/wispx-feature-modes.png)

| Mode | What it does | Your pointer | When you touch mouse/keyboard |
| --- | --- | --- | --- |
| **Dry run** | Plans the input and shows where it would act. Posts nothing. | untouched | current command stops |
| **Background** (default) | Acts in the target app through accessibility, or sends input only to that app. | never moves | nothing — keep working elsewhere |
| **Drive** | Uses the real mouse and keyboard. Needs "Allow Drive mode" consent. | moves | you take over; held keys/buttons released |
| **Guide** | Answers "how do I…?", points, labels, circles, highlights or draws arrows. Never acts. | never moves | nothing |

The companion shows what Wispx is doing at a glance: Idle, Listening, Thinking, Working,
Paused, Error and Done. In every mode, **Esc twice** within a second stops everything.

## Safety

- **Background by default in the app.** The command line stays dry-run unless you pass
  `--live` and confirm. Dry run posts nothing; Drive requires explicit consent.
- **Asks before what you cannot undo.** Sending a message or email, deleting, purchases
  and payments, and entering credentials ask first. Everything else runs without a prompt.
  Settings can turn confirmations off entirely; deny rules stay.
- **Your input wins.** In Drive and Dry run, moving the mouse or typing stops the agent.
  In Background you can keep working elsewhere; Esc twice still stops it.
- **Passwords stay out.** Secure and password fields are never read, listed or sent.
- **MCP stays local.** HTTP binds to `127.0.0.1` and requires a bearer token. Anyone with
  the token can use the same brain and see screen images — share only with trusted clients.
- **No telemetry.** Timing logs stay on your machine under `runs/`. Frames go only to the
  providers you choose; use a local model if nothing should leave the machine.

## What leaves your computer

While Wispx runs, it streams your screen to the model you pick. The first time, one
screen says so before any frame is sent, and while connected the app indicators show
where data goes ("Screen → OpenAI", "Shared with OpenAI when you ask").

| What | Whole screen (default) | Private mode (one app) |
| --- | --- | --- |
| Screen frames | Every window on the display you use | That app's windows only, the rest black |
| Voice | While you hold the talk shortcut, or always while Live is on | Same |
| Accessibility text | The app being acted on; never password fields | That app only; never password fields |

| Who gets it | What | How often |
| --- | --- | --- |
| Your planner provider (OpenRouter, OpenAI, Anthropic, Gemini, DeepSeek, …) | Newest frame, task, accessibility text, your notes for the app in use | Once per planning turn |
| Your CLI plan (OpenCode, Codex) | Prompt, attached screen images, system prompt through the local CLI; the CLI forwards them to its configured model provider | Once per planning turn |
| Live model (Google by default, or OpenAI) | Voice and screen | About one frame a second while Live is on |
| Your local model | Everything stays on your machine | — |

Keys are read from the environment by the CLI brain, and in the desktop app will be kept
out of renderer/window code. They are never written to logs, and provider errors that
echo a key are scrubbed before display.

## Command grammar

```
move X Y            click X Y [left|right|middle] [xN]     double X Y
drag X1 Y1 X2 Y2    scroll X Y DX DY                        type "text"
press KEY[+KEY]     hold KEY | release KEY                  wait MS
hold mouse [left|right|middle] | release mouse
inspect X Y W H     say "short spoken reply"                done "summary"
task add "..." | task activate ID | task done ID | note "..."
point "Click the \"Apply\" button"   (pointer lane, when configured)
press #N            type #N "text"      focus #N             (accessibility element N)
open "Safari"       open "Downloads"                        (open an app or a folder)
open "https://example.com"   open "mailto:hello@example.com"  (web page or mail draft)
point X Y ["label"] | point #N ["label"]                    (Guide mode: show, never act)
circle X Y R        arrow X1 Y1 X2 Y2   highlight X Y W H    clear   (overlay ink)
```

**Instant commands** skip the model and run through the same gate and mode:

| Say or type | Runs |
| --- | --- |
| scroll up / down [N], scroll down a bit | `scroll` at the pointer or screen centre |
| next tab, previous tab | `press control+tab`, `press control+shift+tab` |
| zoom in, zoom out | `press cmd+=`, `press cmd+-` |
| press cmd+t, press return | `press ...` |
| click, double click, right click | at the pointer when you release the talk shortcut |
| type hello, type "see you at 5, ok" | `type "..."` |
| open Safari, open the Downloads folder | `open "..."` |
| open example.com, open github.com/trending | opens in the default browser |
| open mailto:hello@example.com?subject=Hi&body=… | starts a mail draft (`subject` and `body` only) |
| again, a little more | repeats the last scroll (or half) within 15 seconds |

Coordinates are screenshot pixels; the executor maps them to screen points. With a
target app, each turn lists that app's accessibility elements as `#N` so the model can
act by element number instead of guessing pixels. The app re-checks the element before
acting and refuses if it changed.

## Why Wispx

Wispx is an open-source alternative to OpenAI Skydive that is not tied to one vendor or
one operating system.

|  | Wispx | OpenAI Skydive | HeyClicky |
| --- | --- | --- | --- |
| Open source | Yes, MIT | No | No (an old MIT snapshot exists) |
| Models | Any: OpenAI, Anthropic, Gemini, OpenRouter, local, Codex, OpenCode | OpenAI only | Chosen by the vendor |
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

## Development

```bash
# Brain
python -m pytest -q

# Desktop shell
cd desktop && npm install && npm run typecheck && npm run build

# Bundle the Python brain and build a local installer (from the repo root)
.venv/Scripts/python -m PyInstaller --noconfirm --clean --onefile --name wispx \
  --distpath desktop/brain --collect-submodules wispx scripts/bundle_entry.py
cd desktop && npx electron-builder --publish never   # installers in desktop/release/

# Rust clients (needs Rust + the pinned toolchain)
cargo test --manifest-path clients/Cargo.toml --locked
```

- `tests/test_opencode_provider.py` covers the OpenCode provider against a stub CLI;
  `wispx doctor` reports the local OpenCode install.
- `scripts/brand/generate_brand.py` regenerates the logo and app icons;
  `scripts/brand/generate_readme_art.py` regenerates the README artwork.
- On Windows, the MSI packaging tests require PowerShell script execution to be allowed
  (`Set-ExecutionPolicy -Scope Process Bypass`).

## FAQ

**Do I need an API key?** Not to try it: `fake:demo` runs offline, local models need no
key, and `opencode:` uses your existing OpenCode login. For real API work, OpenRouter is
one key for most models; OpenAI, Anthropic and Gemini keys work directly.

**Do I need an OpenAI key for voice input?** No. `wispx setup` (and the desktop
onboarding) offers an on-device speech model — Parakeet v3 or Whisper small — with no key;
the audio stays on your computer. The default `openai:gpt-4o-mini-transcribe` voice
backend is only one option and can be changed with `wispx config set stt ...`.

**Where do keys go?** The CLI reads them from environment variables. They are never
written to config files; provider errors that echo a key are scrubbed before display.

**What leaves my computer?** Your screen frames, voice while talking or in Live, and
target-app accessibility text go to the provider you chose. Local models and
`whisper-local` keep those on your machine. There is no telemetry.

**Can another agent use Wispx?** Yes — add `wispx mcp` as a local MCP server in Claude
Code, Codex, OpenCode or Cursor. See [Use it from other agents](#use-it-from-other-agents-mcp).

## License and credits

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Ciphers Lab, Freefall contributors and
Wispx contributors. Fork changes and upstream credits (including the Windows key mapping
from aievolutionpl/Voice-control-agent, NVIDIA Parakeet/Canary speech models under
CC BY 4.0, OpenAI Whisper and ONNX conversions) are listed in [NOTICE](NOTICE).

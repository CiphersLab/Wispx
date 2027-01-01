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

The desktop app is a **chat-first assistant** that can really use your computer: a tray
popover and a full chat window, **Pause / Resume / Stop**, an in-application **Approve
once / Skip** prompt for sensitive actions, **saved routines and built-in templates**, an
**AI task designer** that turns a described task into a testable routine, **scheduling**
with repeating runs and start-on-login, **sharing and a community catalog**, and
**System / Light / Dark** themes.

<p align="center">
  <img src="assets/wispx-app-onboarding.png" alt="Wispx desktop app onboarding: Try the free demo or use your OpenCode login with free models" width="300">
  &nbsp;&nbsp;
  <img src="assets/wispx-app-electron.png" alt="Wispx desktop app popover running a live Drive task with Pause and Stop" width="300">
</p>

## Screenshots

| Chat with Pause / Stop and in-app approval | AI task designer with a testable draft |
| --- | --- |
| <img src="assets/wispx-app-chat.png" width="480" alt="Wispx full chat window: a Drive run asking Approve once or Skip before pressing return"> | <img src="assets/wispx-app-designer.png" width="480" alt="Wispx Create with AI: the designer asks questions, then shows an editable draft task with Test as demo, Save and Save & schedule"> |
| **Template library** | **Scheduled tasks** |
| <img src="assets/wispx-app-templates.png" width="480" alt="Wispx template library with ready-made tasks for X, LinkedIn, Instagram, email, search and more"> | <img src="assets/wispx-app-scheduled.png" width="480" alt="Wispx scheduled tasks with repeat badges, next run time, Run now, edit and delete"> |
| **Dark theme** | **Light theme** |
| <img src="assets/wispx-app-theme-dark.png" width="480" alt="Wispx chat in dark mode with a live Drive run"> | <img src="assets/wispx-app-theme-light.png" width="480" alt="Wispx chat in light mode with a live Drive run"> |
| **Paused run** | **Dry run result** |
| <img src="assets/wispx-app-paused.png" width="480" alt="Wispx paused run in light mode with Resume and Stop"> | <img src="assets/wispx-app-dryrun.png" width="480" alt="Wispx dry run result clearly saying nothing was clicked or typed"> |
| **Community routines** | **Share and import** |
| <img src="assets/wispx-app-community.png" width="480" alt="Wispx community routines browser"> | <img src="assets/wispx-app-share.png" width="480" alt="Wispx share a routine screen with copy share text, save to file and publish to community"> |

<sub>Screenshots are rendered from the real desktop UI by `npm run shots` in `desktop/`
(fixture data, both themes).</sub>

<p align="center"><sub><b>Videos</b> (real screen recordings, neural voiceover + captions): 2:03 setup with free OpenCode models · 6:13 full tutorial with your paid OpenCode plan</sub></p>

**Tutorial: set up Wispx with free OpenCode models** — 2:03 · voiceover + captions

▶ [videos/wispx-setup-free-opencode.mp4](videos/wispx-setup-free-opencode.mp4)

Download Wispx from GitHub Releases, sign in to OpenCode in Windows Terminal (`opencode auth login`, `opencode models`), connect a free model (`opencode/deepseek-v4.1-flash-free`) in the welcome screen, and try a first Dry run with the built-in offline demo.

**Full tutorial: real tasks with your paid OpenCode plan** — 6:13 · voiceover + captions

▶ [videos/wispx-tutorial-opencode-paid.mp4](videos/wispx-tutorial-opencode-paid.mp4)

Connect `opencode-go/deepseek-v4.1-flash`, then watch a real Drive run: Word writes and saves `Wispx-demo-draft.docx` on the Desktop and Gmail emails it to info@cipherslab.com with the file attached — every sensitive step clicked as **Approve once** on the app's card. Then: Save as routine and Templates, Create with AI + a weekly schedule, Share and the Community catalog, Settings and the dark theme. Long model waits are time-lapsed and the narration says so.

<sub>Both MP4s are in <a href="videos/">videos/</a>.</sub>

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
| Desktop app (`desktop/`) | Electron + React + TypeScript chat app: onboarding and provider setup, popover + full chat window, Drive (default) / Dry run with Pause / Resume / Stop and in-app Approve once / Skip, routines, AI task designer, templates, scheduling, sharing + community browser, System / Light / Dark themes, and start-on-login. Runs the bundled Python brain; Background and Guide use the bundled native Rust client (`wispx-windows` / `wispx-linux`; not bundled on macOS yet) against a local brain. Voice capture and the companion overlay come next |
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
> `APPLE_TEAM_ID`). Current preview builds support **Drive** (the default; live control
> after an explicit "Run live" confirmation) and **Dry run** using the bundled Python
> brain, plus chat, routines, templates, the AI task designer, scheduling, sharing,
> community browsing and light/dark themes. **Background / Guide** run through the bundled
> native Rust client (`wispx-windows` on Windows, `wispx-linux` on Linux).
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
3. **Ask something** in plain language, e.g. “open the Downloads folder”. **Drive** is
   selected by default: pressing send asks **“Run live on your computer?”** — click **Run
   live** and Wispx controls your real mouse and keyboard. Pick **Dry run** first if you
   only want to see the plan (nothing is clicked or typed, and the result says so).
4. **Stay in control while it runs**: the chat card shows **Pause** / **Resume** and
   **Stop**, and **Esc twice** always stops everything. When the safety gate wants to type
   text, post, send or delete, the card asks **Approve once** or **Skip** with the exact
   action and reason.
5. **See the result as chat**: your request appears as a bubble, Wispx replies with the run
   steps and outcome, and **✓ Worked / ✗ Something was wrong** lets you send a correction
   that continues from the current screen. Use the popover or open the **full chat window**
   (pin the popover if you don't want it to hide when you click outside).
6. **Save and reuse**: **Save as routine** on a request, start from **Templates**, or let
   **Create with AI** design one for you — then **Test as demo** (Dry run) before saving,
   scheduling, or running it live. Routines can be scheduled for a date/time with repeats
   and Wispx starts with Windows/macOS login by default so they run. Share routines as text
   or files, or browse/publish in **Community**.

Background and Guide modes run through the native Rust client bundled in the desktop
installer on Windows and Linux (the Electron app starts a local `wispx serve` brain on
loopback and connects the client to it; Pause/Resume and in-app approvals are for the
Drive/Dry run path). Push-to-talk microphone capture and the companion overlay come next.
The `desktop/README.md` explains the native build, packaging workflow and local builds.

To publish installers, maintainers tag a version:

```bash
git tag desktop-v0.1.3
git push origin desktop-v0.1.3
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
4. Ask a task such as `open the Downloads folder`. **Drive** is selected by default: press
   send and confirm **Run live** in the card. Wispx then controls your mouse and keyboard;
   **Pause / Resume / Stop** are on the running card and **Esc twice** always stops it.
   Pick **Dry run** instead to only see the plan — nothing is clicked or typed.
5. Sensitive actions (typing, posting, sending, deleting, paying) appear as **Approve
   once / Skip** cards in chat; password fields are never read. Save useful tasks with
   **Save as routine**, start from **Templates**, or let **Create with AI** design and test
   one as a demo before running it live.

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

- **Chat-first cross-platform desktop app.** Electron + React + TypeScript for Windows,
  Linux and macOS: tray popover and a resizable **full chat window** that stay in sync, a
  global shortcut (`Ctrl+Shift+Space`, or `Cmd+Shift+Space` on macOS), saved chat history,
  a **pin** toggle (also stays open while a run or confirmation is active) and **System /
  Light / Dark** themes with a quick sun/moon toggle.

- **Pause, Resume and Stop that really stop.** While a run is active the card offers
  **Pause / Resume** and **Stop**. Pause releases any held keys/buttons and holds before
  the next model turn or command (paused time doesn't count toward the run limit). Stop
  ends the run gracefully and falls back to killing the whole process tree, so no orphaned
  brain or CLI keeps acting.

- **Approve once / Skip in the app.** When the safety gate wants confirmation (typing,
  posting, sending, deleting, closing), the chat card shows the exact command and reason
  with **Approve once** / **Skip** — no terminal needed. Scheduled runs answer these
  automatically: denied by default, or allowed for a schedule that explicitly opts in
  ("Run without confirmation prompts"); quit/close shortcuts are never auto-approved.

- **Routines and templates.** Save any request with **Save as routine**; run it from the
  Routines tab, a `/run <name>` message, or the command line. Nine built-in **templates**
  cover social posts (X, LinkedIn, Facebook, Instagram), drafting email, summarizing
  unread mail, site search, documents and Downloads; use them as-is, fill in fields, edit
  the task and save. Routines are stored locally in `~/.wispx/routines.json`.

- **AI task designer (`Create with AI`).** Describe a task conversationally (for example
  “open Chrome in my Work profile, ask ChatGPT for a coffee-shop image, download it and
  publish it on Pinterest with caption and hashtags”). The designer knows what Wispx can
  and cannot do, sees local facts such as installed browsers and Chrome/Edge profile
  names, asks only the missing questions, and returns an editable **draft task** with
  fields. Test it as a demo (Dry run) before saving, scheduling or running it live.

- **Scheduling, start on login and a scheduler panel.** Schedule a routine for a date and
  time, repeating **Once / Daily / Weekdays / Weekly**. Scheduled runs appear in chat
  with a *Scheduled* tag, are skipped (with a note) when Wispx is busy, run once on next
  launch if missed by one hour, and support the unattended confirmation policy above.
  **Start Wispx when I sign in** is on by default (toggle in Settings) so schedules run
  while the app sits in the tray; timers re-check after system sleep.

- **Sharing and a community catalog.** Copy a routine's share text or save a
  `.wispx.json` file; importing shows a preview and warning first, ignores any schedule
  or unknown fields, and never overwrites silently. **Community** browses a GitHub-hosted
  catalog (`community/routines/index.json`) with **Use / edit** and **Run now**, and
  **Publish to community** copies the JSON and opens a GitHub pull-request flow.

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

- **Four modes, one safety gate.** Drive (the desktop default), Dry run, Background and
  Guide; Esc twice stops everything; Pause/Resume and Stop work from the app; touching
  the mouse or keyboard pauses where the mode allows it.

- **MCP server and brain server.** `wispx mcp` lets Claude Code, Codex, OpenCode or
  Cursor observe the screen, start tasks and send commands through the same safety gate.
  `wispx serve` runs the planner, decision model and task list behind a local WebSocket.

- **Six clocks and replay.** Every action logs observation, transport, inference,
  dispatch, app response and feedback time to local JSONL. `wispx replay` prints the
  table; `wispx bench` measures capture and provider latency.

- **Out of your way.** Drive asks once per live run, Dry run never clicks or types;
  confirmations before sending, deleting, paying or entering credentials (answered in the
  chat card); password fields are never read; no telemetry. On Windows, npm `.cmd` shims
  and nvm-windows proxy shims are resolved to the real OpenCode/Codex executable, so
  installs under paths with spaces work.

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
npm run shots      # renders README screenshots into ../assets (needs npm run build first)
npm run dist       # installers via electron-builder (NSIS / DMG / AppImage+deb)
```

Renderer layout (`desktop/src/renderer/src/`): `views/` (`chat/`, `routines/` —
Designer, Templates, Schedules, Share, RoutinesView — `settings/`, `onboarding/`),
`state/` hooks (`useWispx`, `useRunner`, `useRoutines`, `useDesigner`), `components/`
(`ui.tsx`, icons) and `styles/` (`tokens.css` dark/light variables, `base.css`,
`components.css`, `views.css`). The main process (`desktop/src/main/index.ts`) owns the
shared state so the popover and full chat window always agree.

What works today:

- **Chat-first UI with two surfaces.** A frameless tray popover (pin, open full window)
  and a normal resizable **chat window** share chat history (`userData/chat.json`), the
  active run, pending confirmations, theme and routines. Requests appear as user bubbles;
  replies show status, summary, collapsible steps and ✓ Worked / ✗ Something went wrong
  correction replies. History is saved locally (last 80 messages).
- **Onboarding that needs no terminal:** **Try the free demo**, **Use my OpenCode login**
  (optional model), or **API key / local model** setup. API keys are encrypted with
  Electron `safeStorage` and only passed to the bundled brain as an environment variable;
  never shown again or written to logs. Provider preferences live in
  `userData/preferences.json`; optional on-device voice models (Parakeet v3, Whisper
  small, …) download with progress from onboarding/settings.
- **Tray app:** single-instance lock, global shortcut (`Ctrl+Shift+Space`, or
  `Cmd+Shift+Space` on macOS), tray menu (Ask Wispx, Open chat window, Quit), **start at
  login on by default** (`app.setLoginItemSettings`, `--hidden`; toggle in Settings →
  Startup) so scheduled routines run while the app sits in the tray.
- **Real runs with control:** Drive (default) asks "Run live on your computer?", Dry run
  never injects input and says so in the result, Background/Guide use the bundled native
  Rust client against a local `wispx serve` brain. **Pause / Resume** writes `pause` /
  `resume` to the brain's stdin control channel; **Stop** sends `stop` and kills the whole
  process tree (`taskkill /T /F` on Windows) if it does not exit within 2.5 s. Pending
  gate confirmations arrive as `CONFIRM {json}` lines and appear in the chat card as
  **Approve once / Skip** (answer written back as `confirm <id> yes|no`).
- **Routines, templates and the task designer.** Routines live in
  `~/.wispx/routines.json` (managed through `wispx routines …` CLI calls from main).
  Templates come from the brain's built-in library; **Create with AI** calls
  `wispx design --json` with the conversation and shows an editable draft with **Test as
  demo**, **Save routine**, **Save & schedule** and **Run live…**. The designer
  conversation and draft are saved in `userData/designer.json`.
- **Scheduling.** `userData/schedules.json` holds schedules (routine name, local
  date/time, repeat Once/Daily/Weekdays/Weekly, allow-unattended flag). Main runs a 15 s
  scheduler tick (plus on system resume and at launch): due routines launch through the
  normal run path with `WISPX_UNATTENDED=1` (and `--no-confirm` only when the schedule
  allows it), missed runs get a 1-hour grace window, busy times are skipped with a chat
  note, and repeating schedules advance to their next occurrence.
- **Sharing, community, themes.** Copy/save routine share JSON, import with preview
  (strict schema: no schedules or unknown fields), publish via the GitHub PR flow;
  Community fetches `community/routines/index.json` read-only when opened. Theme
  (System/Light/Dark) is saved in preferences and broadcast via `nativeTheme`.
- **Packaging:** electron-builder NSIS on Windows, DMG on macOS, AppImage + deb on Linux.
  On Windows without symlink privileges, build with
  `npx electron-builder --publish never --config.win.signAndEditExecutable=false`
  (unsigned installer). `desktop/README.md` has the bundle, IPC and release instructions.

Next steps: push-to-talk voice capture, the companion overlay, Pause/Resume for
Background/Guide through the native client protocol, and the permission onboarding flow.
The frozen Swift app in `app/` remains the reference for UX and edge cases. Installers
are unsigned until release signing keys/certificates are configured.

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

### Routines, templates, sharing and the task designer

Routines are named repeatable tasks stored in `~/.wispx/routines.json` (owner-only local
JSON, up to 50). Running `run <name>` — typed in chat, by voice, or as `--text "run <name>"`
— replaces the request with the routine's task text before planning, so the safety gate,
confirmations and modes apply exactly as if you typed the task. The desktop app uses these
same commands for its Routines tab.

```bash
wispx routines                                           # list saved routines
wispx routines add "check mail" "Open Mail and check new mail" [--mode drive|dry-run]
wispx routines remove "check mail"
wispx routines templates [--json]                        # built-in system templates
wispx routines export "check mail" [--out file.json]     # share text / .wispx.json
wispx routines share "check mail"                        # print share text (JSON)
wispx routines import shared.json [--replace]            # import a shared routine
```

- **Share format** (`format: "wispx-routine"`, `version: 1`): only `name`, `task`, `mode`
  and optional description/category/tags. Schedules, triggers and unknown fields are
  ignored on import, so an imported routine can never arrive pre-scheduled.
- **Templates** ship with the brain (`src/wispx/routine_templates.py`): nine tasks across
  Social media (X, LinkedIn, Facebook, Instagram photo), Mail (draft email, summarize
  unread mail), Browser (site search), Office (document with text) and Files (open
  Downloads). They are task instructions, not recorded macros: each run replans on the
  current screen. Posting/sending steps stop for confirmation; fill `{placeholders}` and
  edit the task when saving or running.
- **Task designer** (`wispx design`): text-only chat with the configured model (no screen
  capture) that knows Wispx's capabilities, limits and local browser/profile names, asks
  clarifying questions and returns a structured draft.

  ```bash
  wispx design --text "Open Chrome in my Work profile, ask ChatGPT for a coffee-shop image, download it and publish it on Pinterest"
  # machine protocol used by the desktop app:
  echo '{"messages":[{"role":"user","content":"..."}],"draft":null}' | wispx design --json
  # -> {"ok":true,"message":"...","ready":true,"draft":{"name":"...","description":"...","task":"...","vars":[...]}}
  ```

### Host control channel (integrators)

When the desktop app (or another host) sets `WISPX_STOP_ON_STDIN=1`, `wispx run` reads
control lines from stdin and announces confirmations on stdout:

| Line (host → brain) | Effect |
| --- | --- |
| `stop` | Triggers the kill switch: stops dispatching, releases held input, logs `run_done` stopped |
| `pause` / `resume` | Holds before the next turn/command (releases held input; paused time is excluded from `max_seconds`) |
| `confirm <id> yes` / `confirm <id> no` | Answers a pending gate confirmation |
| stdin closes | Treated as `stop` (the host app went away) |

The brain prints `CONFIRM {"id":1,"command":"…","reason":"…"}` for the host to answer
within 60 seconds (otherwise denied). With `WISPX_UNATTENDED=1` any confirmation is
denied immediately instead of waiting; `--no-confirm` (set by a schedule that explicitly
allows it) turns confirmation-required actions into allowed, while quit/close shortcuts
are still denied when unattended.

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
| **Drive** (desktop default) | Uses the real mouse and keyboard after the "Run live" confirmation. Pause/Resume and Stop in the chat card; gate confirmations appear as Approve once / Skip. | moves | you take over; held keys/buttons released |
| **Dry run** | Plans the input and shows where it would act. Posts nothing and the result says nothing was clicked or typed. Good for testing a routine first. | untouched | current command stops |
| **Background** | Acts in the target app through accessibility, or sends input only to that app (native Rust client). | never moves | nothing — keep working elsewhere |
| **Guide** | Answers "how do I…?", points, labels, circles, highlights or draws arrows. Never acts (native Rust client). | never moves | nothing |

The companion shows what Wispx is doing at a glance: Idle, Listening, Thinking, Working,
Paused, Error and Done. In every mode, **Esc twice** within a second stops everything.
The command line (`wispx run`) stays dry-run unless you pass `--live`.

## Safety

- **Drive asks first; Dry run never acts.** The desktop app defaults to Drive with an
  explicit **Run live on your computer?** confirmation before any input; the CLI stays
  dry-run unless `--live` is passed. Dry run clearly reports that nothing was executed.
- **Pause, Resume and Stop.** **Stop** ends the run gracefully (releasing held keys and
  buttons) and kills the whole process tree if needed; **Pause** finishes the current
  command, releases any held input, and holds before the next model turn or command.
- **Asks before what you cannot undo.** Sending a message or email, posting, deleting,
  purchases and payments, and entering credentials ask first — in the desktop app as an
  **Approve once / Skip** card showing the exact command and reason. Settings can turn
  confirmations off entirely; deny rules stay.
- **Scheduled runs are explicit.** A schedule can only run actions that normally ask for
  confirmation if you tick **Run without confirmation prompts** (it runs with
  `--no-confirm`); otherwise those actions are skipped. Quit/close shortcuts are never
  auto-approved. A schedule references one of your saved routines and runs through the
  same planner, gate and chat log; Stop/Pause still work while it runs.
- **Shared and imported routines are untrusted text.** Import shows the whole task in a
  preview with a warning before anything is saved or run; only name/task/mode are read
  (schedules, triggers and unknown fields are dropped), and every run still goes through
  the planner, safety gate and confirmations. Share text never includes schedules or chat
  history. Never put passwords or private data in a shared routine.
- **The task designer never weakens safety.** Its prompt states that Wispx cannot type
  passwords/payment details or bypass CAPTCHAs/2FA, and that posting/sending steps must
  stop for confirmation. It only sends text (no screen capture).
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
| Task designer (`Create with AI`) | Your conversation text, the current draft, and a short local environment summary (OS, installed browsers, Chrome/Edge profile display names) — no screen capture, no paths with your username | Only when you send a designer message |
| Community view | An HTTPS GET of the static catalog (`community/routines/index.json` on GitHub); nothing about you is sent | Only when you open Community |
| Your local model | Everything stays on your machine | — |

API keys are read from the environment by the CLI brain; the desktop app keeps them
encrypted with Electron `safeStorage` in the main process and passes them only to the
brain's environment. They are never written to logs, and provider errors that echo a key
are scrubbed before display.

## Where your data lives

Everything stays local; nothing is uploaded automatically.

| File | What |
| --- | --- |
| `~/.wispx/routines.json` | Saved routines and templates you saved (owner-only JSON) |
| `~/.wispx/app-notes.json` | Per-app notes |
| `~/.wispx/tasks.sqlite`, `runs/` | Task list and local JSONL timing logs |
| `userData/preferences.json` | Desktop preferences: provider/model, encrypted key, `startAtLogin`, `theme` |
| `userData/chat.json`, `designer.json` | Chat history and the task-designer conversation/draft |
| `userData/schedules.json` | Scheduled routines (date/time, repeat, unattended flag, last/next run) |
| `userData/chat-window.json` | Full chat window size/position |

`userData` is Electron's per-user app data folder (on Windows
`%APPDATA%\wispx-desktop`). On Windows, enabling **Start Wispx when I sign in** adds the
standard per-user Run entry (`ai.wispx.app` → `Wispx.exe --hidden`). Clearing chat in the
full window removes chat history only; routines, schedules and preferences are separate.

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
src/wispx/            Python brain: planner loop, safety gate, providers, routines,
                      routine_templates.py, design.py (AI task designer), task/routine
                      stores, MCP server, WebSocket server
tests/                brain tests (routines, design, CLI, providers, safety …)
clients/              Rust workspace: core, windows, linux, protocol, brain gate/lines
desktop/              Electron + React + TypeScript desktop app (replaces app/)
  src/main/           main process: chat/schedules/designer/theme IPC, run control, brain
  src/preload/        contextBridge API
  src/renderer/src/   views/ (chat, routines, settings, onboarding), state/, components/,
                      styles/ (tokens, base, components, views)
  scripts/            capture-readme.mjs + screenshots-preload.cjs (npm run shots)
community/routines/   GitHub-hosted community catalog (index.json, contribution guide)
app/                  frozen macOS Swift app, kept as UX/behaviour reference
protocol/             WebSocket protocol spec
assets/               Wispx logo, README artwork, app screenshots and icons
scripts/              build, packaging and brand scripts (scripts/brand/ for artwork)
```

## Development

```bash
# Brain
python -m pytest -q

# Desktop shell
cd desktop && npm install && npm run typecheck && npm run build

# README screenshots (after npm run build; renders the real UI with fixture data)
cd desktop && npm run shots            # writes assets/wispx-app-*.png

# Bundle the Python brain (PyInstaller) and build a local installer, from the repo root
.venv/Scripts/python -m PyInstaller --noconfirm --clean --onefile --name wispx \
  --distpath desktop/brain --collect-submodules wispx --collect-all onnx_asr \
  --collect-all onnxruntime scripts/bundle_entry.py
cd desktop && npx electron-builder --publish never   # installers in desktop/release/
# Windows without symlink privileges (unsigned): add
#   --config.win.signAndEditExecutable=false

# Rust clients (needs Rust + the pinned toolchain)
cargo test --manifest-path clients/Cargo.toml --locked
```

- `tests/test_opencode_provider.py` covers the OpenCode provider against a stub CLI;
  `tests/test_routines.py` covers routines, templates, sharing, pause gating and the
  stdin control channel; `tests/test_design.py` covers the AI task designer;
  `wispx doctor` reports the local OpenCode install.
- `scripts/brand/generate_brand.py` regenerates the logo and app icons;
  `scripts/brand/generate_readme_art.py` regenerates the README artwork;
  `desktop/scripts/capture-readme.mjs` renders the app screenshots into `assets/`.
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

**Why did nothing happen when I ran a task?** Check the mode in the composer. **Dry run**
only plans; it never clicks or types, and its result says "nothing was clicked or typed".
Pick **Drive**, send the request, and click **Run live** in the confirmation card.

**How do I pause or stop a live run?** Use **Pause** / **Resume** and **Stop** on the
running card in chat, or press **Esc twice**. Pause releases any held keys/buttons and
holds before the next step; Stop ends the run and closes the brain's child processes.

**How do I create a reusable task?** Three ways: click **Save as routine** on a chat
request, pick a built-in template under **Routines → Templates**, or open **Create with
AI**, describe the task, answer its questions, edit the draft, and press **Test as demo**
(Dry run) before saving. Run routines from the Routines tab, by typing `/run <name>`, or
with `wispx run --text "run <name>"`.

**Can it run on a schedule or after a reboot?** Yes. In **Routines → Mine** press the
clock icon on a routine (or **Scheduled → New schedule**) and pick a date/time and repeat
(Once / Daily / Weekdays / Weekly). Wispx starts with Windows/macOS login by default
(Settings → Startup), stays in the tray so schedules run, runs a missed schedule within
one hour of its time on next launch, and adds a **Scheduled** entry to chat. By default
actions that would ask for confirmation are skipped in scheduled runs; tick "Run without
confirmation prompts" on the schedule to allow them (quit/close shortcuts are still
skipped).

**How do I share a routine, or get one from someone else?** On a routine choose
**Share…** to copy share text, save a `.wispx.json` file, or **Publish to community…**
(GitHub pull request). **Import** paste or open file shows a preview and warning first.
**Community** lists routines from the repository catalog with **Use / edit** and **Run
now**.

**The last step of a task did not work — how do I tell Wispx?** Click **✗ Something went
wrong** under the reply, then describe what was missed in the composer (for example "the
last step didn't open the profile"). Wispx starts a follow-up run with your original task,
the previous attempt's summary/commands and your correction, and continues from the
current screen without repeating what already worked.

**Can I use light mode?** Yes — the sun/moon button in the title bar, or **Settings →
Appearance → System / Light / Dark** (System follows Windows/macOS). Both themes cover the
popover and the full chat window.

**I use nvm-windows and OpenCode is installed under a path with a space — does it work?**
Yes. Wispx resolves npm `.cmd` shims and nvm-windows `.shim` proxy executables to the real
OpenCode/Codex executable and starts it directly, so paths like
`…\Author Software\nvm\installs\v…\opencode.cmd` and prompt text with spaces or quotes
work.

## License and credits

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Ciphers Lab, Freefall contributors and
Wispx contributors. Fork changes and upstream credits (including the Windows key mapping
from aievolutionpl/Voice-control-agent, NVIDIA Parakeet/Canary speech models under
CC BY 4.0, OpenAI Whisper and ONNX conversions) are listed in [NOTICE](NOTICE).

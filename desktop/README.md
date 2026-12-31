# Wispx desktop (Electron + React + TypeScript)

The cross-platform desktop app: tray icon, onboarding, provider settings and real task
runs through the bundled Python brain. It replaces the frozen Swift macOS app on
Windows, Linux and macOS.

## Layout

```
src/main/index.ts       Electron main: tray, popover + full chat window, shortcut, IPC,
                        preferences/theme/startup, safeStorage API keys, shared chat state,
                        run control (pause/resume/stop/confirm), schedules + scheduler),
                        routines/templates/share/community/designer bridges, runs the bundled
                        brain via wispx run and the native Rust client against wispx serve
src/preload/index.ts    contextBridge API exposed to the renderer
src/renderer/src/
  views/chat|routines|settings|onboarding   React screens (Chat, Routines + Designer,
                                            Templates, Schedules, Share, Settings, Onboarding)
  state/                                    useWispx, useRunner, useRoutines, useDesigner
  components/                               ui.tsx primitives, icons, OpenCode model field
  styles/                                   tokens.css (dark/light variables), base, components, views
scripts/capture-readme.mjs + screenshots-preload.cjs   README screenshot harness (npm run shots)
resources/icon.png|ico  App / tray icons (generated from scripts/brand)
native/                 Bundled native client binary (wispx-windows.exe / wispx-linux);
                        only .gitkeep is committed
electron-builder.yml    NSIS (Windows), DMG (macOS), AppImage + deb (Linux)
```

## Develop

Requires Node 20+ and, for real task runs during development, the Python brain set up
from the repo root (`.venv` with `pip install -e .`). The main process looks for the brain
at `resources/brain/wispx(.exe)` when packaged and in `.venv` during development, or at
the path in `WISPX_CLI`.

```bash
cd desktop
npm install
npm run dev          # development window
npm run typecheck
npm run build        # bundles main, preload and renderer into out/
npm run shots        # renders README screenshots into ../assets (fixture data, after build)
```

`npm run shots` runs `scripts/capture-readme.mjs` under Electron with
`scripts/screenshots-preload.cjs` (a fixture `window.wispx` bridge). It captures the
popover, full chat window, task designer, templates, community, schedules, share, dry-run,
paused and dark/light views into `assets/wispx-app-*.png`. Add `--filter=<substring>` to
re-capture a single shot.

`npm install` downloads the Electron runtime. To only type-check/build the UI without the
binary:

```bash
set ELECTRON_SKIP_BINARY_DOWNLOAD=1    # PowerShell: $env:ELECTRON_SKIP_BINARY_DOWNLOAD="1"
npm install
npm run typecheck && npm run build
```

## Bundle the Python brain

The installer bundles a standalone brain executable built with PyInstaller (on Windows
`resources/brain/wispx.exe`, about 31 MB):

```bash
# from the repo root, with .venv active
pip install -e ".[local-stt]" pyinstaller==6.22.3
python -m PyInstaller --noconfirm --clean --onefile --name wispx \
  --distpath desktop/brain \
  --collect-submodules wispx \
  --collect-all onnx_asr \
  --collect-all onnxruntime \
  scripts/bundle_entry.py
```

`desktop/brain/` is generated and gitignored. GitHub Actions does this on every OS in
`.github/workflows/desktop-release.yml`.

## Bundle the native Rust client

Background and Guide need the native client next to the brain in `resources/native/`:

```bash
# Windows (needs Rust + MSVC Build Tools, or a GNU toolchain)
cargo build --release --manifest-path clients/Cargo.toml -p wispx-windows --locked
mkdir desktop/native
cp clients/target/release/wispx-windows.exe desktop/native/

# Linux
cargo build --release --manifest-path clients/Cargo.toml -p wispx-linux --locked
cp clients/target/release/wispx-linux desktop/native/
```

The Electron main process finds it at `resources/native/wispx-windows.exe` when packaged
(or `clients/target/release/` during development) and reports availability in `app-info`.
If it is missing, Background and Guide stay disabled with a clear tooltip.

The Electron macOS build does not bundle a native Rust client yet
(`findNative()` returns none on `darwin`), so Background and Guide stay disabled on
macOS; the frozen Swift app in `../app/` remains the reference. The release workflow
builds `wispx-windows` on Windows and `wispx-linux` on Linux.

## Package installers

```bash
cd desktop
npm ci
npm run build
npx electron-builder --publish never
```

Artifacts go to `desktop/release/`:

- Windows: `Wispx.Setup.<version>.exe` (NSIS; GitHub replaces spaces in the uploaded asset name with dots)
- macOS: `Wispx-<version>.dmg` (Intel x64 build, runs on Apple silicon with Rosetta)
- Linux: `Wispx-<version>.AppImage` and `wispx-desktop_<version>_amd64.deb`

On a Windows machine without administrator/symlink rights, electron-builder's
`winCodeSign` extraction may fail; pass
`--config.win.signAndEditExecutable=false` for a local unsigned build.

Installers are unsigned until signing secrets are configured. The release workflow signs
automatically when these repository secrets exist:

- `WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD` — Windows Authenticode `.pfx` certificate
  (base64 or path URL accepted by electron-builder)
- `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD` — Apple Developer ID Application `.p12`
- `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` — macOS notarization

Without them it builds unsigned artifacts (SmartScreen / “Open Anyway” required once).
Without certificates no trusted signature can be produced — a self-signed certificate
does not remove those warnings.

Maintainers publish builds by pushing a `desktop-v*` tag or running
**Actions → Desktop release** manually; see the workflow for the artifact list.

## Current capabilities

- First-run onboarding: **Try the free demo**, **Use my OpenCode login** (model
  optional), or **API key / local model** in Settings.
- API keys are encrypted with Electron `safeStorage` in the main process and passed to the
  brain as an environment variable for the run only; the renderer never receives them.
- **Chat-first UI with two surfaces**: frameless tray popover (pin, open full window) and a
  normal resizable chat window sharing `userData/chat.json` history and live run state from
  main. User bubbles, assistant cards with status/summary/steps, ✓ Worked / ✗ Something
  went wrong correction replies, `/run <name>`, and Clear chat in the full window.
- **Run control**: **Drive** is the default (asks "Run live on your computer?" once);
  **Dry run** only plans and says nothing was clicked or typed; **Background** and **Guide**
  start a local `wispx serve` brain on a free loopback port and launch the bundled native
  Rust client (`wispx-windows.exe --brain ws://127.0.0.1:<port>/v1/session --mode
  background|guide --text ... --seconds 120`). **Pause/Resume** and **Stop** write
  `pause`/`resume`/`stop` to the brain's stdin (`WISPX_STOP_ON_STDIN=1`); Stop falls back to
  `taskkill /T /F` on the process tree after 2.5 s. Gate confirmations arrive as
  `CONFIRM {json}` lines and show **Approve once / Skip** in the chat card.
- **Routines tab**: Mine (list, run, schedule, share, delete, import), Templates (built-in
  library with editable form), Community (GitHub-backed catalog), Scheduled (list, Run now,
  edit, delete, new schedule), and **Create with AI** task designer (conversation + draft
  with Test as demo / Save / Save & schedule / Run live). Routines, templates, sharing and
  the designer are bridged to the brain CLI (`wispx routines … --json`, `wispx design --json`).
- **Scheduler** in main: `userData/schedules.json`, 15 s tick + system resume + launch,
  Once/Daily/Weekdays/Weekly, 1 h missed-run grace, skip when busy, unattended confirmation
  policy (`WISPX_UNATTENDED=1`, `--no-confirm` only when the schedule allows it).
- **Theme & startup**: System / Light / Dark with a title-bar toggle
  (`nativeTheme.themeSource`, CSS variables in `styles/tokens.css`); start at login on by
  default (`app.setLoginItemSettings`, Settings toggle).
- After **Connect OpenCode**, onboarding offers an optional on-device voice model
  (Parakeet v3 or Whisper small; no key, audio stays local), downloads it with live
  progress, and saves `stt` in the user config. Settings has a **Voice input** entry to
  add or change it later.
- Voice capture and the companion overlay are not in this shell yet; the frozen Swift
  reference lives in `../app/`.

## IPC surface

| Channel | Purpose |
| --- | --- |
| `wispx:get-state` / `wispx:save-prefs` | Preferences (provider type/model, API provider, encrypted key, theme, start at login) |
| `wispx:run` | Start a task (`text`, `mode`, `confirmLive`, optional `routine`): dry-run/drive spawn `wispx run`; background/guide start the local `wispx serve` brain and spawn the native Rust client |
| `wispx:run-event` | Streamed `line` and `exit` events (also broadcast to every window) |
| `wispx:cancel-run` | Stop: send `stop`, then kill the process tree if still running |
| `wispx:set-paused` / `wispx:confirm` | Pause/resume the active brain, or answer a pending `CONFIRM` (approve/skip) |
| `wispx:chat-get` / `onChat` / `wispx:chat-clear` | Shared chat state (`messages`, `running`, `stopping`, `paused`, `pendingConfirm`) |
| `wispx:open-chat` / `wispx:get-pin` / `wispx:set-pin` / `onPin` | Full chat window and popover pin |
| `wispx:set-theme` / `onTheme`, `wispx:set-startup` | Theme preference + resolved dark/light broadcast; start-at-login toggle |
| `wispx:routines-*`, `wispx:templates`, `wispx:community-list` | Routines/templates/community via brain CLI (`wispx routines … --json`) or HTTPS fetch |
| `wispx:share-save` / `wispx:share-open` | Native save/open dialogs for `.wispx.json` share files |
| `wispx:schedules-list` / `save` / `remove` / `run-now` | Scheduler management in `userData/schedules.json` |
| `wispx:design-send` / `designer-get` / `designer-save` | AI task designer via `wispx design --json`, conversation persisted in `userData/designer.json` |
| `wispx:opencode-models` | List the models available to the signed-in OpenCode account (via `wispx models --provider opencode --json`) for the Settings/onboarding dropdown |
| `wispx:speech-install` | Download an on-device speech model (`parakeet:v3` or `whisper:small`), stream `line`/`progress` events on `wispx:speech-event`, then save `stt` in the user config |
| `wispx:speech-cancel` | Stop the active speech model download |
| `wispx:app-info`, `wispx:hide`, `wispx:open-external` | App metadata, hide popover, open https links |

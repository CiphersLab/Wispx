# Wispx desktop (Electron + React + TypeScript)

The cross-platform desktop app: tray icon, onboarding, provider settings and real task
runs through the bundled Python brain. It replaces the frozen Swift macOS app on
Windows, Linux and macOS.

## Layout

```
src/main/index.ts       Electron main: tray, popover, shortcut, IPC, preferences,
                        safeStorage API keys, runs the bundled brain via wispx run
src/preload/index.ts    contextBridge API exposed to the renderer
src/renderer/           React + TypeScript UI (Vite)
resources/icon.png|ico  App / tray icons (generated from scripts/brand)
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
```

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
- Runs the bundled brain via `wispx run` and streams plan/result lines into the task
  panel; **Stop** cancels the process.
- **Dry run** never posts input. **Drive** asks for an explicit confirmation before live
  input. **Background** and **Guide** are disabled until the native client core is wired
  in (the CLI runner does not implement them).
- Provider choices include **free OpenCode models** (`-free` model names), **Codex** on
  Windows/macOS/Linux (Windows uses trusted `.exe`/`.cmd` shims), API keys encrypted in the
  OS credential store, or local models.
- After **Connect OpenCode**, onboarding offers an optional on-device voice model
  (Parakeet v3 or Whisper small; no key, audio stays local), downloads it with live
  progress, and saves `stt` in the user config. Settings has a **Voice input** entry to
  add or change it later.
- Voice capture and the companion overlay are not in this shell yet; the frozen Swift
  reference lives in `../app/`.

## IPC surface

| Channel | Purpose |
| --- | --- |
| `wispx:get-state` / `wispx:save-prefs` | Preferences (provider type/model, API provider, encrypted key) |
| `wispx:run` | Start a task (`text`, `mode`, `confirmLive`); validates and spawns the bundled brain |
| `wispx:run-event` | Streamed `line` and `exit` events back to the renderer |
| `wispx:cancel-run` | Stop the active task process |
| `wispx:opencode-models` | List the models available to the signed-in OpenCode account (via `wispx models --provider opencode --json`) for the Settings/onboarding dropdown |
| `wispx:speech-install` | Download an on-device speech model (`parakeet:v3` or `whisper:small`), stream `line`/`progress` events on `wispx:speech-event`, then save `stt` in the user config |
| `wispx:speech-cancel` | Stop the active speech model download |
| `wispx:app-info`, `wispx:hide`, `wispx:open-external` | App metadata, hide popover, open https links |

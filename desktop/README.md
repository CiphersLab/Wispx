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
pip install pyinstaller==6.22.3
python -m PyInstaller --noconfirm --clean --onefile --name wispx \
  --distpath desktop/brain \
  --collect-submodules wispx scripts/bundle_entry.py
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
- macOS: `Wispx-<version>-<arch>.dmg`
- Linux: `Wispx-<version>.AppImage` and `wispx-desktop_<version>_amd64.deb`

On a Windows machine without administrator/symlink rights, electron-builder's
`winCodeSign` extraction may fail; pass
`--config.win.signAndEditExecutable=false` for a local unsigned build.

Installers are unsigned for now. Maintainers publish builds by pushing a
`desktop-v*` tag or running **Actions → Desktop release** manually; see the workflow for
the artifact list.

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
- Voice capture and the companion overlay are not in this shell yet; the frozen Swift
  reference lives in `../app/`.

## IPC surface

| Channel | Purpose |
| --- | --- |
| `wispx:get-state` / `wispx:save-prefs` | Preferences (provider type/model, API provider, encrypted key) |
| `wispx:run` | Start a task (`text`, `mode`, `confirmLive`); validates and spawns the bundled brain |
| `wispx:run-event` | Streamed `line` and `exit` events back to the renderer |
| `wispx:cancel-run` | Stop the active task process |
| `wispx:app-info`, `wispx:hide`, `wispx:open-external` | App metadata, hide popover, open https links |

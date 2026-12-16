# Wispx desktop (Electron + React + TypeScript)

The cross-platform UI shell that replaces the frozen Swift macOS app on Windows,
Linux and macOS.

## Layout

```
src/main/index.ts       Electron main: tray, popover window, shortcuts, IPC
src/preload/index.ts    contextBridge API exposed to the renderer
src/renderer/           React + TypeScript UI (Vite)
resources/icon.png|ico  App / tray icons (generated from scripts/brand)
```

## Develop

Requires Node 20+.

```bash
cd desktop
npm install          # downloads the Electron runtime
npm run dev          # opens the popover in development
npm run typecheck
npm run build        # bundles main, preload and renderer into out/
npm run dist         # electron-builder installers for the current OS
```

To install dependencies without downloading the Electron binary first (for a
UI-only build check):

```bash
set ELECTRON_SKIP_BINARY_DOWNLOAD=1    # PowerShell: $env:ELECTRON_SKIP_BINARY_DOWNLOAD="1"
npm install
npm run typecheck && npm run build
```

## Status

The window, tray, global shortcut (`Ctrl+Shift+Space`; `Cmd+Shift+Space` on
macOS), IPC bridge, modes, provider overview and branded UI are implemented as
the first shell. The next wiring step connects the renderer to the Rust client
core / Python brain over the existing WebSocket protocol (`protocol/`) and
starts the brain when it is not running.

## Packaging

`electron-builder.yml` defines NSIS (Windows), DMG (macOS) and AppImage/deb
(Linux) targets using the Wispx icon in `resources/`. Installers built with
`npm run dist` are unsigned until release signing keys/certificates are set up.

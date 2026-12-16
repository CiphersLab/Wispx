import { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage, screen, shell } from 'electron'
import { join } from 'node:path'

const APP_ID = 'ai.wispx.app'
const POPOVER_WIDTH = 420
const POPOVER_HEIGHT = 640

let popover: BrowserWindow | null = null
let tray: Tray | null = null

function resourcePath(name: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'resources', name)
    : join(__dirname, '../../resources', name)
}

function positionPopover(win: BrowserWindow): void {
  const area = screen.getPrimaryDisplay().workArea
  const trayBounds = tray?.getBounds()
  // Windows/Linux tray sits at a screen edge; macOS menu bar is at the top.
  let x = area.x + area.width - POPOVER_WIDTH - 12
  let y = area.y + area.height - POPOVER_HEIGHT - 12
  if (trayBounds && trayBounds.width > 0) {
    x = Math.min(Math.max(trayBounds.x + trayBounds.width / 2 - POPOVER_WIDTH / 2, area.x + 8), area.x + area.width - POPOVER_WIDTH - 8)
    if (trayBounds.y < area.y + 80) {
      y = area.y + 8
    } else if (trayBounds.y > area.y + area.height - 80) {
      y = area.y + area.height - POPOVER_HEIGHT - 8
    }
  }
  win.setPosition(Math.round(x), Math.round(y), false)
}

function createPopover(): BrowserWindow {
  const win = new BrowserWindow({
    width: POPOVER_WIDTH,
    height: POPOVER_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'Wispx',
    icon: resourcePath('icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  win.on('blur', () => {
    if (!win.webContents.isDevToolsOpened()) win.hide()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  win.once('ready-to-show', () => {
    positionPopover(win)
    if (!app.isPackaged) win.show()
  })
  return win
}

function showPopover(): void {
  if (!popover) return
  positionPopover(popover)
  popover.show()
  popover.focus()
}

function togglePopover(): void {
  if (!popover) return
  if (popover.isVisible()) popover.hide()
  else showPopover()
}

function createTray(): void {
  const icon = nativeImage.createFromPath(resourcePath('icon.png')).resize({ width: 16, height: 16 })
  tray = new Tray(icon)
  tray.setToolTip('Wispx')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Ask Wispx', click: showPopover },
      { type: 'separator' },
      { label: 'Quit Wispx', click: () => app.quit() }
    ])
  )
  tray.on('click', togglePopover)
  tray.on('double-click', showPopover)
}

function registerShortcuts(): void {
  const accelerator = process.platform === 'darwin' ? 'Command+Shift+Space' : 'Control+Shift+Space'
  const ok = globalShortcut.register(accelerator, togglePopover)
  if (!ok) {
    // Fall back to another uncommon combination rather than failing silently.
    globalShortcut.register(process.platform === 'darwin' ? 'Command+Alt+Space' : 'Control+Alt+Space', togglePopover)
  }
}

function registerIpc(): void {
  ipcMain.handle('wispx:app-info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron
  }))
  ipcMain.on('wispx:hide', () => popover?.hide())
  ipcMain.handle('wispx:open-external', (_event, url: unknown) => {
    if (typeof url === 'string' && url.startsWith('https://')) return shell.openExternal(url)
    return false
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', showPopover)
  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId(APP_ID)
    registerIpc()
    popover = createPopover()
    createTray()
    registerShortcuts()
  })
  app.on('activate', showPopover)
  // Tray app: keep running when the window is hidden or closed.
  app.on('window-all-closed', () => {})
  app.on('before-quit', () => {
    globalShortcut.unregisterAll()
    tray?.destroy()
  })
}

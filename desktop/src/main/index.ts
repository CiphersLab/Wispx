import { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage, screen, shell, safeStorage } from 'electron'
import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

const APP_ID = 'ai.wispx.app'
const POPOVER_WIDTH = 420
const POPOVER_HEIGHT = 640

type ProviderType = 'demo' | 'opencode' | 'codex' | 'api' | 'local'
type ApiProvider = 'openrouter' | 'openai' | 'anthropic' | 'gemini'
type RunMode = 'dry-run' | 'drive' | 'background' | 'guide'

interface StoredPrefs {
  providerType: ProviderType
  model: string
  apiProvider: ApiProvider
  apiModel: string
  decider: string
  encryptedKey?: string
  configured: boolean
}

const DEFAULT_PREFS: StoredPrefs = {
  providerType: 'demo',
  model: '',
  apiProvider: 'openrouter',
  apiModel: 'anthropic/claude-haiku-5.5',
  decider: 'local',
  configured: false
}

const API_DEFAULTS: Record<ApiProvider, { model: string; env: string; label: string }> = {
  openrouter: { model: 'anthropic/claude-haiku-5.5', env: 'OPENROUTER_API_KEY', label: 'OpenRouter' },
  openai: { model: 'gpt-6-luna', env: 'OPENAI_API_KEY', label: 'OpenAI' },
  anthropic: { model: 'claude-haiku-5-5', env: 'ANTHROPIC_API_KEY', label: 'Anthropic' },
  gemini: { model: 'gemini-3.1-flash-lite', env: 'GEMINI_API_KEY', label: 'Gemini' }
}

let popover: BrowserWindow | null = null
let tray: Tray | null = null
let activeRun: ChildProcessWithoutNullStreams | null = null
let activeSpeech: ChildProcessWithoutNullStreams | null = null
let activeBrain: ChildProcessWithoutNullStreams | null = null
let brainPort = 0
let brainStarting: Promise<{ ok: true; port: number } | { ok: false; error: string }> | null = null
let prefsCache: StoredPrefs | null = null

const SPEECH_MODELS = ['parakeet:v3', 'whisper:small', 'canary:180m-flash', 'whisper:turbo']

function resourcePath(name: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'resources', name)
    : join(__dirname, '../../resources', name)
}

function prefsPath(): string {
  return join(app.getPath('userData'), 'preferences.json')
}

function loadPrefs(): StoredPrefs {
  if (prefsCache) return prefsCache
  try {
    const raw = JSON.parse(readFileSync(prefsPath(), 'utf8')) as Partial<StoredPrefs>
    prefsCache = { ...DEFAULT_PREFS, ...raw }
  } catch {
    prefsCache = { ...DEFAULT_PREFS }
  }
  // validate enums
  if (!['demo', 'opencode', 'codex', 'api', 'local'].includes(prefsCache.providerType)) prefsCache.providerType = 'demo'
  if (!['openrouter', 'openai', 'anthropic', 'gemini'].includes(prefsCache.apiProvider)) prefsCache.apiProvider = 'openrouter'
  return prefsCache
}

function savePrefs(prefs: StoredPrefs): void {
  prefsCache = prefs
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(prefsPath(), JSON.stringify(prefs, null, 2), { encoding: 'utf8' })
}

function encryptKey(key: string): string {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('OS credential encryption is not available on this system')
  return safeStorage.encryptString(key).toString('base64')
}

function decryptKey(): string | null {
  const prefs = loadPrefs()
  if (!prefs.encryptedKey) return null
  try {
    if (!safeStorage.isEncryptionAvailable()) return null
    return safeStorage.decryptString(Buffer.from(prefs.encryptedKey, 'base64'))
  } catch {
    return null
  }
}

function providerSpec(prefs: StoredPrefs): string {
  const m = prefs.model.trim()
  switch (prefs.providerType) {
    case 'demo':
      return 'fake:demo'
    case 'opencode':
      if (!m) return 'opencode:'
      return m.startsWith('opencode:') ? m : `opencode:${m}`
    case 'codex':
      if (!m) return 'codex:'
      return m.startsWith('codex:') || m.startsWith('chatgpt:') ? m : `codex:${m}`
    case 'api': {
      const model = prefs.apiModel.trim() || API_DEFAULTS[prefs.apiProvider].model
      return `${prefs.apiProvider}:${model}`
    }
    case 'local':
      if (!m) return ''
      return m.includes(':') ? m : `ollama:${m}`
  }
}

function providerLabel(prefs: StoredPrefs): string {
  switch (prefs.providerType) {
    case 'demo':
      return 'Demo (free, offline)'
    case 'opencode':
      return 'OpenCode CLI'
    case 'codex':
      return 'Codex CLI (ChatGPT plan)'
    case 'api':
      return `${API_DEFAULTS[prefs.apiProvider].label} API key`
    case 'local':
      return 'Local model'
  }
}

function findCli(): { path: string | null; tried: string[] } {
  const exe = process.platform === 'win32' ? 'wispx.exe' : 'wispx'
  const cwd = process.cwd()
  const candidates: string[] = []
  if (process.env.WISPX_CLI) candidates.push(process.env.WISPX_CLI)
  if (app.isPackaged) {
    candidates.push(join(process.resourcesPath, 'brain', exe))
  } else {
    // repo layout: desktop/out/main -> repo root
    const repo = join(__dirname, '..', '..', '..')
    candidates.push(join(repo, '.venv', 'Scripts', exe))
    candidates.push(join(repo, '.venv', 'bin', exe))
    candidates.push(join(repo, 'clients', 'target', 'release', exe))
    candidates.push(join(cwd, '.venv', 'Scripts', exe))
    candidates.push(join(cwd, '.venv', 'bin', exe))
  }
  for (const c of candidates) {
    if (c && existsSync(c)) return { path: c, tried: candidates }
  }
  return { path: null, tried: candidates }
}

function findNative(): { path: string | null; tried: string[] } {
  const name = process.platform === 'win32' ? 'wispx-windows.exe' : process.platform === 'linux' ? 'wispx-linux' : ''
  if (!name) return { path: null, tried: [] }
  const candidates: string[] = []
  if (process.env.WISPX_NATIVE) candidates.push(process.env.WISPX_NATIVE)
  if (app.isPackaged) {
    candidates.push(join(process.resourcesPath, 'native', name))
  } else {
    const repo = join(__dirname, '..', '..', '..')
    candidates.push(join(repo, 'clients', 'target', 'release', name))
    candidates.push(join(repo, 'desktop', 'native', name))
  }
  for (const c of candidates) {
    if (c && existsSync(c)) return { path: c, tried: candidates }
  }
  return { path: null, tried: candidates }
}

function publicState() {
  const prefs = loadPrefs()
  const cli = findCli()
  const native = findNative()
  return {
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    cli: { available: Boolean(cli.path), path: cli.path ?? '' },
    native: { available: Boolean(native.path), path: native.path ?? '' },
    prefs: {
      providerType: prefs.providerType,
      model: prefs.model,
      apiProvider: prefs.apiProvider,
      apiModel: prefs.apiModel,
      decider: prefs.decider,
      configured: prefs.configured,
      keyStored: Boolean(prefs.encryptedKey),
      providerSpec: providerSpec(prefs),
      providerLabel: providerLabel(prefs)
    }
  }
}

function positionPopover(win: BrowserWindow): void {
  const area = screen.getPrimaryDisplay().workArea
  const trayBounds = tray?.getBounds()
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
    globalShortcut.register(process.platform === 'darwin' ? 'Command+Alt+Space' : 'Control+Alt+Space', togglePopover)
  }
}

function cleanDecider(_value: unknown): string {
  // The local decider needs no key and always works; provider-specific deciders are configured later.
  return 'local'
}

function buildRunArgs(prefs: StoredPrefs, text: string, mode: RunMode, confirmLive: boolean): string[] {
  const spec = providerSpec(prefs)
  if (!spec) throw new Error('Choose a provider in Settings first.')
  const args = ['run', '--text', text, '--provider', spec, '--decider', cleanDecider(prefs.decider)]
  if (mode === 'dry-run') {
    args.push('--dry-run')
  } else if (mode === 'drive') {
    if (!confirmLive) throw new Error('Live control needs confirmation first.')
    args.push('--live', '--yes-live')
  } else {
    throw new Error('Background and Guide modes need the native desktop client and are coming soon. Use Dry run or Drive.')
  }
  return args
}

function buildEnv(prefs: StoredPrefs): { env: NodeJS.ProcessEnv; error?: string } {
  const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
  if (prefs.providerType === 'api') {
    const key = decryptKey()
    if (key) env[API_DEFAULTS[prefs.apiProvider].env] = key
    else return { env, error: 'No API key is saved. Add one in Settings.' }
  }
  return { env }
}

function stopBrain(): void {
  if (activeBrain) {
    const brain = activeBrain
    activeBrain = null
    try {
      brain.kill()
    } catch {
      /* already gone */
    }
  }
  brainPort = 0
}

function pickFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      server.close((err) => (err ? reject(err) : resolve(port)))
    })
  })
}

async function ensureBrain(prefs: StoredPrefs): Promise<{ ok: true; port: number } | { ok: false; error: string }> {
  if (activeBrain && brainPort) return { ok: true, port: brainPort }
  if (brainStarting) return brainStarting
  const cli = findCli()
  if (!cli.path) {
    return { ok: false, error: 'The Wispx brain executable was not found. Reinstall the app or build the brain bundle.' }
  }
  const spec = providerSpec(prefs)
  if (!spec) return { ok: false, error: 'Choose a provider in Settings first.' }
  const built = buildEnv(prefs)
  if (built.error) return { ok: false, error: built.error }
  const cliPath = cli.path
  const env = built.env
  const run = (async (): Promise<{ ok: true; port: number } | { ok: false; error: string }> => {
    let port: number
    try {
      port = await pickFreePort()
    } catch (err) {
      return { ok: false, error: `Could not pick a local port for the brain: ${(err as Error).message}` }
    }
    const cwd = app.getPath('userData')
    mkdirSync(cwd, { recursive: true })
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(
        cliPath,
        ['serve', '--host', '127.0.0.1', '--port', String(port), '--provider', spec, '--decider', cleanDecider(prefs.decider)],
        { cwd, env, windowsHide: true }
      )
    } catch (err) {
      return { ok: false, error: `Could not start the Wispx brain server: ${(err as Error).message}` }
    }
    return await new Promise((resolve) => {
      let settled = false
      let out = ''
      let errTail = ''
      const finish = (result: { ok: true; port: number } | { ok: false; error: string }) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(result)
      }
      const timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          /* already gone */
        }
        finish({
          ok: false,
          error: `The Wispx brain server did not start in time.${errTail.trim() ? ` ${errTail.trim().slice(-300)}` : ''}`
        })
      }, 15000)
      child.stdout.setEncoding('utf8')
      child.stderr.setEncoding('utf8')
      child.stdout.on('data', (chunk: string) => {
        if (settled) return
        out += chunk
        if (out.includes('brain listening on')) {
          activeBrain = child
          brainPort = port
          finish({ ok: true, port })
        }
      })
      child.stderr.on('data', (chunk: string) => {
        errTail = (errTail + chunk).slice(-1000)
      })
      child.on('error', (err) => {
        if (activeBrain === child) stopBrain()
        finish({ ok: false, error: `Could not start the Wispx brain server: ${err.message}` })
      })
      child.on('close', (code) => {
        if (activeBrain === child) {
          activeBrain = null
          brainPort = 0
        }
        if (!settled) {
          const detail = errTail.trim().split(/\r?\n/).slice(-3).join(' ')
          finish({
            ok: false,
            error: detail ? `The Wispx brain server stopped (exit ${code ?? -1}): ${detail}` : `The Wispx brain server stopped (exit ${code ?? -1})`
          })
        }
      })
    })
  })()
  brainStarting = run
  try {
    return await run
  } finally {
    if (brainStarting === run) brainStarting = null
  }
}

function registerIpc(): void {
  ipcMain.handle('wispx:app-info', () => publicState())

  ipcMain.on('wispx:hide', () => popover?.hide())

  ipcMain.handle('wispx:open-external', (_event, url: unknown) => {
    if (typeof url === 'string' && url.startsWith('https://')) return shell.openExternal(url)
    return false
  })

  ipcMain.handle('wispx:get-state', () => publicState())

  ipcMain.handle('wispx:save-prefs', (_event, payload: unknown) => {
    if (!payload || typeof payload !== 'object') throw new Error('Invalid settings')
    const p = payload as Record<string, unknown>
    const previous = loadPrefs()
    const providerType = (typeof p.providerType === 'string' ? p.providerType : previous.providerType) as ProviderType
    if (!['demo', 'opencode', 'codex', 'api', 'local'].includes(providerType)) throw new Error('Unknown provider type')
    const apiProvider = (typeof p.apiProvider === 'string' ? p.apiProvider : previous.apiProvider) as ApiProvider
    if (!['openrouter', 'openai', 'anthropic', 'gemini'].includes(apiProvider)) throw new Error('Unknown API provider')

    const next: StoredPrefs = {
      providerType,
      apiProvider,
      model: typeof p.model === 'string' ? p.model.trim().slice(0, 200) : previous.model,
      apiModel: typeof p.apiModel === 'string' ? p.apiModel.trim().slice(0, 200) : previous.apiModel,
      decider: 'local',
      encryptedKey: previous.encryptedKey,
      configured: true
    }
    if (providerType === 'api') {
      const key = typeof p.apiKey === 'string' ? p.apiKey.trim() : ''
      if (key) {
        if (key.length < 8) throw new Error('That API key looks too short')
        next.encryptedKey = encryptKey(key)
      } else if (!next.encryptedKey) {
        throw new Error('Paste an API key to continue')
      }
    }
    if (providerType === 'local' && !next.model) throw new Error('Enter a local model spec, e.g. ollama:qwen3-vl:8b')
    savePrefs(next)
    stopBrain()
    return publicState()
  })

  ipcMain.handle('wispx:run', async (event, payload: unknown) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const text = typeof p.text === 'string' ? p.text.trim() : ''
    if (!text) throw new Error('Ask Wispx something first')
    if (text.length > 4000) throw new Error('That request is too long')
    const mode = (typeof p.mode === 'string' ? p.mode : 'dry-run') as RunMode
    const confirmLive = p.confirmLive === true
    if (activeRun) throw new Error('Wispx is already working on a task')
    const prefs = loadPrefs()
    const sender = event.sender

    if (mode === 'background' || mode === 'guide') {
      const native = findNative()
      if (!native.path) {
        return {
          ok: false,
          error: 'Background and Guide need the native Rust client (wispx-windows.exe), which is not included in this build.'
        }
      }
      const brain = await ensureBrain(prefs)
      if (!brain.ok) return { ok: false, error: brain.error }
      if (activeRun) return { ok: false, error: 'Wispx is already working on a task' }
      const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
      const cwd = app.getPath('userData')
      mkdirSync(cwd, { recursive: true })
      let child: ChildProcessWithoutNullStreams
      try {
        child = spawn(
          native.path,
          [
            '--brain',
            `ws://127.0.0.1:${brain.port}/v1/session`,
            '--mode',
            mode,
            '--text',
            text,
            '--seconds',
            '120'
          ],
          { cwd, env, windowsHide: true }
        )
      } catch (err) {
        return { ok: false, error: `Could not start the native client: ${(err as Error).message}` }
      }
      activeRun = child
      const maxLine = 4000
      const wire = (stream: NodeJS.ReadableStream, name: 'stdout' | 'stderr') => {
        let buf = ''
        stream.setEncoding('utf8')
        stream.on('data', (chunk: string) => {
          buf += chunk
          let idx: number
          while ((idx = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, idx).replace(/\r$/, '').slice(0, maxLine)
            buf = buf.slice(idx + 1)
            if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'line', stream: name, line })
          }
          if (buf.length > maxLine) buf = buf.slice(-maxLine)
        })
        stream.on('end', () => {
          if (buf.trim() && !sender.isDestroyed()) {
            sender.send('wispx:run-event', { type: 'line', stream: name, line: buf.trim().slice(0, maxLine) })
          }
        })
      }
      wire(child.stdout, 'stdout')
      wire(child.stderr, 'stderr')
      child.on('error', (err) => {
        if (activeRun === child) activeRun = null
        if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'exit', code: -1, error: err.message })
      })
      child.on('close', (code) => {
        if (activeRun === child) activeRun = null
        if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'exit', code: code ?? -1 })
      })
      return { ok: true }
    }

    const cli = findCli()
    if (!cli.path) {
      return { ok: false, error: 'The Wispx brain executable was not found. Reinstall the app or build the brain bundle.' }
    }
    let args: string[]
    try {
      args = buildRunArgs(prefs, text, mode, confirmLive)
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
    const built = buildEnv(prefs)
    if (built.error) return { ok: false, error: built.error }
    const env = built.env
    const cwd = app.getPath('userData')
    mkdirSync(cwd, { recursive: true })
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(cli.path, args, { cwd, env, windowsHide: true })
    } catch (err) {
      return { ok: false, error: `Could not start Wispx: ${(err as Error).message}` }
    }
    activeRun = child
    const maxLine = 4000
    const wire = (stream: NodeJS.ReadableStream, name: 'stdout' | 'stderr') => {
      let buf = ''
      stream.setEncoding('utf8')
      stream.on('data', (chunk: string) => {
        buf += chunk
        let idx: number
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).replace(/\r$/, '').slice(0, maxLine)
          buf = buf.slice(idx + 1)
          if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'line', stream: name, line })
        }
        if (buf.length > maxLine) buf = buf.slice(-maxLine)
      })
      stream.on('end', () => {
        if (buf.trim() && !sender.isDestroyed()) sender.send('wispx:run-event', { type: 'line', stream: name, line: buf.trim().slice(0, maxLine) })
      })
    }
    wire(child.stdout, 'stdout')
    wire(child.stderr, 'stderr')
    child.on('error', (err) => {
      activeRun = null
      if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'exit', code: -1, error: err.message })
    })
    child.on('close', (code) => {
      activeRun = null
      if (!sender.isDestroyed()) sender.send('wispx:run-event', { type: 'exit', code: code ?? -1 })
    })
    return { ok: true }
  })

  ipcMain.handle('wispx:cancel-run', () => {
    if (activeRun) {
      try {
        activeRun.kill()
      } catch {
        /* already gone */
      }
    }
    return true
  })

  ipcMain.handle('wispx:speech-install', (event, rawModel: unknown) => {
    const model = typeof rawModel === 'string' ? rawModel : ''
    if (!SPEECH_MODELS.includes(model)) throw new Error('Unknown speech model')
    if (activeSpeech) throw new Error('A speech model download is already running')
    const cli = findCli()
    if (!cli.path) return { ok: false, error: 'The Wispx brain executable was not found. Reinstall the app.' }
    const cliPath = cli.path
    const sender = event.sender
    const cwd = app.getPath('userData')
    mkdirSync(cwd, { recursive: true })
    const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      let child: ChildProcessWithoutNullStreams
      try {
        child = spawn(cliPath, ['speech-model', 'install', model], { cwd, env, windowsHide: true })
      } catch (err) {
        resolve({ ok: false, error: `Could not start the speech model download: ${(err as Error).message}` })
        return
      }
      activeSpeech = child
      let errorLine = ''
      const wire = (stream: NodeJS.ReadableStream, name: 'stdout' | 'stderr') => {
        let buf = ''
        stream.setEncoding('utf8')
        stream.on('data', (chunk: string) => {
          buf += chunk
          let idx: number
          while ((idx = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, idx).replace(/\r$/, '').trim()
            buf = buf.slice(idx + 1)
            if (!line) continue
            if (line.startsWith('progress ')) {
              const value = Number.parseFloat(line.slice('progress '.length))
              if (!sender.isDestroyed()) {
                sender.send('wispx:speech-event', { type: 'progress', value: Number.isFinite(value) ? value : 0 })
              }
            } else {
              if (line.startsWith('error ')) errorLine = line.slice('error '.length)
              if (!sender.isDestroyed()) sender.send('wispx:speech-event', { type: 'line', stream: name, line })
            }
          }
        })
      }
      wire(child.stdout, 'stdout')
      wire(child.stderr, 'stderr')
      child.on('error', (err) => {
        activeSpeech = null
        resolve({ ok: false, error: err.message })
      })
      child.on('close', (code) => {
        activeSpeech = null
        if (code !== 0) {
          resolve({ ok: false, error: errorLine || 'Could not download the speech model' })
          return
        }
        // Save the choice so wispx run / serve / MCP use the on-device model.
        let save: ChildProcessWithoutNullStreams
        try {
          save = spawn(cliPath, ['config', 'set', 'stt', model], { cwd, env, windowsHide: true })
        } catch (err) {
          resolve({ ok: false, error: `Speech model downloaded but could not be saved: ${(err as Error).message}` })
          return
        }
        let saveErr = ''
        save.stderr.setEncoding('utf8')
        save.stderr.on('data', (chunk: string) => {
          saveErr += chunk
        })
        save.on('error', (err) =>
          resolve({ ok: false, error: `Speech model downloaded but could not be saved: ${err.message}` })
        )
        save.on('close', (saveCode) =>
          resolve(
            saveCode === 0
              ? { ok: true }
              : { ok: false, error: saveErr.trim() || 'Speech model downloaded but could not be saved' }
          )
        )
      })
    })
  })

  ipcMain.handle('wispx:opencode-models', () => {
    const cli = findCli()
    if (!cli.path) {
      return { ok: false, models: [], error: 'The Wispx brain executable was not found. Reinstall the app.' }
    }
    const cwd = app.getPath('userData')
    mkdirSync(cwd, { recursive: true })
    const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    return new Promise<{ ok: boolean; models: { id: string; free: boolean }[]; error?: string }>((resolve) => {
      let child: ChildProcessWithoutNullStreams
      try {
        child = spawn(cli.path as string, ['models', '--provider', 'opencode', '--json'], {
          cwd,
          env,
          windowsHide: true
        })
      } catch (err) {
        resolve({ ok: false, models: [], error: (err as Error).message })
        return
      }
      let out = ''
      let settled = false
      const finish = (result: { ok: boolean; models: { id: string; free: boolean }[]; error?: string }) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(result)
      }
      const timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          /* already gone */
        }
        finish({ ok: false, models: [], error: 'Timed out loading OpenCode models' })
      }, 25000)
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk: string) => {
        out += chunk
      })
      child.on('error', (err) => finish({ ok: false, models: [], error: err.message }))
      child.on('close', () => {
        try {
          const data = JSON.parse(out) as { models?: unknown; error?: unknown }
          const raw = Array.isArray(data.models) ? data.models : []
          const models = raw
            .filter((m): m is { id: string; free?: boolean } => Boolean(m) && typeof m === 'object' && typeof (m as { id?: unknown }).id === 'string')
            .map((m) => ({ id: m.id, free: Boolean(m.free) }))
          if (models.length) finish({ ok: true, models })
          else finish({ ok: false, models: [], error: typeof data.error === 'string' ? data.error : 'No OpenCode models found' })
        } catch {
          finish({ ok: false, models: [], error: 'Could not read the OpenCode model list' })
        }
      })
    })
  })

  ipcMain.handle('wispx:speech-cancel', () => {
    if (activeSpeech) {
      try {
        activeSpeech.kill()
      } catch {
        /* already gone */
      }
    }
    return true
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
  app.on('window-all-closed', () => {})
  app.on('before-quit', () => {
    globalShortcut.unregisterAll()
    tray?.destroy()
    if (activeRun) activeRun.kill()
    if (activeSpeech) activeSpeech.kill()
    stopBrain()
  })
}

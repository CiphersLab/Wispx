import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  nativeImage,
  screen,
  shell,
  safeStorage,
  dialog,
  powerMonitor,
  nativeTheme
} from 'electron'
import { spawn, spawnSync, ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

const APP_ID = 'ai.wispx.app'
const POPOVER_WIDTH = 420
const POPOVER_HEIGHT = 640
const MAX_CHAT_MESSAGES = 80
const MAX_LOG_LINES = 200

type ProviderType = 'demo' | 'opencode' | 'codex' | 'api' | 'local'
type ApiProvider = 'openrouter' | 'openai' | 'anthropic' | 'gemini'
type RunMode = 'dry-run' | 'drive' | 'background' | 'guide'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  mode?: RunMode
  status?: 'running' | 'done' | 'dry-run' | 'stopped' | 'error' | 'info'
  log?: string[]
  routine?: string
  scheduled?: boolean
  ts: number
}

interface PendingConfirm {
  id: number
  command: string
  reason: string
}

interface ChatState {
  messages: ChatMessage[]
  running: boolean
  stopping: boolean
  paused: boolean
  pendingConfirm: PendingConfirm | null
}

interface RoutineRow {
  name: string
  task: string
  mode: string
}

interface TemplateRow {
  id: string
  title: string
  category: string
  description: string
  task: string
  vars: { key: string; label: string; placeholder?: string }[]
  mode: string
}

type Repeat = 'once' | 'daily' | 'weekdays' | 'weekly'

interface Schedule {
  id: string
  routine: string
  at: string // local "YYYY-MM-DDTHH:mm"
  repeat: Repeat
  allowUnattended: boolean
  lastRun?: number
  nextRun?: number | null
  missed?: boolean
}

interface StoredPrefs {
  providerType: ProviderType
  model: string
  apiProvider: ApiProvider
  apiModel: string
  decider: string
  encryptedKey?: string
  configured: boolean
  startAtLogin?: boolean
  theme?: ThemeChoice
}

type ThemeChoice = 'system' | 'dark' | 'light'

const DEFAULT_PREFS: StoredPrefs = {
  providerType: 'demo',
  model: '',
  apiProvider: 'openrouter',
  apiModel: 'anthropic/claude-haiku-5.5',
  decider: 'local',
  configured: false,
  startAtLogin: true,
  theme: 'system'
}

const SCHEDULE_GRACE_MS = 60 * 60 * 1000
const COMMUNITY_INDEX_URL = 'https://raw.githubusercontent.com/CiphersLab/Wispx/main/community/routines/index.json'

const API_DEFAULTS: Record<ApiProvider, { model: string; env: string; label: string }> = {
  openrouter: { model: 'anthropic/claude-haiku-5.5', env: 'OPENROUTER_API_KEY', label: 'OpenRouter' },
  openai: { model: 'gpt-6-luna', env: 'OPENAI_API_KEY', label: 'OpenAI' },
  anthropic: { model: 'claude-haiku-5-5', env: 'ANTHROPIC_API_KEY', label: 'Anthropic' },
  gemini: { model: 'gemini-3.1-flash-lite', env: 'GEMINI_API_KEY', label: 'Gemini' }
}

let popover: BrowserWindow | null = null
let chatWindow: BrowserWindow | null = null
let tray: Tray | null = null
let activeRun: ChildProcessWithoutNullStreams | null = null
let activeAssistantId: string | null = null
let stoppingRun = false
let pausedRun = false
let pendingConfirm: PendingConfirm | null = null
let stoppingTimer: NodeJS.Timeout | null = null
let schedules: Schedule[] = []
let schedulesLoaded = false
let activeSpeech: ChildProcessWithoutNullStreams | null = null
let activeBrain: ChildProcessWithoutNullStreams | null = null
let brainPort = 0
let brainStarting: Promise<{ ok: true; port: number } | { ok: false; error: string }> | null = null
let prefsCache: StoredPrefs | null = null
let popoverPinned = false
let confirmCardOpen = false
let chatMessages: ChatMessage[] = []
let chatLoaded = false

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
  if (!['system', 'dark', 'light'].includes(prefsCache.theme ?? 'system')) prefsCache.theme = 'system'
  return prefsCache
}

function savePrefs(prefs: StoredPrefs): void {
  prefsCache = prefs
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(prefsPath(), JSON.stringify(prefs, null, 2), { encoding: 'utf8' })
}

// ------------------------------------------------------------------ chat + runs
function chatPath(): string {
  return join(app.getPath('userData'), 'chat.json')
}

function ensureChatLoaded(): void {
  if (chatLoaded) return
  chatLoaded = true
  try {
    const raw = JSON.parse(readFileSync(chatPath(), 'utf8')) as unknown
    if (Array.isArray(raw)) {
      chatMessages = raw.filter(
        (m): m is ChatMessage =>
          Boolean(m) && typeof m === 'object' && typeof (m as ChatMessage).id === 'string' && typeof (m as ChatMessage).text === 'string'
      )
      for (const m of chatMessages) if (m.status === 'running') m.status = 'stopped'
    }
  } catch {
    chatMessages = []
  }
}

function saveChat(): void {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(chatPath(), JSON.stringify(chatMessages.slice(-MAX_CHAT_MESSAGES), null, 1), { encoding: 'utf8' })
  } catch {
    /* chat history is best-effort */
  }
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of [popover, chatWindow]) {
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
  }
}

function chatState(): ChatState {
  ensureChatLoaded()
  return {
    messages: chatMessages,
    running: Boolean(activeRun),
    stopping: stoppingRun,
    paused: pausedRun,
    pendingConfirm
  }
}

function broadcastChat(): void {
  broadcast('wispx:chat', chatState())
}

function noteMessage(text: string): void {
  ensureChatLoaded()
  chatMessages.push({ id: `i-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role: 'assistant', text, status: 'info', ts: Date.now() })
  chatMessages = chatMessages.slice(-MAX_CHAT_MESSAGES)
  saveChat()
  broadcastChat()
}

function beginRun(text: string, mode: RunMode, routine?: string, scheduled = false): string {
  ensureChatLoaded()
  const ts = Date.now()
  const suffix = Math.random().toString(36).slice(2, 8)
  const assistantId = `a-${ts}-${suffix}`
  pausedRun = false
  pendingConfirm = null
  chatMessages.push({ id: `u-${ts}-${suffix}`, role: 'user', text, mode, routine, scheduled, ts })
  chatMessages.push({ id: assistantId, role: 'assistant', text: '', mode, status: 'running', log: [], ts: ts + 1 })
  chatMessages = chatMessages.slice(-MAX_CHAT_MESSAGES)
  activeAssistantId = assistantId
  saveChat()
  broadcastChat()
  return assistantId
}

function currentAssistant(): ChatMessage | undefined {
  return chatMessages.find((m) => m.id === activeAssistantId)
}

function appendRunLine(stream: 'stdout' | 'stderr', line: string): void {
  if (stream === 'stdout' && line.startsWith('CONFIRM ')) {
    try {
      const data = JSON.parse(line.slice('CONFIRM '.length)) as { id?: unknown; command?: unknown; reason?: unknown }
      if (typeof data.id === 'number') {
        pendingConfirm = {
          id: data.id,
          command: String(data.command ?? '').slice(0, 300),
          reason: String(data.reason ?? '').slice(0, 300)
        }
        broadcastChat()
        return
      }
    } catch {
      /* not a structured confirmation: keep it as a log line */
    }
  }
  const msg = currentAssistant()
  if (msg) msg.log = [...(msg.log ?? []), line].slice(-MAX_LOG_LINES)
  broadcast('wispx:run-event', { type: 'line', stream, line })
  broadcastChat()
}

function finishRun(code: number | null, error?: string): void {
  if (stoppingTimer) {
    clearTimeout(stoppingTimer)
    stoppingTimer = null
  }
  const msg = currentAssistant()
  if (msg && msg.status === 'running') {
    const log = msg.log ?? []
    const resultLine = [...log].reverse().find((l) => l.startsWith('result:'))
    const failed = Boolean(error) || (code !== null && code !== 0)
    if (failed) {
      msg.status = 'stopped'
      msg.text =
        error ||
        (resultLine ? resultLine.replace(/^result:\s*/, '') : code !== null ? `Stopped (exit ${code})` : 'Stopped')
    } else if (msg.mode === 'dry-run') {
      msg.status = 'dry-run'
      msg.text = resultLine ? resultLine.replace(/^result:\s*/, '') : 'Dry run finished — nothing was clicked or typed.'
    } else {
      msg.status = 'done'
      msg.text = resultLine ? resultLine.replace(/^result:\s*/, '') : 'Done.'
    }
  }
  activeAssistantId = null
  activeRun = null
  stoppingRun = false
  pausedRun = false
  pendingConfirm = null
  saveChat()
  broadcastChat()
  broadcast('wispx:run-event', { type: 'exit', code: code ?? -1, error })
}

/** Windows: child.kill() stops only the PyInstaller bootloader, not the real
 * brain it started, so the whole process tree has to go. */
function killTree(child: ChildProcessWithoutNullStreams): void {
  const pid = child.pid
  if (!pid) return
  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, timeout: 5000 })
    } catch {
      /* already gone */
    }
  } else {
    try {
      child.kill('SIGKILL')
    } catch {
      /* already gone */
    }
  }
}

function requestStopRun(): void {
  const child = activeRun
  if (!child) return
  stoppingRun = true
  pausedRun = false
  pendingConfirm = null
  broadcastChat()
  try {
    child.stdin.write('stop\n')
  } catch {
    /* stdin gone: the tree kill below still stops it */
  }
  if (stoppingTimer) clearTimeout(stoppingTimer)
  stoppingTimer = setTimeout(() => {
    stoppingTimer = null
    if (activeRun === child) killTree(child)
  }, 2500)
}

function setPaused(on: boolean): boolean {
  const child = activeRun
  if (!child || stoppingRun) return pausedRun
  try {
    child.stdin.write(on ? 'pause\n' : 'resume\n')
    pausedRun = on
  } catch {
    /* stdin gone */
  }
  broadcastChat()
  return pausedRun
}

function answerConfirm(id: number, approve: boolean): boolean {
  const child = activeRun
  if (!child || !pendingConfirm || pendingConfirm.id !== id) return false
  try {
    child.stdin.write(`confirm ${id} ${approve ? 'yes' : 'no'}\n`)
    pendingConfirm = null
    broadcastChat()
    return true
  } catch {
    return false
  }
}

function runCliCommand(args: string[], timeoutMs = 15000, input?: string): Promise<{ code: number; out: string; err: string }> {
  const cli = findCli()
  if (!cli.path) return Promise.resolve({ code: -1, out: '', err: 'The Wispx brain executable was not found.' })
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(cli.path as string, args, { cwd: app.getPath('userData'), env, windowsHide: true })
    } catch (err) {
      resolve({ code: -1, out: '', err: (err as Error).message })
      return
    }
    let out = ''
    let errOut = ''
    let settled = false
    const finish = (code: number, error?: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code, out, err: error ?? errOut })
    }
    const timer = setTimeout(() => {
      killTree(child)
      finish(-1, 'Timed out')
    }, timeoutMs)
    try {
      child.stdin.end(input ?? '')
    } catch {
      /* stdin already closed */
    }
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => (out += chunk))
    child.stderr.on('data', (chunk: string) => (errOut += chunk))
    child.on('error', (err) => finish(-1, err.message))
    child.on('close', (code) => finish(code ?? -1))
  })
}

async function designSend(messages: unknown, draft: unknown): Promise<{ ok: boolean; message?: string; ready?: boolean; draft?: unknown; error?: string }> {
  const payload = JSON.stringify({ messages: Array.isArray(messages) ? messages.slice(-16) : [], draft: draft ?? null })
  const res = await runCliCommand(['design', '--json'], 100000, payload)
  try {
    const data = JSON.parse(res.out) as { ok?: boolean; message?: string; ready?: boolean; draft?: unknown; error?: string }
    if (data.ok) {
      return { ok: true, message: String(data.message ?? ''), ready: Boolean(data.ready), draft: data.draft ?? null }
    }
    return { ok: false, error: data.error || 'The task designer could not answer' }
  } catch {
    return { ok: false, error: (res.err || res.out || 'The task designer could not answer').trim().slice(-300) }
  }
}

function designerPath(): string {
  return join(app.getPath('userData'), 'designer.json')
}

function designerGet(): { messages: unknown[]; draft: unknown } {
  try {
    const raw = JSON.parse(readFileSync(designerPath(), 'utf8')) as { messages?: unknown; draft?: unknown }
    return { messages: Array.isArray(raw.messages) ? raw.messages.slice(-16) : [], draft: raw.draft ?? null }
  } catch {
    return { messages: [], draft: null }
  }
}

function designerSave(payload: { messages?: unknown; draft?: unknown }): boolean {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(
      designerPath(),
      JSON.stringify({ messages: Array.isArray(payload.messages) ? payload.messages.slice(-16) : [], draft: payload.draft ?? null }, null, 1),
      { encoding: 'utf8' }
    )
    return true
  } catch {
    return false
  }
}

async function routinesCommand(args: string[]): Promise<{ ok: boolean; routines: RoutineRow[]; error?: string }> {
  const res = await runCliCommand(['routines', '--json', ...args])
  try {
    const data = JSON.parse(res.out) as { ok?: boolean; routines?: unknown; error?: unknown }
    const rows = Array.isArray(data.routines) ? data.routines : []
    const routines = rows
      .filter(
        (r): r is RoutineRow =>
          Boolean(r) && typeof r === 'object' && typeof (r as RoutineRow).name === 'string' && typeof (r as RoutineRow).task === 'string'
      )
      .map((r) => ({ name: r.name, task: r.task, mode: typeof r.mode === 'string' ? r.mode : 'drive' }))
    if (data.ok === false) {
      return { ok: false, routines, error: typeof data.error === 'string' ? data.error : 'Could not update routines' }
    }
    return { ok: true, routines }
  } catch {
    return { ok: false, routines: [], error: (res.err || res.out || 'Could not read routines').trim().slice(-300) }
  }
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
      providerLabel: providerLabel(prefs),
      startAtLogin: prefs.startAtLogin !== false,
      theme: prefs.theme ?? 'system'
    }
  }
}

function themeState(): { theme: ThemeChoice; resolved: 'dark' | 'light' } {
  const theme = loadPrefs().theme ?? 'system'
  return { theme, resolved: nativeTheme.shouldUseDarkColors ? 'dark' : 'light' }
}

function broadcastTheme(): void {
  broadcast('wispx:theme', themeState())
}

function applyTheme(theme: ThemeChoice): void {
  nativeTheme.themeSource = theme
  const resolved = nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  if (chatWindow && !chatWindow.isDestroyed()) chatWindow.setBackgroundColor(resolved === 'dark' ? '#0a0f22' : '#f2f5fd')
  broadcastTheme()
}

function applyLoginItem(enabled: boolean): void {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return
  try {
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] })
  } catch {
    /* best effort: a locked-down machine may refuse the login item */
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
    if (win.webContents.isDevToolsOpened()) return
    if (activeRun || confirmCardOpen || popoverPinned) return
    win.hide()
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

function chatBoundsPath(): string {
  return join(app.getPath('userData'), 'chat-window.json')
}

function createChatWindow(): BrowserWindow {
  let bounds: { x?: number; y?: number; width?: number; height?: number } = {}
  try {
    bounds = JSON.parse(readFileSync(chatBoundsPath(), 'utf8')) as typeof bounds
  } catch {
    bounds = {}
  }
  const win = new BrowserWindow({
    width: typeof bounds.width === 'number' && bounds.width >= 720 ? bounds.width : 1000,
    height: typeof bounds.height === 'number' && bounds.height >= 520 ? bounds.height : 720,
    ...(typeof bounds.x === 'number' && typeof bounds.y === 'number' ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 720,
    minHeight: 520,
    show: false,
    frame: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0f22' : '#f2f5fd',
    title: 'Wispx',
    icon: resourcePath('icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) {
    void win.loadURL(`${devUrl}?window=chat`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { query: { window: 'chat' } })
  }
  win.once('ready-to-show', () => win.show())
  win.on('close', () => {
    try {
      mkdirSync(app.getPath('userData'), { recursive: true })
      writeFileSync(chatBoundsPath(), JSON.stringify(win.getBounds()), { encoding: 'utf8' })
    } catch {
      /* window bounds are best-effort */
    }
  })
  win.on('closed', () => {
    chatWindow = null
  })
  return win
}

function openChatWindow(): void {
  if (!chatWindow || chatWindow.isDestroyed()) chatWindow = createChatWindow()
  else {
    if (chatWindow.isMinimized()) chatWindow.restore()
    chatWindow.show()
    chatWindow.focus()
  }
  if (popover && popover.isVisible()) popover.hide()
}

function createTray(): void {
  const icon = nativeImage.createFromPath(resourcePath('icon.png')).resize({ width: 16, height: 16 })
  tray = new Tray(icon)
  tray.setToolTip('Wispx')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Ask Wispx', click: showPopover },
      { label: 'Open chat window', click: openChatWindow },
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

function buildRunArgs(
  prefs: StoredPrefs,
  text: string,
  mode: RunMode,
  confirmLive: boolean,
  noConfirm = false
): string[] {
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
  if (noConfirm) args.push('--no-confirm')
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
    killTree(brain)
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
        killTree(child)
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

// ------------------------------------------------------------------ launcher
async function launchRun(payload: {
  text: string
  mode: RunMode
  confirmLive?: boolean
  routine?: string
  scheduled?: boolean
  allowUnattended?: boolean
}): Promise<{ ok: boolean; error?: string }> {
  const text = payload.text.trim()
  if (!text) return { ok: false, error: 'Ask Wispx something first' }
  if (text.length > 4000) return { ok: false, error: 'That request is too long' }
  const mode = payload.mode
  const confirmLive = payload.confirmLive === true
  const routine = payload.routine && payload.routine.trim() ? payload.routine.trim().slice(0, 80) : undefined
  const scheduled = payload.scheduled === true
  if (activeRun) return { ok: false, error: 'Wispx is already working on a task' }
  const prefs = loadPrefs()
  const maxLine = 4000

  const wire = (child: ChildProcessWithoutNullStreams) => {
    const wireStream = (stream: NodeJS.ReadableStream, name: 'stdout' | 'stderr') => {
      let buf = ''
      stream.setEncoding('utf8')
      stream.on('data', (chunk: string) => {
        buf += chunk
        let idx: number
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).replace(/\r$/, '').slice(0, maxLine)
          buf = buf.slice(idx + 1)
          appendRunLine(name, line)
        }
        if (buf.length > maxLine) buf = buf.slice(-maxLine)
      })
      stream.on('end', () => {
        if (buf.trim()) appendRunLine(name, buf.trim().slice(0, maxLine))
      })
    }
    wireStream(child.stdout, 'stdout')
    wireStream(child.stderr, 'stderr')
    child.on('error', (err) => {
      if (activeRun === child) finishRun(-1, err.message)
      else broadcast('wispx:run-event', { type: 'exit', code: -1, error: err.message })
    })
    child.on('close', (code) => {
      if (activeRun === child) finishRun(code)
      else broadcast('wispx:run-event', { type: 'exit', code: code ?? -1 })
    })
  }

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
        ['--brain', `ws://127.0.0.1:${brain.port}/v1/session`, '--mode', mode, '--text', text, '--seconds', '120'],
        { cwd, env, windowsHide: true }
      )
    } catch (err) {
      return { ok: false, error: `Could not start the native client: ${(err as Error).message}` }
    }
    beginRun(text, mode, routine, scheduled)
    activeRun = child
    stoppingRun = false
    wire(child)
    return { ok: true }
  }

  const cli = findCli()
  if (!cli.path) {
    return { ok: false, error: 'The Wispx brain executable was not found. Reinstall the app or build the brain bundle.' }
  }
  let args: string[]
  try {
    args = buildRunArgs(prefs, text, mode, confirmLive, scheduled && payload.allowUnattended === true)
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
  const built = buildEnv(prefs)
  if (built.error) return { ok: false, error: built.error }
  const env: NodeJS.ProcessEnv = { ...built.env, WISPX_STOP_ON_STDIN: '1' }
  if (scheduled) env.WISPX_UNATTENDED = '1'
  const cwd = app.getPath('userData')
  mkdirSync(cwd, { recursive: true })
  let child: ChildProcessWithoutNullStreams
  try {
    child = spawn(cli.path, args, { cwd, env, windowsHide: true })
  } catch (err) {
    return { ok: false, error: `Could not start Wispx: ${(err as Error).message}` }
  }
  beginRun(text, mode, routine, scheduled)
  activeRun = child
  stoppingRun = false
  wire(child)
  return { ok: true }
}

// ------------------------------------------------------- templates, share, hub
async function templatesCommand(): Promise<{ ok: boolean; templates: TemplateRow[]; error?: string }> {
  const res = await runCliCommand(['routines', '--json', 'templates'])
  try {
    const data = JSON.parse(res.out) as { ok?: boolean; templates?: unknown }
    const rows = Array.isArray(data.templates) ? data.templates : []
    const templates = rows
      .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object' && typeof (t as { task?: unknown }).task === 'string')
      .map((t) => ({
        id: String(t.id ?? ''),
        title: String(t.title ?? t.name ?? 'Template'),
        category: String(t.category ?? 'Other'),
        description: String(t.description ?? ''),
        task: String(t.task),
        vars: Array.isArray(t.vars)
          ? (t.vars as { key?: unknown; label?: unknown; placeholder?: unknown }[])
              .filter((v) => v && typeof v.key === 'string')
              .map((v) => ({
                key: String(v.key),
                label: String(v.label ?? v.key),
                placeholder: typeof v.placeholder === 'string' ? v.placeholder : ''
              }))
          : [],
        mode: typeof t.mode === 'string' ? t.mode : 'drive'
      }))
    if (!templates.length) return { ok: false, templates: [], error: res.err.trim() || 'No templates found' }
    return { ok: true, templates }
  } catch {
    return { ok: false, templates: [], error: (res.err || res.out || 'Could not read templates').trim().slice(-300) }
  }
}

async function communityList(): Promise<{ ok: boolean; routines: TemplateRow[]; error?: string }> {
  try {
    const res = await fetch(COMMUNITY_INDEX_URL, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return { ok: false, routines: [], error: `Community catalog returned HTTP ${res.status}` }
    const data = (await res.json()) as { routines?: unknown }
    const rows = Array.isArray(data.routines) ? data.routines : []
    const routines = rows
      .filter(
        (r): r is Record<string, unknown> =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof (r as { task?: unknown }).task === 'string' &&
          typeof (r as { name?: unknown }).name === 'string'
      )
      .slice(0, 100)
      .map((r) => ({
        id: `community-${String(r.name)}`,
        title: String(r.name).slice(0, 60),
        category: String(r.category ?? 'Community').slice(0, 40),
        description: String(r.description ?? '').slice(0, 300),
        task: String(r.task).slice(0, 500),
        vars: [],
        mode: r.mode === 'dry-run' ? 'dry-run' : 'drive'
      }))
    return { ok: true, routines }
  } catch (err) {
    return { ok: false, routines: [], error: (err as Error).message || 'Community catalog is not reachable right now' }
  }
}

function dialogParent(): BrowserWindow | undefined {
  if (chatWindow && !chatWindow.isDestroyed()) return chatWindow
  if (popover && !popover.isDestroyed()) return popover
  return undefined
}

async function shareSave(row: Record<string, unknown>): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }> {
  const name = typeof row.name === 'string' ? row.name.trim().slice(0, 60) : ''
  const task = typeof row.task === 'string' ? row.task.trim().slice(0, 500) : ''
  if (!name || !task) return { ok: false, error: 'Routine needs a name and a task' }
  const doc = { format: 'wispx-routine', version: 1, name, task, mode: row.mode === 'dry-run' ? 'dry-run' : 'drive' }
  const picked = await dialog.showSaveDialog(dialogParent() as BrowserWindow, {
    title: 'Share routine',
    defaultPath: `${name.replace(/[^\w\- ]+/g, '').trim() || 'routine'}.wispx.json`,
    filters: [{ name: 'Wispx routine', extensions: ['json'] }]
  })
  if (picked.canceled || !picked.filePath) return { ok: false, canceled: true }
  try {
    writeFileSync(picked.filePath, JSON.stringify(doc, null, 1), { encoding: 'utf8' })
    return { ok: true, path: picked.filePath }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

async function shareOpen(): Promise<{ ok: boolean; text?: string; error?: string }> {
  const picked = await dialog.showOpenDialog(dialogParent() as BrowserWindow, {
    title: 'Import routine',
    filters: [{ name: 'Wispx routine', extensions: ['json'] }],
    properties: ['openFile']
  })
  if (picked.canceled || !picked.filePaths[0]) return { ok: false }
  try {
    const file = picked.filePaths[0]
    const stat = statSync(file)
    if (stat.size > 16 * 1024) return { ok: false, error: 'That file is too large to be a routine share file' }
    return { ok: true, text: readFileSync(file, 'utf8') }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

// ------------------------------------------------------------------ schedules
function schedulesPath(): string {
  return join(app.getPath('userData'), 'schedules.json')
}

function ensureSchedulesLoaded(): void {
  if (schedulesLoaded) return
  schedulesLoaded = true
  try {
    const raw = JSON.parse(readFileSync(schedulesPath(), 'utf8')) as unknown
    schedules = Array.isArray(raw)
      ? raw.filter(
          (s): s is Schedule =>
            Boolean(s) &&
            typeof s === 'object' &&
            typeof (s as Schedule).id === 'string' &&
            typeof (s as Schedule).routine === 'string' &&
            typeof (s as Schedule).at === 'string'
        )
      : []
  } catch {
    schedules = []
  }
}

function saveSchedules(): void {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(schedulesPath(), JSON.stringify(schedules, null, 1), { encoding: 'utf8' })
  } catch {
    /* best effort */
  }
}

function parseAtLocal(at: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec((at || '').trim())
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0)
  return Number.isNaN(d.getTime()) ? null : d
}

function nextOccurrence(s: Schedule, from: number): number | null {
  const base = parseAtLocal(s.at)
  if (!base) return null
  const startMs = base.getTime()
  if (s.repeat === 'once') return startMs > from ? startMs : null
  if (startMs > from) return startMs
  let d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), base.getMinutes(), 0, 0)
  if (d.getTime() <= from) d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, base.getHours(), base.getMinutes(), 0, 0)
  for (let guard = 0; guard < 800; guard++) {
    const day = d.getDay()
    const ok =
      s.repeat === 'daily' ||
      (s.repeat === 'weekdays' && day >= 1 && day <= 5) ||
      (s.repeat === 'weekly' && day === base.getDay())
    if (ok) return d.getTime()
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, base.getHours(), base.getMinutes(), 0, 0)
  }
  return null
}

function scheduleViews() {
  ensureSchedulesLoaded()
  const now = Date.now()
  return schedules.map((s) => ({
    id: s.id,
    routine: s.routine,
    at: s.at,
    repeat: s.repeat,
    allowUnattended: Boolean(s.allowUnattended),
    nextRun: s.nextRun ?? (s.repeat === 'once' && s.lastRun ? null : nextOccurrence(s, now)),
    lastRun: s.lastRun ?? null,
    missed: Boolean(s.missed),
    done: s.repeat === 'once' && Boolean(s.lastRun) && !s.missed
  }))
}

async function saveSchedulePayload(payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string; schedules?: unknown }> {
  ensureSchedulesLoaded()
  const id =
    typeof payload.id === 'string' && payload.id ? payload.id : `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const routine = typeof payload.routine === 'string' ? payload.routine.trim().slice(0, 60) : ''
  const at = typeof payload.at === 'string' ? payload.at.trim() : ''
  const repeat = (['once', 'daily', 'weekdays', 'weekly'] as const).includes(payload.repeat as Repeat)
    ? (payload.repeat as Repeat)
    : null
  if (!routine) return { ok: false, error: 'Choose a routine to schedule' }
  const atDate = parseAtLocal(at)
  if (!atDate) return { ok: false, error: 'Pick a valid date and time' }
  if (!repeat) return { ok: false, error: 'Unknown repeat option' }
  const now = Date.now()
  if (repeat === 'once' && atDate.getTime() <= now) return { ok: false, error: 'Pick a future date and time' }
  const list = await routinesCommand(['list'])
  if (!list.ok || !list.routines.some((r) => r.name.toLowerCase() === routine.toLowerCase())) {
    return { ok: false, error: `No routine named "${routine}"` }
  }
  const entry: Schedule = { id, routine, at, repeat, allowUnattended: payload.allowUnattended === true }
  const next = nextOccurrence(entry, now)
  if (next === null) return { ok: false, error: 'That time is in the past' }
  entry.nextRun = next
  const idx = schedules.findIndex((s) => s.id === id)
  if (idx >= 0) schedules[idx] = entry
  else schedules.push(entry)
  saveSchedules()
  return { ok: true, schedules: scheduleViews() }
}

let scheduleBusy = false

async function schedulerTick(): Promise<void> {
  if (scheduleBusy) return
  scheduleBusy = true
  try {
    ensureSchedulesLoaded()
    const now = Date.now()
    let changed = false
    for (const s of [...schedules]) {
      if (s.nextRun == null) {
        if (s.repeat === 'once' && s.lastRun) continue
        s.nextRun = nextOccurrence(s, now)
        changed = true
      }
      if (s.nextRun == null || s.nextRun > now) continue
      const due = s.nextRun
      const late = now - due
      s.lastRun = now
      s.missed = late > SCHEDULE_GRACE_MS
      if (s.repeat === 'once') s.nextRun = null
      else s.nextRun = nextOccurrence(s, now)
      changed = true
      saveSchedules()
      if (s.missed) {
        noteMessage(`Scheduled "${s.routine}" was missed (due ${new Date(due).toLocaleString()}).`)
        continue
      }
      if (activeRun) {
        noteMessage(`Scheduled "${s.routine}" skipped: Wispx was already working on a task.`)
        continue
      }
      const list = await routinesCommand(['list'])
      const routine = list.ok ? list.routines.find((r) => r.name.toLowerCase() === s.routine.toLowerCase()) : undefined
      if (!routine) {
        noteMessage(`Scheduled "${s.routine}" skipped: the routine no longer exists.`)
        continue
      }
      const started = await launchRun({
        text: routine.task,
        mode: 'drive',
        confirmLive: true,
        routine: routine.name,
        scheduled: true,
        allowUnattended: s.allowUnattended
      })
      if (!started.ok) noteMessage(`Scheduled "${s.routine}" could not start: ${started.error ?? 'unknown error'}`)
    }
    if (changed) saveSchedules()
  } finally {
    scheduleBusy = false
  }
}

function registerIpc(): void {
  ipcMain.handle('wispx:app-info', () => publicState())

  ipcMain.on('wispx:hide', () => popover?.hide())

  ipcMain.handle('wispx:open-chat', () => {
    openChatWindow()
    return true
  })

  ipcMain.handle('wispx:chat-get', () => chatState())

  ipcMain.handle('wispx:chat-clear', () => {
    if (activeRun) return false
    ensureChatLoaded()
    chatMessages = []
    saveChat()
    broadcastChat()
    return true
  })

  ipcMain.on('wispx:set-confirming', (_event, on: unknown) => {
    confirmCardOpen = Boolean(on)
  })

  ipcMain.handle('wispx:get-pin', () => popoverPinned)

  ipcMain.handle('wispx:set-pin', (_event, on: unknown) => {
    popoverPinned = Boolean(on)
    broadcast('wispx:pin', popoverPinned)
    return popoverPinned
  })

  ipcMain.handle('wispx:routines-list', () => routinesCommand(['list']))

  ipcMain.handle('wispx:routines-add', (_event, payload: unknown) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const name = typeof p.name === 'string' ? p.name.trim() : ''
    const task = typeof p.task === 'string' ? p.task.trim() : ''
    const mode = p.mode === 'dry-run' ? 'dry-run' : 'drive'
    if (!name || !task) return { ok: false, routines: [], error: 'Routine needs a name and a task' }
    return routinesCommand(['add', name, task, '--mode', mode])
  })

  ipcMain.handle('wispx:routines-remove', (_event, rawName: unknown) => {
    const name = typeof rawName === 'string' ? rawName.trim() : ''
    if (!name) return { ok: false, routines: [], error: 'Routine name is empty' }
    return routinesCommand(['remove', name])
  })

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
      configured: true,
      startAtLogin: previous.startAtLogin !== false,
      theme: previous.theme ?? 'system'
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

  ipcMain.handle('wispx:run', (_event, payload: unknown) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const mode = (typeof p.mode === 'string' ? p.mode : 'dry-run') as RunMode
    return launchRun({
      text: typeof p.text === 'string' ? p.text : '',
      mode,
      confirmLive: p.confirmLive === true,
      routine: typeof p.routine === 'string' ? p.routine : undefined
    })
  })

  ipcMain.handle('wispx:cancel-run', () => {
    requestStopRun()
    return true
  })

  ipcMain.handle('wispx:set-paused', (_event, on: unknown) => setPaused(Boolean(on)))

  ipcMain.handle('wispx:confirm', (_event, payload: unknown) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const id = typeof p.id === 'number' ? p.id : -1
    return answerConfirm(id, p.approve === true)
  })

  ipcMain.handle('wispx:set-startup', (_event, on: unknown) => {
    const previous = loadPrefs()
    const enabled = Boolean(on)
    savePrefs({ ...previous, startAtLogin: enabled })
    applyLoginItem(enabled)
    return publicState()
  })

  ipcMain.handle('wispx:set-theme', (_event, raw: unknown) => {
    const theme: ThemeChoice = raw === 'dark' || raw === 'light' || raw === 'system' ? raw : 'system'
    const previous = loadPrefs()
    savePrefs({ ...previous, theme })
    applyTheme(theme)
    return publicState()
  })

  ipcMain.handle('wispx:design-send', (_event, payload: unknown) => {
    const p = (payload ?? {}) as Record<string, unknown>
    return designSend(p.messages, p.draft)
  })

  ipcMain.handle('wispx:designer-get', () => designerGet())

  ipcMain.handle('wispx:designer-save', (_event, payload: unknown) =>
    designerSave((payload ?? {}) as Record<string, unknown>)
  )

  ipcMain.handle('wispx:templates', () => templatesCommand())
  ipcMain.handle('wispx:community-list', () => communityList())
  ipcMain.handle('wispx:share-save', (_event, row: unknown) =>
    shareSave((row ?? {}) as Record<string, unknown>)
  )
  ipcMain.handle('wispx:share-open', () => shareOpen())

  ipcMain.handle('wispx:schedules-list', () => {
    ensureSchedulesLoaded()
    return { ok: true, schedules: scheduleViews() }
  })

  ipcMain.handle('wispx:schedules-save', (_event, payload: unknown) =>
    saveSchedulePayload((payload ?? {}) as Record<string, unknown>)
  )

  ipcMain.handle('wispx:schedules-remove', (_event, rawId: unknown) => {
    ensureSchedulesLoaded()
    const id = typeof rawId === 'string' ? rawId : ''
    const before = schedules.length
    schedules = schedules.filter((s) => s.id !== id)
    if (schedules.length !== before) saveSchedules()
    return { ok: schedules.length !== before, schedules: scheduleViews() }
  })

  ipcMain.handle('wispx:schedules-run-now', async (_event, rawId: unknown) => {
    ensureSchedulesLoaded()
    const id = typeof rawId === 'string' ? rawId : ''
    const sched = schedules.find((s) => s.id === id)
    if (!sched) return { ok: false, error: 'That schedule no longer exists' }
    if (activeRun) return { ok: false, error: 'Wispx is already working on a task' }
    const list = await routinesCommand(['list'])
    const routine = list.ok ? list.routines.find((r) => r.name.toLowerCase() === sched.routine.toLowerCase()) : undefined
    if (!routine) return { ok: false, error: `No routine named "${sched.routine}"` }
    return launchRun({ text: routine.task, mode: 'drive', confirmLive: true, routine: routine.name })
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
        killTree(child)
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
      killTree(activeSpeech)
      activeSpeech = null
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
    applyLoginItem(loadPrefs().startAtLogin !== false)
    applyTheme(loadPrefs().theme ?? 'system')
    nativeTheme.on('updated', () => broadcastTheme())
    void schedulerTick()
    setInterval(() => void schedulerTick(), 15000)
    powerMonitor.on('resume', () => {
      setTimeout(() => void schedulerTick(), 2000)
    })
  })
  app.on('activate', showPopover)
  app.on('window-all-closed', () => {})
  app.on('before-quit', () => {
    globalShortcut.unregisterAll()
    tray?.destroy()
    if (stoppingTimer) clearTimeout(stoppingTimer)
    if (activeRun) {
      try {
        activeRun.stdin.write('stop\n')
      } catch {
        /* stdin already closed */
      }
      killTree(activeRun)
      activeRun = null
    }
    if (activeSpeech) killTree(activeSpeech)
    activeSpeech = null
    stopBrain()
  })
}

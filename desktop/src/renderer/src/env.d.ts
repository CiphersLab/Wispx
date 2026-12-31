/// <reference types="vite/client" />

type ProviderType = 'demo' | 'opencode' | 'codex' | 'api' | 'local'
type ApiProvider = 'openrouter' | 'openai' | 'anthropic' | 'gemini'
type ChatMode = 'dry-run' | 'drive' | 'background' | 'guide'

interface WispxAppInfo {
  version: string
  platform: string
  electron: string
  cli: { available: boolean; path: string }
  native: { available: boolean; path: string }
  prefs: {
    providerType: ProviderType
    model: string
    apiProvider: ApiProvider
    apiModel: string
    decider: string
    configured: boolean
    keyStored: boolean
    providerSpec: string
    providerLabel: string
    startAtLogin: boolean
    theme: 'system' | 'dark' | 'light'
  }
}

interface WispxThemeState {
  theme: 'system' | 'dark' | 'light'
  resolved: 'dark' | 'light'
}

interface WispxDesignMessage {
  role: 'user' | 'assistant'
  content: string
}

interface WispxDesignDraft {
  name: string
  description: string
  task: string
  vars: { key: string; label: string; placeholder?: string }[]
}

interface WispxDesignReply {
  ok: boolean
  message?: string
  ready?: boolean
  draft?: WispxDesignDraft | null
  error?: string
}

interface WispxRunEvent {
  type: 'line' | 'exit'
  stream?: 'stdout' | 'stderr'
  line?: string
  code?: number
  error?: string
}

interface WispxChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  mode?: ChatMode
  status?: 'running' | 'done' | 'dry-run' | 'stopped' | 'error' | 'info'
  log?: string[]
  routine?: string
  scheduled?: boolean
  ts: number
}

interface WispxPendingConfirm {
  id: number
  command: string
  reason: string
}

interface WispxChatState {
  messages: WispxChatMessage[]
  running: boolean
  stopping: boolean
  paused: boolean
  pendingConfirm: WispxPendingConfirm | null
}

interface WispxRoutine {
  name: string
  task: string
  mode: string
}

interface WispxRoutinesResult {
  ok: boolean
  routines: WispxRoutine[]
  error?: string
}

interface WispxTemplate {
  id: string
  title: string
  category: string
  description: string
  task: string
  vars: { key: string; label: string; placeholder?: string }[]
  mode: string
}

interface WispxTemplateResult {
  ok: boolean
  templates: WispxTemplate[]
  error?: string
}

interface WispxCommunityResult {
  ok: boolean
  routines: WispxTemplate[]
  error?: string
}

type WispxRepeat = 'once' | 'daily' | 'weekdays' | 'weekly'

interface WispxSchedule {
  id: string
  routine: string
  at: string
  repeat: WispxRepeat
  allowUnattended: boolean
  nextRun: number | null
  lastRun: number | null
  missed: boolean
  done: boolean
}

interface WispxSchedulesResult {
  ok: boolean
  schedules?: WispxSchedule[]
  error?: string
}

interface WispxSpeechEvent {
  type: 'progress' | 'line'
  value?: number
  stream?: 'stdout' | 'stderr'
  line?: string
}

interface WispxOpenCodeModels {
  ok: boolean
  models: { id: string; free: boolean }[]
  error?: string
}

interface WispxBridge {
  windowKind: 'popover' | 'chat'
  info(): Promise<WispxAppInfo>
  getState(): Promise<WispxAppInfo>
  savePrefs(payload: {
    providerType: ProviderType
    model?: string
    apiProvider?: ApiProvider
    apiModel?: string
    apiKey?: string
  }): Promise<WispxAppInfo>
  runTask(payload: {
    text: string
    mode: ChatMode
    confirmLive?: boolean
    routine?: string
  }): Promise<{ ok: boolean; error?: string }>
  cancelRun(): Promise<boolean>
  setPaused(on: boolean): Promise<boolean>
  confirmAction(id: number, approve: boolean): Promise<boolean>
  setStartup(on: boolean): Promise<WispxAppInfo>
  setTheme(theme: 'system' | 'dark' | 'light'): Promise<WispxAppInfo>
  onTheme(callback: (state: WispxThemeState) => void): () => void
  designSend(messages: WispxDesignMessage[], draft: WispxDesignDraft | null): Promise<WispxDesignReply>
  designerGet(): Promise<{ messages: WispxDesignMessage[]; draft: WispxDesignDraft | null }>
  designerSave(payload: { messages: WispxDesignMessage[]; draft: WispxDesignDraft | null }): Promise<boolean>
  templates(): Promise<WispxTemplateResult>
  communityList(): Promise<WispxCommunityResult>
  shareSave(row: { name: string; task: string; mode?: string }): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  shareOpen(): Promise<{ ok: boolean; text?: string; error?: string }>
  schedulesList(): Promise<WispxSchedulesResult>
  scheduleSave(payload: {
    id?: string
    routine: string
    at: string
    repeat: WispxRepeat
    allowUnattended: boolean
  }): Promise<WispxSchedulesResult>
  scheduleRemove(id: string): Promise<WispxSchedulesResult>
  scheduleRunNow(id: string): Promise<{ ok: boolean; error?: string }>
  onRunEvent(callback: (event: WispxRunEvent) => void): () => void
  chatGet(): Promise<WispxChatState>
  chatClear(): Promise<boolean>
  onChat(callback: (state: WispxChatState) => void): () => void
  openChatWindow(): Promise<boolean>
  setConfirming(on: boolean): void
  getPin(): Promise<boolean>
  setPin(on: boolean): Promise<boolean>
  onPin(callback: (pinned: boolean) => void): () => void
  routinesList(): Promise<WispxRoutinesResult>
  routineAdd(name: string, task: string, mode?: string): Promise<WispxRoutinesResult>
  routineRemove(name: string): Promise<WispxRoutinesResult>
  speechInstall(model: string): Promise<{ ok: boolean; error?: string }>
  speechCancel(): Promise<boolean>
  onSpeechEvent(callback: (event: WispxSpeechEvent) => void): () => void
  opencodeModels(): Promise<WispxOpenCodeModels>
  hide(): void
  openExternal(url: string): Promise<boolean>
}

interface Window {
  wispx?: WispxBridge
}

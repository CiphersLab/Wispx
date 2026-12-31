import { contextBridge, ipcRenderer } from 'electron'

export interface AppInfo {
  version: string
  platform: NodeJS.Platform
  electron: string
  cli: { available: boolean; path: string }
  native: { available: boolean; path: string }
  prefs: {
    providerType: 'demo' | 'opencode' | 'codex' | 'api' | 'local'
    model: string
    apiProvider: 'openrouter' | 'openai' | 'anthropic' | 'gemini'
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

export interface ThemeState {
  theme: 'system' | 'dark' | 'light'
  resolved: 'dark' | 'light'
}

export interface DesignMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface DesignDraft {
  name: string
  description: string
  task: string
  vars: { key: string; label: string; placeholder?: string }[]
}

export interface DesignReply {
  ok: boolean
  message?: string
  ready?: boolean
  draft?: DesignDraft | null
  error?: string
}

export interface SavePrefsPayload {
  providerType: AppInfo['prefs']['providerType']
  model?: string
  apiProvider?: AppInfo['prefs']['apiProvider']
  apiModel?: string
  apiKey?: string
}

export interface RunRequest {
  text: string
  mode: 'dry-run' | 'drive' | 'background' | 'guide'
  confirmLive?: boolean
  routine?: string
}

export interface RunEvent {
  type: 'line' | 'exit'
  stream?: 'stdout' | 'stderr'
  line?: string
  code?: number
  error?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  mode?: 'dry-run' | 'drive' | 'background' | 'guide'
  status?: 'running' | 'done' | 'dry-run' | 'stopped' | 'error' | 'info'
  log?: string[]
  routine?: string
  scheduled?: boolean
  ts: number
}

export interface PendingConfirm {
  id: number
  command: string
  reason: string
}

export interface ChatState {
  messages: ChatMessage[]
  running: boolean
  stopping: boolean
  paused: boolean
  pendingConfirm: PendingConfirm | null
}

export interface RoutineRow {
  name: string
  task: string
  mode: string
}

export interface TemplateRow {
  id: string
  title: string
  category: string
  description: string
  task: string
  vars: { key: string; label: string; placeholder?: string }[]
  mode: string
}

export interface TemplateResult {
  ok: boolean
  templates: TemplateRow[]
  error?: string
}

export interface CommunityResult {
  ok: boolean
  routines: TemplateRow[]
  error?: string
}

export interface ScheduleRow {
  id: string
  routine: string
  at: string
  repeat: 'once' | 'daily' | 'weekdays' | 'weekly'
  allowUnattended: boolean
  nextRun: number | null
  lastRun: number | null
  missed: boolean
  done: boolean
}

export interface SchedulesResult {
  ok: boolean
  schedules?: ScheduleRow[]
  error?: string
}

export interface RoutinesResult {
  ok: boolean
  routines: RoutineRow[]
  error?: string
}

export interface SpeechEvent {
  type: 'progress' | 'line'
  value?: number
  stream?: 'stdout' | 'stderr'
  line?: string
}

export interface SpeechResult {
  ok: boolean
  error?: string
}

export interface OpenCodeModel {
  id: string
  free: boolean
}

export interface OpenCodeModelsResult {
  ok: boolean
  models: OpenCodeModel[]
  error?: string
}

const windowKind: 'popover' | 'chat' =
  new URLSearchParams(window.location.search).get('window') === 'chat' ? 'chat' : 'popover'

const api = {
  windowKind,
  info: (): Promise<AppInfo> => ipcRenderer.invoke('wispx:app-info'),
  getState: (): Promise<AppInfo> => ipcRenderer.invoke('wispx:get-state'),
  savePrefs: (payload: SavePrefsPayload): Promise<AppInfo> => ipcRenderer.invoke('wispx:save-prefs', payload),
  runTask: (payload: RunRequest): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('wispx:run', payload),
  cancelRun: (): Promise<boolean> => ipcRenderer.invoke('wispx:cancel-run'),
  setPaused: (on: boolean): Promise<boolean> => ipcRenderer.invoke('wispx:set-paused', on),
  confirmAction: (id: number, approve: boolean): Promise<boolean> =>
    ipcRenderer.invoke('wispx:confirm', { id, approve }),
  setStartup: (on: boolean): Promise<AppInfo> => ipcRenderer.invoke('wispx:set-startup', on),
  setTheme: (theme: 'system' | 'dark' | 'light'): Promise<AppInfo> => ipcRenderer.invoke('wispx:set-theme', theme),
  onTheme: (callback: (state: ThemeState) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, state: ThemeState) => callback(state)
    ipcRenderer.on('wispx:theme', listener)
    return () => ipcRenderer.removeListener('wispx:theme', listener)
  },
  designSend: (messages: DesignMessage[], draft: DesignDraft | null): Promise<DesignReply> =>
    ipcRenderer.invoke('wispx:design-send', { messages, draft }),
  designerGet: (): Promise<{ messages: DesignMessage[]; draft: DesignDraft | null }> =>
    ipcRenderer.invoke('wispx:designer-get'),
  designerSave: (payload: { messages: DesignMessage[]; draft: DesignDraft | null }): Promise<boolean> =>
    ipcRenderer.invoke('wispx:designer-save', payload),
  templates: (): Promise<TemplateResult> => ipcRenderer.invoke('wispx:templates'),
  communityList: (): Promise<CommunityResult> => ipcRenderer.invoke('wispx:community-list'),
  shareSave: (row: { name: string; task: string; mode?: string }): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }> =>
    ipcRenderer.invoke('wispx:share-save', row),
  shareOpen: (): Promise<{ ok: boolean; text?: string; error?: string }> => ipcRenderer.invoke('wispx:share-open'),
  schedulesList: (): Promise<SchedulesResult> => ipcRenderer.invoke('wispx:schedules-list'),
  scheduleSave: (payload: {
    id?: string
    routine: string
    at: string
    repeat: 'once' | 'daily' | 'weekdays' | 'weekly'
    allowUnattended: boolean
  }): Promise<SchedulesResult> => ipcRenderer.invoke('wispx:schedules-save', payload),
  scheduleRemove: (id: string): Promise<SchedulesResult> => ipcRenderer.invoke('wispx:schedules-remove', id),
  scheduleRunNow: (id: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('wispx:schedules-run-now', id),
  onRunEvent: (callback: (event: RunEvent) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, event: RunEvent) => callback(event)
    ipcRenderer.on('wispx:run-event', listener)
    return () => ipcRenderer.removeListener('wispx:run-event', listener)
  },
  chatGet: (): Promise<ChatState> => ipcRenderer.invoke('wispx:chat-get'),
  chatClear: (): Promise<boolean> => ipcRenderer.invoke('wispx:chat-clear'),
  onChat: (callback: (state: ChatState) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, state: ChatState) => callback(state)
    ipcRenderer.on('wispx:chat', listener)
    return () => ipcRenderer.removeListener('wispx:chat', listener)
  },
  openChatWindow: (): Promise<boolean> => ipcRenderer.invoke('wispx:open-chat'),
  setConfirming: (on: boolean): void => {
    ipcRenderer.send('wispx:set-confirming', on)
  },
  getPin: (): Promise<boolean> => ipcRenderer.invoke('wispx:get-pin'),
  setPin: (on: boolean): Promise<boolean> => ipcRenderer.invoke('wispx:set-pin', on),
  onPin: (callback: (pinned: boolean) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, pinned: boolean) => callback(pinned)
    ipcRenderer.on('wispx:pin', listener)
    return () => ipcRenderer.removeListener('wispx:pin', listener)
  },
  routinesList: (): Promise<RoutinesResult> => ipcRenderer.invoke('wispx:routines-list'),
  routineAdd: (name: string, task: string, mode?: string): Promise<RoutinesResult> =>
    ipcRenderer.invoke('wispx:routines-add', { name, task, mode }),
  routineRemove: (name: string): Promise<RoutinesResult> => ipcRenderer.invoke('wispx:routines-remove', name),
  speechInstall: (model: string): Promise<SpeechResult> => ipcRenderer.invoke('wispx:speech-install', model),
  speechCancel: (): Promise<boolean> => ipcRenderer.invoke('wispx:speech-cancel'),
  opencodeModels: (): Promise<OpenCodeModelsResult> => ipcRenderer.invoke('wispx:opencode-models'),
  onSpeechEvent: (callback: (event: SpeechEvent) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, event: SpeechEvent) => callback(event)
    ipcRenderer.on('wispx:speech-event', listener)
    return () => ipcRenderer.removeListener('wispx:speech-event', listener)
  },
  hide: (): void => ipcRenderer.send('wispx:hide'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('wispx:open-external', url)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('wispx', api)
} else {
  window.wispx = api
}

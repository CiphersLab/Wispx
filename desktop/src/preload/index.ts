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
  }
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
}

export interface RunEvent {
  type: 'line' | 'exit'
  stream?: 'stdout' | 'stderr'
  line?: string
  code?: number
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

const api = {
  info: (): Promise<AppInfo> => ipcRenderer.invoke('wispx:app-info'),
  getState: (): Promise<AppInfo> => ipcRenderer.invoke('wispx:get-state'),
  savePrefs: (payload: SavePrefsPayload): Promise<AppInfo> => ipcRenderer.invoke('wispx:save-prefs', payload),
  runTask: (payload: RunRequest): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('wispx:run', payload),
  cancelRun: (): Promise<boolean> => ipcRenderer.invoke('wispx:cancel-run'),
  onRunEvent: (callback: (event: RunEvent) => void): (() => void) => {
    const listener = (_ipc: Electron.IpcRendererEvent, event: RunEvent) => callback(event)
    ipcRenderer.on('wispx:run-event', listener)
    return () => ipcRenderer.removeListener('wispx:run-event', listener)
  },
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

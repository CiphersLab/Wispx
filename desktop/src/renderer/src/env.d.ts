/// <reference types="vite/client" />

type ProviderType = 'demo' | 'opencode' | 'codex' | 'api' | 'local'
type ApiProvider = 'openrouter' | 'openai' | 'anthropic' | 'gemini'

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
  }
}

interface WispxRunEvent {
  type: 'line' | 'exit'
  stream?: 'stdout' | 'stderr'
  line?: string
  code?: number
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
    mode: 'dry-run' | 'drive' | 'background' | 'guide'
    confirmLive?: boolean
  }): Promise<{ ok: boolean; error?: string }>
  cancelRun(): Promise<boolean>
  onRunEvent(callback: (event: WispxRunEvent) => void): () => void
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

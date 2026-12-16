/// <reference types="vite/client" />

interface WispxBridge {
  info(): Promise<{ version: string; platform: string; electron: string }>
  hide(): void
  openExternal(url: string): Promise<boolean>
}

interface Window {
  wispx?: WispxBridge
}

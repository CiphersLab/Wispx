import { contextBridge, ipcRenderer } from 'electron'

export interface AppInfo {
  version: string
  platform: NodeJS.Platform
  electron: string
}

const api = {
  info: (): Promise<AppInfo> => ipcRenderer.invoke('wispx:app-info'),
  hide: (): void => ipcRenderer.send('wispx:hide'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('wispx:open-external', url)
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('wispx', api)
} else {
  window.wispx = api
}

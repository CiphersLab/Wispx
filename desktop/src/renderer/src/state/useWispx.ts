import { useCallback, useEffect, useState } from 'react'
import { cleanError } from '../lib/format'
import type { OpenCodeModel } from '../components/OpenCodeModelField'

const EMPTY_CHAT: WispxChatState = { messages: [], running: false, stopping: false, paused: false, pendingConfirm: null }

/** App info, prefs, chat stream, pin and theme: everything that mirrors main-process state. */
export function useWispx() {
  const [info, setInfo] = useState<WispxAppInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [chat, setChat] = useState<WispxChatState>(EMPTY_CHAT)
  const [pinned, setPinned] = useState(false)
  const [themeState, setThemeState] = useState<WispxThemeState>({ theme: 'system', resolved: 'dark' })

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = (s: WispxThemeState) => {
      setThemeState(s)
      document.documentElement.dataset.theme = s.resolved
    }
    window.wispx
      ?.getState()
      .then((next) => {
        setInfo(next)
        applyTheme({ theme: next.prefs.theme, resolved: mq.matches ? 'dark' : 'light' })
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true))
    if (!window.wispx) setLoaded(true)
    window.wispx?.chatGet().then(setChat).catch(() => undefined)
    window.wispx?.getPin().then(setPinned).catch(() => undefined)
    const offChat = window.wispx?.onChat((next) => setChat(next))
    const offPin = window.wispx?.onPin((next) => setPinned(next))
    const offTheme = window.wispx?.onTheme((s) => applyTheme(s))
    return () => {
      offChat?.()
      offPin?.()
      offTheme?.()
    }
  }, [])

  const setThemeChoice = useCallback(async (choice: 'system' | 'dark' | 'light') => {
    const next = await window.wispx?.setTheme(choice)
    if (next) setInfo(next)
  }, [])

  const toggleStartup = useCallback(async (on: boolean) => {
    const next = await window.wispx?.setStartup(on)
    if (next) setInfo(next)
  }, [])

  const savePrefs = useCallback(async (payload: Parameters<WispxBridge['savePrefs']>[0]) => {
    const next = await window.wispx?.savePrefs(payload)
    if (!next) throw new Error('Could not save settings')
    setInfo(next)
    return next
  }, [])

  return {
    info,
    loaded,
    chat,
    pinned,
    themeState,
    setThemeChoice,
    toggleStartup,
    savePrefs,
    togglePin: () => void window.wispx?.setPin(!pinned)
  }
}

export function useOpencodeModels() {
  const [models, setModels] = useState<OpenCodeModel[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await window.wispx?.opencodeModels()
      if (!res) throw new Error('OpenCode models are not available in this build')
      if (res.ok) {
        setModels(res.models)
      } else {
        setModels([])
        setError(res.error || 'Could not load OpenCode models')
      }
    } catch (err) {
      setModels([])
      setError(cleanError(err))
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { models, busy, error, reload: load }
}

export function useVoiceInstall() {
  const [busy, setBusy] = useState(false)
  const [spec, setSpec] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const install = useCallback(async (model: string): Promise<boolean> => {
    setError(null)
    setSpec(model)
    setBusy(true)
    setProgress(0)
    const off = window.wispx?.onSpeechEvent((event) => {
      if (event.type === 'progress' && typeof event.value === 'number') {
        setProgress(Math.max(0, Math.min(1, event.value)))
      }
    })
    try {
      const res = await window.wispx?.speechInstall(model)
      if (!res || !res.ok) throw new Error(res?.error || 'Could not download the speech model')
      setProgress(1)
      return true
    } catch (err) {
      setError(cleanError(err))
      return false
    } finally {
      off?.()
      setBusy(false)
    }
  }, [])

  const cancel = useCallback(async () => {
    await window.wispx?.speechCancel()
  }, [])

  return { busy, spec, progress, error, setError, install, cancel }
}

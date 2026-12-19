import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import icon from './assets/wispx-icon.png'
import logoDark from './assets/wispx-logo-dark.png'

type Mode = 'dry-run' | 'drive' | 'background' | 'guide'
type View = 'main' | 'settings' | 'onboarding' | 'voice'
type ProviderType = 'demo' | 'opencode' | 'codex' | 'api' | 'local'
type ApiProvider = 'openrouter' | 'openai' | 'anthropic' | 'gemini'

interface AppInfo {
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

const MODES: { id: Mode; label: string; blurb: string; needsNative?: boolean }[] = [
  { id: 'dry-run', label: 'Dry run', blurb: 'Plans every step and shows where it would act. Clicks nothing.' },
  {
    id: 'background',
    label: 'Background',
    blurb: 'Acts inside the target app without moving your pointer. Esc twice stops.',
    needsNative: true
  },
  { id: 'drive', label: 'Drive', blurb: 'Uses your real mouse and keyboard. Esc twice stops.' },
  {
    id: 'guide',
    label: 'Guide',
    blurb: 'Explains and points without acting. Esc twice stops.',
    needsNative: true
  }
]

const API_PROVIDERS: { id: ApiProvider; label: string; model: string; placeholder: string }[] = [
  { id: 'openrouter', label: 'OpenRouter', model: 'anthropic/claude-haiku-5.5', placeholder: 'anthropic/claude-haiku-5.5' },
  { id: 'openai', label: 'OpenAI', model: 'gpt-6-luna', placeholder: 'gpt-6-luna' },
  { id: 'anthropic', label: 'Anthropic', model: 'claude-haiku-5-5', placeholder: 'claude-haiku-5-5' },
  { id: 'gemini', label: 'Gemini', model: 'gemini-3.1-flash-lite', placeholder: 'gemini-3.1-flash-lite' }
]

const VOICE_MODELS: { id: string; title: string; size: string; note: string }[] = [
  {
    id: 'parakeet:v3',
    title: 'Parakeet v3',
    size: '~670 MB',
    note: 'English plus 24 European languages. Recommended, no key needed.'
  },
  {
    id: 'whisper:small',
    title: 'Whisper small',
    size: '~250 MB',
    note: '99 languages, smaller download. No key needed.'
  }
]

interface OpenCodeModel {
  id: string
  free: boolean
}

function OpenCodeModelField(props: {
  value: string
  onChange: (value: string) => void
  models: OpenCodeModel[]
  busy: boolean
  error: string | null
  onRetry: () => void
}) {
  const { value, onChange, models, busy, error, onRetry } = props
  const free = models.filter((m) => m.free)
  const other = models.filter((m) => !m.free)
  const known = models.some((m) => m.id === value)
  let note: string
  if (error) {
    note = ''
  } else if (models.length) {
    note = `${models.length} models available to your OpenCode login (${free.length} free), from \`opencode models\`.`
  } else if (busy) {
    note = 'Loading models available to your OpenCode login…'
  } else {
    note = 'Leave it on OpenCode default, or retry after signing in with `opencode auth login`.'
  }
  return (
    <label className="field">
      <span>OpenCode model</span>
      <select
        className="field-input select-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={busy}
        aria-label="OpenCode model"
      >
        <option value="">{busy ? 'Loading models…' : 'OpenCode default (from your login)'}</option>
        {value && !known ? <option value={value}>{value}</option> : null}
        {free.length > 0 && (
          <optgroup label={`Free models (${free.length})`}>
            {free.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </optgroup>
        )}
        {other.length > 0 && (
          <optgroup label={`Available on your OpenCode plan (${other.length})`}>
            {other.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      {error ? (
        <small>
          Could not load OpenCode models: {error}{' '}
          <button type="button" className="link-button" onClick={onRetry}>
            Retry
          </button>
        </small>
      ) : (
        <small>{note}</small>
      )}
    </label>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.35a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.64 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.64a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.65a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.36 9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.97z" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  )
}

const PROVIDER_OPTIONS: { id: ProviderType; title: string; note: string }[] = [
  { id: 'demo', title: 'Demo (free)', note: 'Scripted offline model. No account, no key, no network.' },
  { id: 'opencode', title: 'OpenCode', note: 'Uses the OpenCode login already on this computer.' },
  { id: 'codex', title: 'Codex (ChatGPT plan)', note: 'Uses your signed-in Codex CLI. Works on Windows, macOS and Linux.' },
  { id: 'api', title: 'API key', note: 'OpenRouter, OpenAI, Anthropic or Gemini. Stored encrypted in the OS.' },
  { id: 'local', title: 'Local model', note: 'Ollama, LM Studio or vLLM. Everything stays on your machine.' }
]

function logInteresting(line: string): boolean {
  if (/^\s/.test(line) && !/^\s*(result|error|Error|Traceback)/.test(line)) return false
  if (/\[\s*\d+\.\d+\]/.test(line)) {
    return /(task:|cmd |result:|provider=|capture:|error|Error|Traceback|cannot|needs|FAIL|stopped)/.test(line)
  }
  return /(error|Error|Traceback|not found|cannot|needs|FAIL|Install|install|provider|OpenCode|codex|missing)/.test(line)
}

export default function App() {
  const [view, setView] = useState<View>('onboarding')
  const [state, setState] = useState<AppInfo | null>(null)
  const [mode, setMode] = useState<Mode>('dry-run')
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [running, setRunning] = useState(false)
  const [lines, setLines] = useState<string[]>([])
  const [exit, setExit] = useState<{ code: number; error?: string } | null>(null)
  const [pendingLive, setPendingLive] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const logRef = useRef<HTMLDivElement>(null)

  // onboarding + settings form state
  const [providerType, setProviderType] = useState<ProviderType>('demo')
  const [model, setModel] = useState('')
  const [apiProvider, setApiProvider] = useState<ApiProvider>('openrouter')
  const [apiModel, setApiModel] = useState('anthropic/claude-haiku-5.5')
  const [apiKey, setApiKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceSpec, setVoiceSpec] = useState('')
  const [voiceProgress, setVoiceProgress] = useState(0)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const [ocModels, setOcModels] = useState<OpenCodeModel[]>([])
  const [ocModelsBusy, setOcModelsBusy] = useState(false)
  const [ocModelsError, setOcModelsError] = useState<string | null>(null)

  const applyState = useCallback((next: AppInfo) => {
    setState(next)
    const p = next.prefs
    setProviderType(p.providerType)
    setModel(p.model)
    setApiProvider(p.apiProvider)
    setApiModel(p.apiModel || API_PROVIDERS.find((a) => a.id === p.apiProvider)?.model || '')
    setView(p.configured ? 'main' : 'onboarding')
  }, [])

  useEffect(() => {
    window.wispx?.getState().then(applyState).catch(() => undefined)
    const off = window.wispx?.onRunEvent((event) => {
      if (event.type === 'line' && typeof event.line === 'string') {
        setLines((prev) => [...prev.slice(-199), event.line as string])
      } else if (event.type === 'exit') {
        setRunning(false)
        setExit({ code: event.code ?? -1, error: event.error })
      }
    })
    return () => {
      off?.()
    }
  }, [applyState])

  const loadOpencodeModels = useCallback(async () => {
    setOcModelsBusy(true)
    setOcModelsError(null)
    try {
      const res = await window.wispx?.opencodeModels()
      if (!res) throw new Error('OpenCode models are not available in this build')
      if (res.ok) {
        setOcModels(res.models)
      } else {
        setOcModels([])
        setOcModelsError(res.error || 'Could not load OpenCode models')
      }
    } catch (err) {
      setOcModels([])
      setOcModelsError(
        (err as Error).message.replace(/^Error invoking remote method '[^']+': /, '').replace(/^Error: /, '')
      )
    } finally {
      setOcModelsBusy(false)
    }
  }, [])

  useEffect(() => {
    void loadOpencodeModels()
  }, [loadOpencodeModels])

  useEffect(() => {
    if (view === 'main') inputRef.current?.focus()
  }, [view])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [lines])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setListening(false)
        setPendingLive(null)
        if (view === 'settings' && state?.prefs.configured) setView('main')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, state])

  const nativeReady = state?.native.available ?? false
  const modes = useMemo(
    () => MODES.map((m) => ({ ...m, available: !m.needsNative || nativeReady })),
    [nativeReady]
  )

  const startRun = useCallback(async (request: string, runMode: Mode, confirmLive: boolean) => {
    setNotice(null)
    setLines([])
    setExit(null)
    setRunning(true)
    try {
      const res = await window.wispx?.runTask({ text: request, mode: runMode, confirmLive })
      if (!res || !res.ok) {
        setRunning(false)
        setExit({ code: -1, error: res?.error || 'Could not start the task' })
      }
    } catch (err) {
      setRunning(false)
      setExit({ code: -1, error: (err as Error).message })
    }
  }, [])

  const handleSubmit = useCallback(
    (event?: React.FormEvent) => {
      event?.preventDefault()
      const request = text.trim()
      if (!request || running) return
      if (mode === 'drive') {
        setPendingLive(request)
        return
      }
      if (!modes.find((m) => m.id === mode)?.available) return
      setText('')
      void startRun(request, mode, false)
    },
    [mode, modes, running, startRun, text]
  )

  const confirmLiveRun = useCallback(() => {
    if (!pendingLive) return
    const request = pendingLive
    setPendingLive(null)
    setText('')
    void startRun(request, 'drive', true)
  }, [pendingLive, startRun])

  const cancelRun = useCallback(async () => {
    await window.wispx?.cancelRun()
  }, [])

  const saveSettings = useCallback(async () => {
    setFormError(null)
    setSaving(true)
    try {
      const next = await window.wispx?.savePrefs({ providerType, model, apiProvider, apiModel, apiKey: apiKey.trim() ? apiKey : undefined })
      if (!next) throw new Error('Could not save settings')
      setApiKey('')
      setState(next)
      setView('main')
      setSavedFlash(true)
      setTimeout(() => setSavedFlash(false), 1800)
    } catch (err) {
      setFormError((err as Error).message.replace(/^Error invoking remote method '[^']+': /, '').replace(/^Error: /, ''))
    } finally {
      setSaving(false)
    }
  }, [apiKey, apiModel, apiProvider, model, providerType])

  const quickDemo = useCallback(async () => {
    setFormError(null)
    try {
      const next = await window.wispx?.savePrefs({ providerType: 'demo' })
      if (next) {
        setState(next)
        setView('main')
        setNotice('Demo is ready. Try: "open the Downloads folder" in Dry run.')
      }
    } catch (err) {
      setFormError((err as Error).message)
    }
  }, [])

  const quickOpencode = useCallback(async () => {
    setFormError(null)
    try {
      const next = await window.wispx?.savePrefs({ providerType: 'opencode', model })
      if (next) {
        setState(next)
        setVoiceError(null)
        setVoiceBusy(false)
        setVoiceProgress(0)
        setView('voice')
      }
    } catch (err) {
      setFormError((err as Error).message)
    }
  }, [model])

  const skipVoice = useCallback(() => {
    setVoiceBusy(false)
    setVoiceError(null)
    setView('main')
    setNotice('OpenCode is connected. Try a dry run first. You can add voice later in Settings.')
  }, [])

  const installVoice = useCallback(async (spec: string) => {
    setVoiceError(null)
    setVoiceSpec(spec)
    setVoiceBusy(true)
    setVoiceProgress(0)
    const off = window.wispx?.onSpeechEvent((event) => {
      if (event.type === 'progress' && typeof event.value === 'number') {
        setVoiceProgress(Math.max(0, Math.min(1, event.value)))
      }
    })
    try {
      const res = await window.wispx?.speechInstall(spec)
      off?.()
      if (!res || !res.ok) throw new Error(res?.error || 'Could not download the speech model')
      setVoiceBusy(false)
      setVoiceProgress(1)
      setView('main')
      setNotice('OpenCode is connected and on-device voice input is ready. Try a dry run first.')
    } catch (err) {
      off?.()
      setVoiceBusy(false)
      setVoiceError(
        (err as Error).message.replace(/^Error invoking remote method '[^']+': /, '').replace(/^Error: /, '')
      )
    }
  }, [])

  const cancelVoice = useCallback(async () => {
    await window.wispx?.speechCancel()
  }, [])

  const chooseApiProvider = (id: ApiProvider) => {
    setApiProvider(id)
    const def = API_PROVIDERS.find((a) => a.id === id)
    if (def) setApiModel(def.model)
  }

  const activeMode = modes.find((m) => m.id === mode) ?? modes[0]
  const prefs = state?.prefs
  const cliReady = state?.cli.available ?? false

  const interesting = useMemo(() => lines.filter(logInteresting).slice(-80), [lines])
  const fallback = useMemo(() => lines.slice(-6), [lines])
  const shownLines = interesting.length ? interesting : fallback

  const headerAction =
    view === 'settings' && prefs?.configured ? (
      <button className="icon-button" title="Back" onClick={() => setView('main')} aria-label="Back">
        <BackIcon />
      </button>
    ) : view === 'main' ? (
      <button className="icon-button" title="Settings" onClick={() => setView('settings')} aria-label="Settings">
        <GearIcon />
      </button>
    ) : null

  return (
    <div className="frame">
      <header className="titlebar">
        <div className="brand">
          <img src={logoDark} alt="Wispx" className="brand-logo" draggable={false} />
        </div>
        <div className="title-actions">{headerAction}</div>
      </header>

      {view === 'onboarding' ? (
        <main className="content onboarding">
          <div className="welcome">
            <div className="orb-wrap small">
              <span className="orb-halo" />
              <img src={icon} alt="" className="orb" draggable={false} />
            </div>
            <div>
              <h1>Welcome to Wispx</h1>
              <p>Your voice-and-screen companion. Start free — no account needed.</p>
            </div>
          </div>

          {!cliReady && (
            <div className="banner error">
              Wispx brain not found in this build. {state ? 'Run from the repo with .venv installed, or install a packaged build.' : ''}
            </div>
          )}

          <button className="option-card primary-option" onClick={quickDemo}>
            <div className="option-head">
              <strong>Try the free demo</strong>
              <span className="tag ready">no key</span>
            </div>
            <p>Scripted offline model. Plans a sample task on your screen and clicks nothing.</p>
          </button>

          <div className="option-card">
            <div className="option-head">
              <strong>Use my OpenCode login</strong>
              <span className="tag ready">free models</span>
            </div>
            <p>
              Uses the OpenCode CLI already signed in on this computer. Pick any model available to your account, or
              leave it on OpenCode's default.
            </p>
            <OpenCodeModelField
              value={model}
              onChange={setModel}
              models={ocModels}
              busy={ocModelsBusy}
              error={ocModelsError}
              onRetry={() => void loadOpencodeModels()}
            />
            <button className="btn full" onClick={quickOpencode}>
              Connect OpenCode
            </button>
          </div>

          <button
            className="option-card"
            onClick={() => {
              setView('settings')
              setFormError(null)
            }}
          >
            <div className="option-head">
              <strong>Use an API key or local model</strong>
              <span className="tag planned">settings</span>
            </div>
            <p>OpenRouter, OpenAI, Anthropic, Gemini — or Ollama / LM Studio / vLLM on this machine.</p>
          </button>

          {formError && <div className="banner error">{formError}</div>}
          <p className="fineprint">You can change this later in Settings. Wispx always starts with Dry run, which never clicks or types.</p>
        </main>
      ) : view === 'voice' ? (
        <main className="content onboarding">
          <div className="welcome">
            <div className="orb-wrap small">
              <span className="orb-halo" />
              <img src={icon} alt="" className="orb" draggable={false} />
            </div>
            <div>
              <h1>Enable voice input?</h1>
              <p>
                OpenCode doesn't include speech-to-text. Download an on-device model &mdash; no API key, audio stays on
                this PC and works offline afterwards.
              </p>
            </div>
          </div>

          {voiceBusy ? (
            <div className="option-card">
              <div className="option-head">
                <strong>Downloading {voiceSpec}&hellip;</strong>
                <span className="tag ready">{Math.round(voiceProgress * 100)}%</span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${Math.round(voiceProgress * 100)}%` }} />
              </div>
              <p>Needs internet once. Keep this window open or cancel and try later.</p>
              <button type="button" className="btn ghost full" onClick={cancelVoice}>
                Cancel download
              </button>
            </div>
          ) : (
            <>
              {VOICE_MODELS.map((m) => (
                <button key={m.id} type="button" className="option-card" onClick={() => void installVoice(m.id)}>
                  <div className="option-head">
                    <strong>{m.title}</strong>
                    <span className="tag ready">{m.size}</span>
                  </div>
                  <p>{m.note}</p>
                </button>
              ))}
              <button type="button" className="option-card" onClick={skipVoice}>
                <div className="option-head">
                  <strong>Not now</strong>
                  <span className="tag planned">type for now</span>
                </div>
                <p>You can download a voice model later in Settings. Typing and MCP tools work without it.</p>
              </button>
            </>
          )}

          {voiceError && <div className="banner error">{voiceError}</div>}
          <p className="fineprint">Used for Wispx voice input with your OpenCode planner. No OpenAI key is needed.</p>
        </main>
      ) : view === 'settings' ? (
        <main className="content settings">
          <h1>{prefs?.configured ? 'Settings' : 'Set up a provider'}</h1>
          <p className="lede">Choose how Wispx thinks. You can switch any time.</p>

          <div className="provider-pills">
            {PROVIDER_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`provider-pill ${providerType === p.id ? 'selected' : ''}`}
                onClick={() => setProviderType(p.id)}
                title={p.note}
              >
                {p.title}
              </button>
            ))}
          </div>
          <p className="provider-note">{PROVIDER_OPTIONS.find((p) => p.id === providerType)?.note}</p>

          {providerType === 'opencode' && (
            <OpenCodeModelField
              value={model}
              onChange={setModel}
              models={ocModels}
              busy={ocModelsBusy}
              error={ocModelsError}
              onRetry={() => void loadOpencodeModels()}
            />
          )}

          {providerType === 'codex' && (
            <label className="field">
              <span>Codex model (optional)</span>
              <input
                className="field-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Blank uses Codex's default model"
                spellCheck={false}
              />
              <small>Uses your ChatGPT plan through the Codex CLI (`codex login`). Works on Windows, macOS and Linux.</small>
            </label>
          )}

          {providerType === 'api' && (
            <>
              <label className="field">
                <span>Provider</span>
                <div className="api-grid">
                  {API_PROVIDERS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`mini-pill ${apiProvider === a.id ? 'selected' : ''}`}
                      onClick={() => chooseApiProvider(a.id)}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </label>
              <label className="field">
                <span>Model</span>
                <input
                  className="field-input"
                  value={apiModel}
                  onChange={(e) => setApiModel(e.target.value)}
                  placeholder={API_PROVIDERS.find((a) => a.id === apiProvider)?.placeholder}
                  spellCheck={false}
                />
              </label>
              <label className="field">
                <span>API key</span>
                <input
                  className="field-input"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={prefs?.keyStored ? 'Saved securely — leave blank to keep' : 'Paste your API key'}
                  autoComplete="off"
                  spellCheck={false}
                />
                <small>Encrypted with your operating system's credential storage; never shown again or written to logs.</small>
              </label>
            </>
          )}

          {providerType === 'local' && (
            <label className="field">
              <span>Local model</span>
              <input
                className="field-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="ollama:qwen3-vl:8b"
                spellCheck={false}
              />
              <small>Start Ollama, LM Studio or vLLM first. Examples: `ollama:qwen3-vl:8b`, `lmstudio:&lt;model&gt;`, `vllm:&lt;model&gt;`.</small>
            </label>
          )}

          {providerType === 'demo' && (
            <div className="banner info">Demo uses a scripted offline model. It is perfect for trying Dry run without any key or network.</div>
          )}

          <div className="field">
            <span>Voice input (on-device)</span>
            <button
              type="button"
              className="btn full"
              onClick={() => {
                setVoiceError(null)
                setVoiceBusy(false)
                setView('voice')
              }}
              disabled={saving}
            >
              {voiceBusy ? 'Downloading voice model…' : 'Set up on-device voice…'}
            </button>
            <small>Downloads a speech model once. No API key, audio stays on this computer.</small>
          </div>

          <div className="banner info small">
            Claude models work with the Anthropic API key above. The Claude Code CLI subscription provider is planned; Anthropic's terms restrict routing plans through other apps.
          </div>

          <div className="runner-status">
            <span className={`status-dot ${cliReady ? 'ok' : ''}`} />
            {cliReady ? 'Wispx runner found' : 'Wispx runner missing'}
            {state?.cli.path ? <code title={state.cli.path}>{state.cli.path.split(/[\\/]/).slice(-2).join('/')}</code> : null}
          </div>
          <div className="runner-status">
            <span className={`status-dot ${nativeReady ? 'ok' : ''}`} />
            {nativeReady ? 'Native client found (Background/Guide)' : 'Native client missing (Background/Guide unavailable)'}
            {state?.native.path ? (
              <code title={state.native.path}>{state.native.path.split(/[\\/]/).slice(-2).join('/')}</code>
            ) : null}
          </div>

          {formError && <div className="banner error">{formError}</div>}

          <div className="settings-actions">
            {prefs?.configured && (
              <button type="button" className="btn ghost" onClick={() => setView('main')} disabled={saving}>
                Cancel
              </button>
            )}
            <button type="button" className="btn primary" onClick={saveSettings} disabled={saving}>
              {saving ? 'Saving…' : savedFlash ? 'Saved' : 'Save & continue'}
            </button>
          </div>
        </main>
      ) : (
        <main className="content">
          <section className={`stage ${listening ? 'is-listening' : running ? 'is-working' : ''}`}>
            <div className="orb-wrap">
              <span className="orb-halo" />
              <img src={icon} alt="" className="orb" draggable={false} />
            </div>
            <div className="stage-copy">
              <div className="state-line">
                {listening ? 'Listening…' : running ? 'Working on it…' : exit && exit.code !== 0 ? 'Something needs attention' : 'Ready when you are'}
                {listening && (
                  <span className="wave" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </div>
              <div className="sub-line">
                {listening
                  ? 'Release to send'
                  : running
                    ? 'Wispx is planning steps'
                    : 'Hold to talk, or type below'}
              </div>
            </div>
          </section>

          {notice && !running && !exit && <div className="banner info small">{notice}</div>}

          <form className="ask" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask Wispx to do something…"
              aria-label="Ask Wispx"
              spellCheck={false}
              disabled={running}
            />
            <button
              type="button"
              className={`talk ${listening ? 'active' : ''}`}
              title="Hold to talk (voice capture comes with the native client)"
              aria-label="Hold to talk"
              disabled={running}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setListening(true)
              }}
              onPointerUp={() => setListening(false)}
              onPointerCancel={() => setListening(false)}
            >
              <span className="mic-dot" />
            </button>
            <button type="submit" className="send" aria-label="Send" disabled={!text.trim() || running}>
              <SendIcon />
            </button>
          </form>
          <div className="hint">
            <span>
              <kbd>Esc</kbd> <kbd>Esc</kbd> stops a live run
            </span>
            <span>
              Dry run is always safe
            </span>
          </div>

          <section className="modes" aria-label="Mode">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`mode ${mode === m.id ? 'selected' : ''} ${!m.available ? 'disabled' : ''}`}
                onClick={() => m.available && setMode(m.id)}
                disabled={!m.available || running}
                title={
                  m.available
                    ? m.blurb
                    : 'Requires the native Rust client (wispx-windows.exe), which is not included in this build.'
                }
              >
                {m.label}
              </button>
            ))}
          </section>
          <p className="mode-blurb">{activeMode.blurb}</p>

          {pendingLive && (
            <section className="card confirm-card">
              <div className="card-kicker amber">Run live on your computer?</div>
              <p className="confirm-text">
                “{pendingLive}” — Wispx will control your mouse and keyboard. Press <kbd>Esc</kbd> <kbd>Esc</kbd> to stop.
                Sending, deleting, paying and passwords still ask first.
              </p>
              <div className="confirm-actions">
                <button type="button" className="btn ghost" onClick={() => setPendingLive(null)}>
                  Cancel
                </button>
                <button type="button" className="btn danger" onClick={confirmLiveRun}>
                  Run live
                </button>
              </div>
            </section>
          )}

          {(running || exit || interesting.length > 0) && (
            <section className="card task-card">
              <div className="task-head">
                <span className={`status-dot ${running ? 'busy' : exit ? (exit.code === 0 ? 'ok' : 'error') : 'ok'}`} />
                <strong>{running ? 'Working…' : exit ? (exit.error || exit.code !== 0 ? 'Stopped' : 'Done') : 'Plan'}</strong>
                {running ? (
                  <button type="button" className="copy" onClick={cancelRun}>
                    Stop
                  </button>
                ) : null}
              </div>
              {exit?.error && <div className="task-error">{exit.error}</div>}
              {exit && !exit.error && exit.code !== 0 && (
                <div className="task-error">The run ended with code {exit.code}. {lines.length ? 'See details below.' : ''}</div>
              )}
              <div className="task-log" ref={logRef}>
                {shownLines.length === 0 ? (
                  <div className="log-line dim">{running ? 'Starting Wispx…' : 'No output was captured.'}</div>
                ) : (
                  shownLines.map((line, i) => (
                    <div key={i} className={`log-line ${/error|Error|Traceback|FAIL|not found/.test(line) ? 'bad' : ''}`}>
                      {line}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          <section className="card brain-card">
            <div className="brain-row">
              <span className="status-dot ok" />
              <strong>{prefs?.providerLabel || 'Provider'}</strong>
              <button type="button" className="copy" onClick={() => setView('settings')}>
                Change
              </button>
            </div>
            <div className="card-note">
              {prefs?.providerSpec ? (
                <>
                  <code>{prefs.providerSpec}</code>
                  {!cliReady ? ' — brain runner missing' : ''}
                </>
              ) : (
                'No provider selected yet.'
              )}
            </div>
          </section>

          <footer className="foot">
            <span>
              <ShieldIcon /> Esc twice stops everything
            </span>
            <span>Password fields are never read</span>
          </footer>
        </main>
      )}
    </div>
  )
}

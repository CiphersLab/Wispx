import { useCallback, useEffect, useRef, useState } from 'react'
import icon from './assets/wispx-icon.png'
import logoDark from './assets/wispx-logo-dark.png'

type Mode = 'dry-run' | 'background' | 'drive' | 'guide'
type View = 'main' | 'settings'

interface AppInfo {
  version: string
  platform: string
  electron: string
}

const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: 'dry-run', label: 'Dry run', blurb: 'Plans and shows where it would act. Clicks nothing.' },
  { id: 'background', label: 'Background', blurb: 'Acts in the target app. Your pointer stays put.' },
  { id: 'drive', label: 'Drive', blurb: 'Uses your real mouse and keyboard. Move to take over.' },
  { id: 'guide', label: 'Guide', blurb: 'Explains, points and draws. Never clicks or types.' }
]

const PROVIDERS: { name: string; route: string; note: string; state: 'ready' | 'planned' }[] = [
  {
    name: 'OpenCode CLI',
    route: 'opencode:<provider/model>',
    note: 'Uses your OpenCode login. Tools are locked down; only command lines come back.',
    state: 'ready'
  },
  {
    name: 'Codex CLI',
    route: 'codex:<model>',
    note: 'Uses your ChatGPT plan through the Codex CLI already signed in.',
    state: 'ready'
  },
  {
    name: 'Claude Code CLI',
    route: 'claude:<model>',
    note: 'Claude subscription via Claude Code. Adapter is next on the list.',
    state: 'planned'
  },
  {
    name: 'API keys & local models',
    route: 'openai: · anthropic: · gemini: · ollama:',
    note: 'Keys come from the environment or the brain config, never from this window.',
    state: 'ready'
  }
]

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

export default function App() {
  const [view, setView] = useState<View>('main')
  const [mode, setMode] = useState<Mode>('background')
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    window.wispx?.info().then(setInfo).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (view === 'main') inputRef.current?.focus()
  }, [view])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setListening(false)
        setView('main')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const submit = useCallback(
    (event?: React.FormEvent) => {
      event?.preventDefault()
      const request = text.trim()
      if (!request) return
      setDraft(request)
      setText('')
    },
    [text]
  )

  const copyServe = useCallback(async () => {
    try {
      await navigator.clipboard.writeText('wispx serve')
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard may be unavailable in some environments */
    }
  }, [])

  const activeMode = MODES.find((m) => m.id === mode) ?? MODES[1]

  return (
    <div className="frame">
      <header className="titlebar">
        <div className="brand">
          <img src={logoDark} alt="Wispx" className="brand-logo" draggable={false} />
        </div>
        <div className="title-actions">
          {view === 'main' ? (
            <button className="icon-button" title="Providers & settings" onClick={() => setView('settings')} aria-label="Settings">
              <GearIcon />
            </button>
          ) : (
            <button className="icon-button" title="Back" onClick={() => setView('main')} aria-label="Back">
              <BackIcon />
            </button>
          )}
        </div>
      </header>

      {view === 'settings' ? (
        <main className="content settings">
          <h1>Models &amp; providers</h1>
          <p className="lede">Pick the plan or key you already have. Everything goes through the same safety gate.</p>
          <div className="provider-list">
            {PROVIDERS.map((p) => (
              <article key={p.name} className="provider-card">
                <div className="provider-head">
                  <strong>{p.name}</strong>
                  <span className={`tag ${p.state}`}>{p.state === 'ready' ? 'ready' : 'planned'}</span>
                </div>
                <code>{p.route}</code>
                <p>{p.note}</p>
              </article>
            ))}
          </div>
          <p className="fineprint">
            Configure the brain with <code>wispx.toml</code> or environment variables. Keys are never stored in this window.
          </p>
        </main>
      ) : (
        <main className="content">
          <section className={`stage ${listening ? 'is-listening' : ''}`}>
            <div className="orb-wrap">
              <span className="orb-halo" />
              <img src={icon} alt="" className="orb" draggable={false} />
            </div>
            <div className="stage-copy">
              <div className="state-line">
                {listening ? 'Listening…' : draft ? 'Draft saved' : 'Ready when you are'}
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
                {listening ? 'Release to send' : draft ? `Mode: ${activeMode.label}` : 'Hold to talk, or type below'}
              </div>
            </div>
          </section>

          <form className="ask" onSubmit={submit}>
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask Wispx to do something…"
              aria-label="Ask Wispx"
              spellCheck={false}
            />
            <button
              type="button"
              className={`talk ${listening ? 'active' : ''}`}
              title="Hold to talk"
              aria-label="Hold to talk"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setListening(true)
              }}
              onPointerUp={() => setListening(false)}
              onPointerCancel={() => setListening(false)}
            >
              <span className="mic-dot" />
            </button>
            <button type="submit" className="send" aria-label="Send" disabled={!text.trim()}>
              <SendIcon />
            </button>
          </form>
          <div className="hint">
            <span>
              <kbd>Ctrl</kbd>
              <kbd>Shift</kbd>
              <kbd>Space</kbd> to talk anywhere
            </span>
            <span>
              <kbd>Esc</kbd> <kbd>Esc</kbd> stops
            </span>
          </div>

          <section className="modes" aria-label="Mode">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`mode ${mode === m.id ? 'selected' : ''}`}
                onClick={() => setMode(m.id)}
                title={m.blurb}
              >
                {m.label}
              </button>
            ))}
          </section>
          <p className="mode-blurb">{activeMode.blurb}</p>

          {draft ? (
            <section className="card draft-card">
              <div className="card-kicker">Dry run draft</div>
              <div className="draft-text">{draft}</div>
              <div className="card-note">Connect the brain to plan and run this request.</div>
            </section>
          ) : null}

          <section className="card brain-card">
            <div className="brain-row">
              <span className="status-dot" />
              <strong>Brain not connected</strong>
              <button type="button" className="copy" onClick={copyServe}>
                {copied ? 'Copied' : 'Copy command'}
              </button>
            </div>
            <div className="card-note">
              Start it with <code>wispx serve</code> — the Rust client and this window will attach automatically.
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

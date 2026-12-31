import { useState } from 'react'
import icon from '../../assets/wispx-icon.png'
import { Icon } from '../../components/Icon'
import { OpenCodeModelField } from '../../components/OpenCodeModelField'
import { Badge, Banner } from '../../components/ui'
import { VOICE_MODELS } from '../../lib/constants'
import type { useOpencodeModels, useVoiceInstall } from '../../state/useWispx'

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <div className="steps-indicator" aria-label={`Step ${step} of 2`}>
      <span className={step >= 1 ? 'is-on' : ''} />
      <span className={step >= 2 ? 'is-on' : ''} />
    </div>
  )
}

export function Onboarding(props: {
  cliReady: boolean
  infoLoaded: boolean
  oc: ReturnType<typeof useOpencodeModels>
  error: string | null
  onDemo: () => void
  onOpencode: (model: string) => void
  onAdvanced: () => void
}) {
  const { cliReady, infoLoaded, oc, error, onDemo, onOpencode, onAdvanced } = props
  const [model, setModel] = useState('')
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="page onboarding">
      <div className="page-body">
        <Steps step={1} />
        <div className="hero">
          <img src={icon} alt="" className="orb" draggable={false} />
          <h1>Welcome to Wispx</h1>
          <p>Your voice-and-screen companion. Pick a model to get started. The demo is free and needs no account.</p>
        </div>

        {!cliReady && infoLoaded && <Banner tone="error">Wispx brain not found in this build. Run from the repo with .venv installed, or install a packaged build.</Banner>}

        <div className="choice-list">
          <button type="button" className="choice is-recommended" onClick={onDemo}>
            <div className="choice-main">
              <div className="list-title">
                <strong>Try the free demo</strong>
                <Badge tone="accent">No key</Badge>
              </div>
              <small>Scripted offline model. Plans a sample task on your screen and clicks nothing.</small>
            </div>
            <Icon name="chevron" size={16} />
          </button>

          <div className={`choice ${expanded ? 'is-open' : ''}`}>
            <button type="button" className="choice-toggle" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              <div className="choice-main">
                <div className="list-title">
                  <strong>Use my OpenCode login</strong>
                  <Badge>Free models</Badge>
                </div>
                <small>Uses the OpenCode CLI already signed in on this computer.</small>
              </div>
              <Icon name="chevron" size={16} />
            </button>
            {expanded ? (
              <div className="choice-body">
                <OpenCodeModelField value={model} onChange={setModel} models={oc.models} busy={oc.busy} error={oc.error} onRetry={() => void oc.reload()} />
                <button type="button" className="btn btn-primary btn-block" onClick={() => onOpencode(model)}>
                  Connect OpenCode
                </button>
              </div>
            ) : null}
          </div>

          <button type="button" className="choice" onClick={onAdvanced}>
            <div className="choice-main">
              <div className="list-title">
                <strong>API key or local model</strong>
              </div>
              <small>OpenRouter, OpenAI, Anthropic, Gemini, Codex, or Ollama / LM Studio / vLLM.</small>
            </div>
            <Icon name="chevron" size={16} />
          </button>
        </div>

        {error ? <Banner tone="error">{error}</Banner> : null}
        <p className="muted small center">
          You can change this later in Settings. Drive mode always asks before it runs live; Dry run only plans and never clicks or types.
        </p>
      </div>
    </div>
  )
}

export function VoiceSetup(props: { voice: ReturnType<typeof useVoiceInstall>; onInstall: (id: string) => void; onSkip: () => void; showSteps: boolean }) {
  const { voice, onInstall, onSkip, showSteps } = props
  const pct = Math.round(voice.progress * 100)
  return (
    <div className="page onboarding">
      <div className="page-body">
        {showSteps ? <Steps step={2} /> : null}
        <div className="hero">
          <div className="empty-icon lg">
            <Icon name="mic" size={24} />
          </div>
          <h1>Enable voice input?</h1>
          <p>Download an on-device speech model. No API key is needed, and audio stays on this PC and works offline afterwards.</p>
        </div>

        {voice.busy ? (
          <div className="card">
            <div className="list-title">
              <strong>Downloading {voice.spec}…</strong>
              <span className="muted">{pct}%</span>
            </div>
            <div className="progress" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <small className="muted">Needs internet once. Keep this window open, or cancel and try later.</small>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => void voice.cancel()}>
              Cancel download
            </button>
          </div>
        ) : (
          <div className="choice-list">
            {VOICE_MODELS.map((m, i) => (
              <button key={m.id} type="button" className={`choice ${i === 0 ? 'is-recommended' : ''}`} onClick={() => onInstall(m.id)}>
                <div className="choice-main">
                  <div className="list-title">
                    <strong>{m.title}</strong>
                    <Badge tone={i === 0 ? 'accent' : 'neutral'}>{m.size}</Badge>
                  </div>
                  <small>{m.note}</small>
                </div>
                <Icon name="download" size={16} />
              </button>
            ))}
          </div>
        )}

        {voice.error ? <Banner tone="error">{voice.error}</Banner> : null}
        {!voice.busy ? (
          <button type="button" className="btn btn-ghost self-center" onClick={onSkip}>
            Not now, I’ll type
          </button>
        ) : null}
      </div>
    </div>
  )
}

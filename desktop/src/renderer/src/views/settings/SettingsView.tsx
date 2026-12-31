import { useEffect, useState } from 'react'
import { OpenCodeModelField } from '../../components/OpenCodeModelField'
import { Banner, Field, Segmented, StatusDot } from '../../components/ui'
import { API_PROVIDERS, PROVIDER_OPTIONS } from '../../lib/constants'
import { cleanError, shortPath } from '../../lib/format'
import type { useOpencodeModels, useWispx } from '../../state/useWispx'

type WispxApi = ReturnType<typeof useWispx>

export function SettingsView(props: {
  wispx: WispxApi
  oc: ReturnType<typeof useOpencodeModels>
  onSaved: () => void
  onCancel?: () => void
  onVoiceSetup: () => void
  voiceBusy: boolean
  standalone?: boolean
}) {
  const { wispx, oc, onSaved, onCancel, onVoiceSetup, voiceBusy, standalone } = props
  const info = wispx.info
  const prefs = info?.prefs

  const [providerType, setProviderType] = useState<ProviderType>('demo')
  const [model, setModel] = useState('')
  const [apiProvider, setApiProvider] = useState<ApiProvider>('openrouter')
  const [apiModel, setApiModel] = useState('anthropic/claude-haiku-5.5')
  const [apiKey, setApiKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Reset the form whenever the saved prefs change.
  useEffect(() => {
    if (!prefs) return
    setProviderType(prefs.providerType)
    setModel(prefs.model)
    setApiProvider(prefs.apiProvider)
    setApiModel(prefs.apiModel || API_PROVIDERS.find((a) => a.id === prefs.apiProvider)?.model || '')
  }, [prefs?.providerType, prefs?.model, prefs?.apiProvider, prefs?.apiModel]) // eslint-disable-line react-hooks/exhaustive-deps

  const chooseApiProvider = (id: ApiProvider) => {
    setApiProvider(id)
    const def = API_PROVIDERS.find((a) => a.id === id)
    if (def) setApiModel(def.model)
  }

  const save = async () => {
    setError(null)
    setSaving(true)
    try {
      await wispx.savePrefs({ providerType, model, apiProvider, apiModel, apiKey: apiKey.trim() ? apiKey : undefined })
      setApiKey('')
      setSaved(true)
      setTimeout(() => setSaved(false), 1800)
      onSaved()
    } catch (err) {
      setError(cleanError(err))
    } finally {
      setSaving(false)
    }
  }

  const cliReady = info?.cli.available ?? false
  const nativeReady = info?.native.available ?? false

  return (
    <div className="page">
      {standalone ? (
        <div className="page-head">
          <h1>Set up a model</h1>
        </div>
      ) : (
        <div className="page-head">
          <h1>Settings</h1>
        </div>
      )}
      <div className="page-body settings">
        <section className="group">
          <h3>Model provider</h3>
          <p className="muted small">Choose how Wispx thinks. You can switch any time.</p>
          <Segmented label="Provider" value={providerType} onChange={setProviderType} options={PROVIDER_OPTIONS.map((p) => ({ id: p.id, label: p.title, title: p.note }))} />
          <p className="muted small">{PROVIDER_OPTIONS.find((p) => p.id === providerType)?.note}</p>

          {providerType === 'opencode' && (
            <OpenCodeModelField value={model} onChange={setModel} models={oc.models} busy={oc.busy} error={oc.error} onRetry={() => void oc.reload()} />
          )}

          {providerType === 'codex' && (
            <Field label="Codex model (optional)" hint="Uses your ChatGPT plan through the Codex CLI (`codex login`).">
              <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Blank uses Codex's default model" spellCheck={false} />
            </Field>
          )}

          {providerType === 'api' && (
            <>
              <Field label="Provider" as="div">
                <Segmented label="API provider" size="sm" value={apiProvider} onChange={chooseApiProvider} options={API_PROVIDERS.map((a) => ({ id: a.id, label: a.label }))} />
              </Field>
              <Field label="Model">
                <input
                  className="input"
                  value={apiModel}
                  onChange={(e) => setApiModel(e.target.value)}
                  placeholder={API_PROVIDERS.find((a) => a.id === apiProvider)?.placeholder}
                  spellCheck={false}
                />
              </Field>
              <Field label="API key" hint="Encrypted with your OS credential storage; never shown again or written to logs.">
                <input
                  className="input"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={prefs?.keyStored ? 'Saved securely. Leave blank to keep it.' : 'Paste your API key'}
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
              {apiProvider === 'anthropic' ? (
                <p className="muted small">
                  Claude models work with an Anthropic API key. A Claude Code subscription provider is planned; Anthropic’s terms restrict routing plans through other
                  apps.
                </p>
              ) : null}
            </>
          )}

          {providerType === 'local' && (
            <Field label="Local model" hint="Start Ollama, LM Studio or vLLM first. Examples: ollama:qwen3-vl:8b, lmstudio:<model>, vllm:<model>.">
              <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="ollama:qwen3-vl:8b" spellCheck={false} />
            </Field>
          )}

          {providerType === 'demo' && <Banner>Demo uses a scripted offline model. It’s ideal for trying Dry run with no key or network.</Banner>}
        </section>

        {!standalone && (
          <>
            <section className="group">
              <h3>Voice input</h3>
              <div className="setting-row">
                <div>
                  <strong>On-device speech model</strong>
                  <small>Downloads once. No API key, and audio stays on this computer.</small>
                </div>
                <button type="button" className="btn btn-sm" onClick={onVoiceSetup} disabled={saving}>
                  {voiceBusy ? 'Downloading…' : 'Set up…'}
                </button>
              </div>
            </section>

            <section className="group">
              <h3>General</h3>
              <div className="setting-row">
                <div>
                  <strong>Appearance</strong>
                </div>
                <Segmented
                  label="Appearance"
                  size="sm"
                  value={wispx.themeState.theme}
                  onChange={(t) => void wispx.setThemeChoice(t)}
                  options={[
                    { id: 'system', label: 'System' },
                    { id: 'light', label: 'Light' },
                    { id: 'dark', label: 'Dark' }
                  ]}
                />
              </div>
              <label className="setting-row clickable">
                <div>
                  <strong>Start at sign-in</strong>
                  <small>Stays in the tray so scheduled routines can run.</small>
                </div>
                <input type="checkbox" className="switch" checked={prefs?.startAtLogin !== false} onChange={(e) => void wispx.toggleStartup(e.target.checked)} />
              </label>
            </section>

            <section className="group">
              <h3>Diagnostics</h3>
              <div className="diag">
                <StatusDot tone={cliReady ? 'ok' : 'error'} />
                <span>{cliReady ? 'Wispx runner found' : 'Wispx runner missing'}</span>
                {info?.cli.path ? <code title={info.cli.path}>{shortPath(info.cli.path)}</code> : null}
              </div>
              <div className="diag">
                <StatusDot tone={nativeReady ? 'ok' : 'off'} />
                <span>{nativeReady ? 'Native client found (Background/Guide)' : 'Native client missing (Background/Guide unavailable)'}</span>
                {info?.native.path ? <code title={info.native.path}>{shortPath(info.native.path)}</code> : null}
              </div>
              {info ? (
                <p className="muted small">
                  Wispx {info.version} · Electron {info.electron} · {info.platform}
                </p>
              ) : null}
            </section>
          </>
        )}

        {error ? <Banner tone="error">{error}</Banner> : null}
      </div>
      <div className="page-foot">
        {onCancel ? (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
            {standalone ? 'Back' : 'Cancel'}
          </button>
        ) : null}
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : saved ? 'Saved' : standalone ? 'Save & continue' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import iconSmall from './assets/wispx-icon-64.png'
import { Icon, IconName } from './components/Icon'
import { IconButton } from './components/ui'
import { cleanError } from './lib/format'
import { useDesigner } from './state/useDesigner'
import { useRoutines } from './state/useRoutines'
import { useRunner } from './state/useRunner'
import { useOpencodeModels, useVoiceInstall, useWispx } from './state/useWispx'
import { ChatView } from './views/chat/ChatView'
import { Onboarding, VoiceSetup } from './views/onboarding/Onboarding'
import { RoutinesView } from './views/routines/RoutinesView'
import { SettingsView } from './views/settings/SettingsView'

type Tab = 'chat' | 'routines' | 'settings'
type Screen = 'app' | 'onboarding' | 'setup' | 'voice'

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'routines', label: 'Routines', icon: 'stack' },
  { id: 'settings', label: 'Settings', icon: 'gear' }
]

export default function App() {
  const windowKind = window.wispx?.windowKind ?? 'popover'
  const wispx = useWispx()
  const oc = useOpencodeModels()
  const voice = useVoiceInstall()
  const routines = useRoutines()
  const designer = useDesigner()
  const runner = useRunner(wispx.info?.native.available ?? false)

  const [screen, setScreen] = useState<Screen>('onboarding')
  const [tab, setTab] = useState<Tab>('chat')
  const [voiceFrom, setVoiceFrom] = useState<'onboarding' | 'settings'>('onboarding')
  const [setupError, setSetupError] = useState<string | null>(null)
  const [settingsKey, setSettingsKey] = useState(0)

  const configured = wispx.info?.prefs.configured ?? false
  const running = wispx.chat.running

  // Route to onboarding or the app once prefs are known.
  useEffect(() => {
    if (wispx.info) setScreen((s) => (s === 'onboarding' || s === 'app' ? (wispx.info!.prefs.configured ? 'app' : 'onboarding') : s))
  }, [wispx.info?.prefs.configured]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      runner.setPendingLive(null)
      if (screen === 'setup' && configured) setScreen('app')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [configured, runner, screen])

  const finish = useCallback(
    (text: string) => {
      setScreen('app')
      setTab('chat')
      runner.setNotice({ tone: 'info', text })
    },
    [runner]
  )

  const quickDemo = async () => {
    setSetupError(null)
    try {
      await wispx.savePrefs({ providerType: 'demo' })
      runner.setMode('dry-run')
      finish('Demo is ready. Try “open the Downloads folder” in Dry run.')
    } catch (err) {
      setSetupError(cleanError(err))
    }
  }

  const quickOpencode = async (model: string) => {
    setSetupError(null)
    try {
      await wispx.savePrefs({ providerType: 'opencode', model })
      voice.setError(null)
      setVoiceFrom('onboarding')
      setScreen('voice')
    } catch (err) {
      setSetupError(cleanError(err))
    }
  }

  const installVoice = async (id: string) => {
    const ok = await voice.install(id)
    if (ok) finish(voiceFrom === 'onboarding' ? 'OpenCode is connected and on-device voice input is ready. Try a dry run first.' : 'On-device voice input is ready.')
  }

  const skipVoice = () => {
    voice.setError(null)
    if (voiceFrom === 'onboarding') finish('OpenCode is connected. Try a dry run first. You can add voice later in Settings.')
    else {
      setScreen('app')
      setTab('settings')
    }
  }

  const showTabs = screen === 'app'

  return (
    <div className={`frame ${windowKind === 'chat' ? 'is-window' : 'is-popover'}`}>
      <header className="titlebar">
        <div className="brand">
          <img src={iconSmall} alt="" draggable={false} />
          <span>wispx</span>
        </div>
        {showTabs ? (
          <nav className="tabs" role="tablist" aria-label="Sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? 'is-on' : ''}`}
                onClick={() => setTab(t.id)}
                title={t.label}
              >
                <Icon name={t.icon} size={15} />
                <span className="tab-label">{t.label}</span>
                {t.id === 'chat' && running && tab !== 'chat' ? <span className="tab-pulse" aria-label="Task running" /> : null}
              </button>
            ))}
          </nav>
        ) : (
          <div className="titlebar-spacer" />
        )}
        <div className="title-actions">
          {showTabs && windowKind === 'popover' ? (
            <>
              <IconButton
                icon="pin"
                label="Pin popover"
                title={wispx.pinned ? 'Unpin: hide when you click outside' : 'Pin: keep open when you click outside'}
                active={wispx.pinned}
                onClick={wispx.togglePin}
              />
              <IconButton icon="expand" label="Open full chat window" onClick={() => void window.wispx?.openChatWindow()} />
            </>
          ) : null}
          {showTabs && windowKind === 'chat' && tab === 'chat' ? (
            <IconButton icon="trash" label="Clear chat" disabled={running || wispx.chat.messages.length === 0} onClick={() => void window.wispx?.chatClear()} />
          ) : null}
          {!showTabs ? (
            <IconButton
              icon={wispx.themeState.resolved === 'dark' ? 'sun' : 'moon'}
              label="Toggle dark or light mode"
              onClick={() => void wispx.setThemeChoice(wispx.themeState.resolved === 'dark' ? 'light' : 'dark')}
            />
          ) : null}
        </div>
      </header>

      <main className="content">
        {screen === 'onboarding' && (
          <Onboarding
            cliReady={wispx.info?.cli.available ?? false}
            infoLoaded={wispx.loaded}
            oc={oc}
            error={setupError}
            onDemo={() => void quickDemo()}
            onOpencode={(m) => void quickOpencode(m)}
            onAdvanced={() => {
              setSetupError(null)
              setScreen('setup')
            }}
          />
        )}

        {screen === 'setup' && (
          <SettingsView
            standalone
            wispx={wispx}
            oc={oc}
            voiceBusy={voice.busy}
            onVoiceSetup={() => undefined}
            onSaved={() => finish('Model saved. Try a dry run first.')}
            onCancel={() => setScreen(configured ? 'app' : 'onboarding')}
          />
        )}

        {screen === 'voice' && <VoiceSetup voice={voice} showSteps={voiceFrom === 'onboarding'} onInstall={(id) => void installVoice(id)} onSkip={skipVoice} />}

        {screen === 'app' && (
          <>
            <section className="tab-panel" hidden={tab !== 'chat'}>
              <ChatView chat={wispx.chat} runner={runner} routines={routines} active={tab === 'chat'} />
            </section>
            <section className="tab-panel" hidden={tab !== 'routines'}>
              <RoutinesView routines={routines} runner={runner} designer={designer} running={running} goToChat={() => setTab('chat')} />
            </section>
            <section className="tab-panel" hidden={tab !== 'settings'}>
              <SettingsView
                key={settingsKey}
                wispx={wispx}
                oc={oc}
                voiceBusy={voice.busy}
                onVoiceSetup={() => {
                  voice.setError(null)
                  setVoiceFrom('settings')
                  setScreen('voice')
                }}
                onSaved={() => undefined}
                onCancel={() => {
                  setSettingsKey((k) => k + 1)
                  setTab('chat')
                }}
              />
            </section>
          </>
        )}
      </main>
    </div>
  )
}

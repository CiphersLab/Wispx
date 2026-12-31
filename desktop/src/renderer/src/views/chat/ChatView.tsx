import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import icon from '../../assets/wispx-icon.png'
import { Icon } from '../../components/Icon'
import { Banner } from '../../components/ui'
import { SUGGESTIONS } from '../../lib/constants'
import { normName } from '../../lib/format'
import type { RoutinesApi } from '../../state/useRoutines'
import { composeCorrection, RunnerApi } from '../../state/useRunner'
import { Composer } from './Composer'
import { TaskCard } from './TaskCard'
import { UserMessage } from './UserMessage'

export function ChatView(props: { chat: WispxChatState; runner: RunnerApi; routines: RoutinesApi; active: boolean }) {
  const { chat, runner, routines, active } = props
  const { correcting, setCorrecting, pendingLive, setPendingLive, notice, setNotice, submitRun, confirmLive } = runner
  const [text, setText] = useState('')
  const [feedback, setFeedback] = useState<Record<string, 'good' | 'bad'>>({})
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const running = chat.running

  useEffect(() => {
    if (active) inputRef.current?.focus()
  }, [active])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chat, pendingLive])

  // Auto-grow the composer textarea.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [text])

  const findRoutine = useCallback(
    (name: string) => {
      const key = normName(name)
      const bare = key.replace(/\.$/, '')
      return routines.routines.find((r) => normName(r.name) === key || normName(r.name) === bare)
    },
    [routines.routines]
  )

  const handleSubmit = useCallback(
    (event?: FormEvent) => {
      event?.preventDefault()
      const raw = text.trim()
      if (!raw || running) return
      setNotice(null)
      if (correcting) {
        const request = composeCorrection(correcting, raw)
        setText('')
        setCorrecting(null)
        submitRun(request)
        return
      }
      const slash = raw.match(/^\/run\s+(.+)$/i)
      if (slash) {
        const routine = findRoutine(slash[1])
        if (!routine) {
          setNotice({ tone: 'error', text: `No routine named "${slash[1]}". Save one with "Save as routine" on a message first.` })
          return
        }
        setText('')
        submitRun(routine.task, routine.name)
        return
      }
      setText('')
      submitRun(raw)
    },
    [correcting, findRoutine, running, setCorrecting, setNotice, submitRun, text]
  )

  const startCorrection = (assistant: WispxChatMessage, index: number) => {
    let task = ''
    for (let i = index - 1; i >= 0; i--) {
      if (chat.messages[i].role === 'user') {
        task = chat.messages[i].text
        break
      }
    }
    setCorrecting({ assistantId: assistant.id, task, assistantText: assistant.text, log: assistant.log ?? [] })
    setFeedback((prev) => ({ ...prev, [assistant.id]: 'bad' }))
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const lastUserIndex = chat.messages.map((m) => m.role).lastIndexOf('user')

  return (
    <div className="chat-view">
      <div className="chat-scroll" ref={listRef}>
        <div className="chat-column">
          {chat.messages.length === 0 ? (
            <div className="chat-empty">
              <img src={icon} alt="" className="orb" draggable={false} />
              <h1>What should Wispx do?</h1>
              <p>Describe a task on your screen. Try one of these:</p>
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="suggestion"
                    onClick={() => {
                      setText(s)
                      inputRef.current?.focus()
                    }}
                  >
                    {s}
                    <Icon name="chevron" size={13} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chat.messages.map((m, i) => {
              if (m.role === 'user') {
                return (
                  <UserMessage
                    key={m.id}
                    message={m}
                    canSave={i === lastUserIndex && !running}
                    onSave={async (name) => {
                      const res = await routines.addRoutine(name, m.text, runner.mode)
                      setNotice(
                        res.ok
                          ? { tone: 'info', text: `Saved routine "${name}". Run it from Routines or type /run ${name}` }
                          : { tone: 'error', text: res.error || 'Could not save the routine' }
                      )
                      return res.ok
                    }}
                  />
                )
              }
              if (m.status === 'info') {
                return (
                  <div key={m.id} className="msg-info">
                    {m.text}
                  </div>
                )
              }
              return (
                <TaskCard
                  key={m.id}
                  message={m}
                  chat={chat}
                  feedback={feedback[m.id]}
                  replying={correcting?.assistantId === m.id}
                  onGood={() => setFeedback((prev) => ({ ...prev, [m.id]: 'good' }))}
                  onBad={() => startCorrection(m, i)}
                />
              )
            })
          )}
        </div>
      </div>

      <div className="chat-dock">
        <div className="chat-column">
          {notice ? (
            <Banner tone={notice.tone} onClose={() => setNotice(null)}>
              {notice.text}
            </Banner>
          ) : null}

          {pendingLive ? (
            <div className="sheet sheet-warn" role="alertdialog" aria-label="Run live on your computer?">
              <div className="sheet-title">
                <Icon name="shield" size={15} /> Run live on your computer?
              </div>
              <p className="sheet-text">
                {pendingLive.routine ? <strong>{pendingLive.routine}: </strong> : null}“{pendingLive.text}”
              </p>
              <p className="sheet-sub">
                Wispx will control your mouse and keyboard. Press <kbd>Esc</kbd> <kbd>Esc</kbd> to stop. Sending, deleting, paying and passwords still
                ask first.
              </p>
              <div className="row-end">
                <button type="button" className="btn btn-ghost" onClick={() => setPendingLive(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" onClick={confirmLive} autoFocus>
                  Run live
                </button>
              </div>
            </div>
          ) : null}

          {correcting ? (
            <div className="reply-chip">
              <span>
                Replying to <strong>“{correcting.task}”</strong>
              </span>
              <button type="button" className="icon-btn" aria-label="Cancel reply" onClick={() => setCorrecting(null)}>
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : null}

          <Composer
            ref={inputRef}
            text={text}
            setText={setText}
            onSubmit={handleSubmit}
            running={running}
            correcting={Boolean(correcting)}
            mode={runner.mode}
            setMode={runner.setMode}
            modes={runner.modes}
          />
        </div>
      </div>
    </div>
  )
}

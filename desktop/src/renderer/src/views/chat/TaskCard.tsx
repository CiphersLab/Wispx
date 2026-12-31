import { Icon } from '../../components/Icon'
import { StatusDot } from '../../components/ui'
import { isBadLine, logInteresting } from '../../lib/format'

function statusTitle(m: WispxChatMessage, paused: boolean): string {
  switch (m.status) {
    case 'running':
      return paused ? 'Paused' : 'Working…'
    case 'dry-run':
      return 'Dry run finished'
    case 'stopped':
      return 'Stopped'
    case 'error':
      return 'Something went wrong'
    default:
      return 'Done'
  }
}

export function TaskCard(props: {
  message: WispxChatMessage
  chat: WispxChatState
  feedback?: 'good' | 'bad'
  replying: boolean
  onGood: () => void
  onBad: () => void
}) {
  const { message: m, chat, feedback, replying, onGood, onBad } = props
  const running = m.status === 'running'
  const all = m.log ?? []
  const interesting = all.filter(logInteresting).slice(-80)
  const shown = (interesting.length ? interesting : all.slice(-6)).slice(-120)
  const finished = Boolean(m.status && !running)
  const tone = running ? (chat.paused ? 'paused' : 'busy') : m.status === 'stopped' || m.status === 'error' ? 'error' : 'ok'

  return (
    <article className={`task-card status-${m.status ?? 'done'}`}>
      <header className="task-head">
        <StatusDot tone={tone} />
        <strong>{statusTitle(m, chat.paused)}</strong>
        {running ? (
          <div className="task-controls">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => void window.wispx?.setPaused(!chat.paused)}
              disabled={chat.stopping}
            >
              <Icon name={chat.paused ? 'play' : 'pause'} size={13} />
              {chat.paused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className="btn btn-sm btn-danger-soft" onClick={() => void window.wispx?.cancelRun()} disabled={chat.stopping}>
              <Icon name="stop" size={12} />
              {chat.stopping ? 'Stopping…' : 'Stop'}
            </button>
          </div>
        ) : null}
      </header>

      {running ? (
        <p className="task-note">
          {chat.paused ? 'Paused. Resume to continue or Stop to end. ' : ''}
          Press <kbd>Esc</kbd> <kbd>Esc</kbd> to stop at any time.
        </p>
      ) : null}

      {running && chat.pendingConfirm ? (
        <div className="approve">
          <div className="approve-title">
            <Icon name="shield" size={14} /> Approve this action?
          </div>
          <p>
            <code>{chat.pendingConfirm.command}</code>
            {chat.pendingConfirm.reason ? <span className="approve-reason"> {chat.pendingConfirm.reason}</span> : null}
          </p>
          <div className="row-end">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => void window.wispx?.confirmAction(chat.pendingConfirm!.id, false)}>
              Skip
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void window.wispx?.confirmAction(chat.pendingConfirm!.id, true)}>
              Approve once
            </button>
          </div>
        </div>
      ) : null}

      {m.status === 'dry-run' ? <p className="task-note">Nothing was clicked or typed. The commands were only simulated.</p> : null}
      {finished && m.text ? <div className="task-summary">{m.text}</div> : null}

      {all.length > 0 ? (
        <details key={`${m.id}-${m.status ?? ''}`} className="steps" open={running ? true : undefined}>
          <summary>
            <Icon name="chevron" size={12} />
            {running ? 'Live steps' : `Steps (${shown.length})`}
          </summary>
          <div className="steps-log">
            {shown.length === 0 ? (
              <div className="log-line is-dim">Starting Wispx…</div>
            ) : (
              shown.map((line, k) => (
                <div key={k} className={`log-line ${isBadLine(line) ? 'is-bad' : ''}`}>
                  {line}
                </div>
              ))
            )}
          </div>
        </details>
      ) : null}

      {finished && m.status !== 'error' ? (
        <footer className="task-feedback">
          {feedback === 'good' ? (
            <span className="muted">Thanks, marked as worked.</span>
          ) : feedback === 'bad' ? (
            <span className="muted">Tell Wispx what went wrong below{replying ? ' (replying)' : ''}.</span>
          ) : (
            <>
              <span className="muted">Did it work?</span>
              <button type="button" className="chip-btn" onClick={onGood}>
                <Icon name="thumbUp" size={13} /> Yes
              </button>
              <button type="button" className="chip-btn" onClick={onBad}>
                <Icon name="thumbDown" size={13} /> Fix it
              </button>
            </>
          )}
        </footer>
      ) : null}
    </article>
  )
}

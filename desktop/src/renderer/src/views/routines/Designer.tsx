import { useEffect, useRef } from 'react'
import { Icon } from '../../components/Icon'
import { Badge, Banner, Field, SectionHeader } from '../../components/ui'
import type { DesignerApi } from '../../state/useDesigner'

export function Designer(props: {
  designer: DesignerApi
  running: boolean
  onBack: () => void
  addRoutine: (name: string, task: string, mode: string) => Promise<{ ok: boolean; error?: string }>
  onTest: (task: string, name: string) => void
  onRunLive: (task: string, name: string) => void
  onSchedule: (name: string) => void
}) {
  const { designer: d, running, onBack, addRoutine, onTest, onRunLive, onSchedule } = props
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [d.messages, d.busy, d.draft])

  const save = async (thenSchedule: boolean) => {
    if (!d.draft) return
    const filled = d.filled()
    if (!filled) return
    const name = d.draft.name.trim()
    if (!name) {
      d.setError('Give the routine a name first')
      return
    }
    d.setBusy(true)
    d.setError(null)
    const res = await addRoutine(name, filled, 'drive')
    d.setBusy(false)
    if (!res.ok) {
      d.setError(res.error || 'Could not save the routine')
      return
    }
    d.setDraft({ ...d.draft, task: filled, vars: [] })
    if (thenSchedule) onSchedule(name)
    else d.setNotice(`Saved routine "${name}" to your routines.`)
  }

  return (
    <div className="page designer">
      <SectionHeader
        title="Create with AI"
        onBack={onBack}
        actions={
          d.messages.length > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={d.reset}>
              Start over
            </button>
          ) : null
        }
      />
      <div className="page-body designer-body">
        {d.messages.length === 0 ? (
          <div className="designer-intro">
            <div className="empty-icon">
              <Icon name="sparkle" size={20} />
            </div>
            <p>
              Describe a task in your own words, for example: <em>“Open Chrome in my Work profile, open ChatGPT, create an image about …, download it, then post it to
              Pinterest with a caption.”</em>
            </p>
            <p className="muted small">I’ll ask a few questions and draft the task. Test it as a demo before saving or running it live.</p>
          </div>
        ) : null}

        {d.messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'msg-user' : 'msg-ai'}>
            <div className="bubble">{m.content}</div>
          </div>
        ))}
        {d.busy && !d.draft ? (
          <div className="msg-ai">
            <div className="bubble typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : null}

        {d.draft ? (
          <div className="card draft">
            <div className="list-title">
              <strong>Draft task</strong>
              <Badge tone="accent">Test as a demo first</Badge>
            </div>
            {d.draft.description ? <p className="list-desc">{d.draft.description}</p> : null}
            <div className="form">
              {d.draft.vars.map((v) => (
                <Field key={v.key} label={v.label}>
                  <input
                    className="input"
                    value={d.vars[v.key] ?? ''}
                    placeholder={v.placeholder || ''}
                    onChange={(e) => d.setVars({ ...d.vars, [v.key]: e.target.value })}
                    spellCheck={false}
                  />
                </Field>
              ))}
              <Field label="Routine name">
                <input className="input" value={d.draft.name} maxLength={60} onChange={(e) => d.setDraft({ ...d.draft!, name: e.target.value })} spellCheck={false} />
              </Field>
              <Field label="Task" hint="Posts, sends and other sensitive actions still stop for your approval.">
                <textarea className="input textarea" rows={5} value={d.draft.task} onChange={(e) => d.setDraft({ ...d.draft!, task: e.target.value })} spellCheck={false} />
              </Field>
            </div>
            <div className="row-start wrap">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={running}
                onClick={() => {
                  const filled = d.filled()
                  if (filled) {
                    d.setError(null)
                    onTest(filled, d.draft!.name)
                  }
                }}
              >
                <Icon name="play" size={12} /> Test as demo
              </button>
              <button type="button" className="btn btn-sm" disabled={d.busy} onClick={() => void save(false)}>
                Save
              </button>
              <button type="button" className="btn btn-sm" disabled={d.busy} onClick={() => void save(true)}>
                Save &amp; schedule
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                disabled={running}
                onClick={() => {
                  const filled = d.filled()
                  if (filled) onRunLive(filled, d.draft!.name.trim() || 'Designed task')
                }}
              >
                Run live…
              </button>
            </div>
          </div>
        ) : null}

        {d.error ? <Banner tone="error" onClose={() => d.setError(null)}>{d.error}</Banner> : null}
        {d.notice ? <Banner tone="success" onClose={() => d.setNotice(null)}>{d.notice}</Banner> : null}
        <div ref={endRef} />
      </div>

      <div className="chat-dock">
        <form
          className="composer composer-compact"
          onSubmit={(e) => {
            e.preventDefault()
            void d.send()
          }}
        >
          <input
            className="composer-input"
            value={d.input}
            onChange={(e) => d.setInput(e.target.value)}
            placeholder={d.messages.length === 0 ? 'Describe your task…' : 'Answer, or ask for changes…'}
            aria-label="Message the task designer"
            spellCheck={false}
            disabled={d.busy}
            autoFocus
          />
          <button type="submit" className="send-btn" aria-label="Send to designer" disabled={!d.input.trim() || d.busy}>
            <Icon name="send" size={16} stroke={2.2} />
          </button>
        </form>
      </div>
    </div>
  )
}

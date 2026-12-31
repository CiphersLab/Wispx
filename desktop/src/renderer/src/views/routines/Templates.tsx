import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Badge, Banner, EmptyState, Field, SectionHeader } from '../../components/ui'
import { fillTemplate } from '../../lib/format'

export function TemplateList(props: {
  items: WispxTemplate[]
  loading: boolean
  error: string | null
  community: boolean
  running: boolean
  onUse: (t: WispxTemplate) => void
  onRun: (t: WispxTemplate) => void
}) {
  const { items, loading, error, community, running, onUse, onRun } = props
  if (loading) return <div className="skeleton-list" aria-busy="true"><div /><div /><div /></div>
  return (
    <>
      {error ? <Banner tone={community ? 'info' : 'error'}>{error}</Banner> : null}
      {!error && items.length === 0 ? (
        <EmptyState icon="globe" title={community ? 'No community routines yet' : 'No templates'}>
          {community ? 'Share one of yours with “Publish to community” to add the first.' : null}
        </EmptyState>
      ) : null}
      <ul className="card-grid">
        {items.map((t) => (
          <li key={t.id} className="card">
            <div className="list-title">
              <strong>{t.title}</strong>
              <Badge>{t.category}</Badge>
            </div>
            {t.description ? <p className="list-desc clamp-2">{t.description}</p> : null}
            <div className="row-start">
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onUse(t)}>
                {community ? 'Use / edit' : 'Use template'}
              </button>
              {community ? (
                <button type="button" className="btn btn-sm" disabled={running} onClick={() => onRun(t)}>
                  <Icon name="play" size={12} /> Run now
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export function TemplateForm(props: {
  template: WispxTemplate
  running: boolean
  onBack: () => void
  onSave: (name: string, task: string) => Promise<{ ok: boolean; error?: string }>
  onRun: (task: string, name: string) => void
}) {
  const { template: t, running, onBack, onSave, onRun } = props
  const [values, setValues] = useState<Record<string, string>>({})
  const [name, setName] = useState(t.title)
  const [task, setTask] = useState(t.task)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeVar = (key: string, value: string) => {
    const next = { ...values, [key]: value }
    setValues(next)
    setTask(fillTemplate(t.task, t.vars, next))
  }

  return (
    <div className="page">
      <SectionHeader title={t.title} onBack={onBack} />
      <div className="page-body">
        {t.description ? <p className="muted">{t.description}</p> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <div className="form">
          {t.vars.map((v) => (
            <Field key={v.key} label={v.label}>
              <input className="input" value={values[v.key] ?? ''} placeholder={v.placeholder || ''} onChange={(e) => changeVar(v.key, e.target.value)} spellCheck={false} />
            </Field>
          ))}
          <Field label="Routine name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} spellCheck={false} />
          </Field>
          <Field label="Task" hint="Editable. Make it yours.">
            <textarea className="input textarea" rows={5} value={task} onChange={(e) => setTask(e.target.value)} spellCheck={false} />
          </Field>
        </div>
      </div>
      <div className="page-foot">
        <button type="button" className="btn btn-ghost" disabled={!task.trim() || running} onClick={() => onRun(task.trim(), name.trim() || t.title)}>
          Run now
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!name.trim() || !task.trim() || busy}
          onClick={async () => {
            setBusy(true)
            setError(null)
            const res = await onSave(name.trim(), task.trim())
            setBusy(false)
            if (!res.ok) setError(res.error || 'Could not save the routine')
          }}
        >
          {busy ? 'Saving…' : 'Save routine'}
        </button>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Badge, Banner, EmptyState, Field, IconButton, Menu, SectionHeader } from '../../components/ui'
import { defaultScheduleAt, repeatLabel, scheduleWhen } from '../../lib/format'

export interface ScheduleFormState {
  id?: string
  routine: string
  at: string
  repeat: WispxRepeat
  allowUnattended: boolean
}

export function newScheduleForm(routine: string): ScheduleFormState {
  return { routine, at: defaultScheduleAt(), repeat: 'once', allowUnattended: false }
}

export function ScheduleList(props: {
  schedules: WispxSchedule[]
  running: boolean
  hasRoutines: boolean
  onNew: () => void
  onEdit: (s: WispxSchedule) => void
  onRemove: (id: string) => void
  onRunNow: (id: string) => void
}) {
  const { schedules, running, hasRoutines, onNew, onEdit, onRemove, onRunNow } = props
  return (
    <>
      {schedules.length === 0 ? (
        <EmptyState icon="clock" title="Nothing scheduled">
          {hasRoutines ? 'Pick a routine and a time and Wispx runs it for you.' : 'Save a routine first, then schedule it here.'}
        </EmptyState>
      ) : (
        <ul className="list">
          {schedules.map((s) => (
            <li key={s.id} className="list-row">
              <div className="list-main">
                <div className="list-title">
                  <strong>{s.routine}</strong>
                  <Badge tone={s.nextRun ? 'accent' : s.missed ? 'warn' : 'neutral'}>{repeatLabel(s.repeat)}</Badge>
                  {s.allowUnattended ? <Badge tone="warn">no prompts</Badge> : null}
                </div>
                <p className="list-desc">{scheduleWhen(s)}</p>
              </div>
              <div className="list-actions">
                <button type="button" className="btn btn-sm" disabled={running} onClick={() => onRunNow(s.id)}>
                  <Icon name="play" size={12} /> Run
                </button>
                <IconButton icon="gear" label={`Edit schedule for ${s.routine}`} onClick={() => onEdit(s)} />
                <Menu label={`More for ${s.routine}`} items={[{ label: 'Delete', icon: 'trash', danger: true, onSelect: () => onRemove(s.id) }]} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {hasRoutines ? (
        <button type="button" className="btn btn-ghost btn-sm self-start" onClick={onNew}>
          <Icon name="plus" size={14} /> New schedule
        </button>
      ) : null}
    </>
  )
}

export function ScheduleForm(props: {
  initial: ScheduleFormState
  routines: WispxRoutine[]
  onBack: () => void
  onSave: (form: ScheduleFormState) => Promise<{ ok: boolean; error?: string }>
}) {
  const { initial, routines, onBack, onSave } = props
  const [form, setForm] = useState<ScheduleFormState>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="page">
      <SectionHeader title={form.id ? 'Edit schedule' : 'Schedule a routine'} onBack={onBack} />
      <div className="page-body">
        {error ? <Banner tone="error">{error}</Banner> : null}
        <div className="form">
          <Field label="Routine">
            <select className="input" value={form.routine} onChange={(e) => setForm({ ...form, routine: e.target.value })}>
              {!routines.some((r) => r.name === form.routine) && <option value={form.routine}>{form.routine}</option>}
              {routines.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="form-row">
            <Field label="Date and time">
              <input className="input" type="datetime-local" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} />
            </Field>
            <Field label="Repeat">
              <select className="input" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value as WispxRepeat })}>
                <option value="once">Once</option>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Every week</option>
              </select>
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={form.allowUnattended} onChange={(e) => setForm({ ...form, allowUnattended: e.target.checked })} />
            <span>
              <strong>Run without confirmation prompts</strong>
              <small>Typing, posting and similar actions run without asking. Quit/close shortcuts are still skipped.</small>
            </span>
          </label>
          <p className="muted small">
            Wispx will control your mouse and keyboard at the scheduled time, even if you are away. Each run shows up in chat, and Stop/Pause still work.
          </p>
        </div>
      </div>
      <div className="page-foot">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !form.at || !form.routine}
          onClick={async () => {
            setBusy(true)
            setError(null)
            const res = await onSave(form)
            setBusy(false)
            if (!res.ok) setError(res.error || 'Could not save the schedule')
          }}
        >
          {busy ? 'Saving…' : 'Save schedule'}
        </button>
      </div>
    </div>
  )
}

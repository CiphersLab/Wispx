import { useState } from 'react'
import { Badge } from '../../components/ui'
import { modeLabel } from '../../lib/format'

export function UserMessage(props: {
  message: WispxChatMessage
  canSave: boolean
  onSave: (name: string) => Promise<boolean>
}) {
  const { message: m, canSave, onSave } = props
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  return (
    <div className="msg-user">
      <div className="bubble">{m.text}</div>
      <div className="msg-meta">
        <Badge tone={m.mode === 'dry-run' ? 'neutral' : 'accent'}>{modeLabel(m.mode)}</Badge>
        {m.scheduled ? <Badge>Scheduled</Badge> : null}
        {m.routine ? <Badge>{m.routine}</Badge> : null}
        {canSave ? (
          <button type="button" className="link" onClick={() => setOpen((v) => !v)}>
            {open ? 'Cancel' : 'Save as routine'}
          </button>
        ) : null}
      </div>
      {open ? (
        <form
          className="inline-form"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim()) return
            setSaving(true)
            const ok = await onSave(name.trim())
            setSaving(false)
            if (ok) {
              setOpen(false)
              setName('')
            }
          }}
        >
          <input
            className="input input-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Routine name, e.g. check mail"
            autoFocus
            spellCheck={false}
            maxLength={60}
          />
          <button type="submit" className="btn btn-sm btn-primary" disabled={!name.trim() || saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </form>
      ) : null}
    </div>
  )
}

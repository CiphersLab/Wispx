import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Badge, Banner, Field, SectionHeader } from '../../components/ui'
import { parseShareJson, sharePayload } from '../../lib/format'

const COMMUNITY_URL = 'https://github.com/CiphersLab/Wispx/new/main/community/routines'

export function ShareSheet({ routine: r, onBack }: { routine: WispxRoutine; onBack: () => void }) {
  const [notice, setNotice] = useState<string | null>(null)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sharePayload(r))
      setNotice(`Copied share text for "${r.name}". Paste it to someone, or into Import.`)
    } catch {
      setNotice('Could not copy to the clipboard')
    }
  }

  const saveFile = async () => {
    const res = await window.wispx?.shareSave({ name: r.name, task: r.task, mode: r.mode })
    if (res?.ok) setNotice(`Saved share file: ${res.path}`)
    else if (!res?.canceled) setNotice(res?.error || 'Could not save the share file')
  }

  const publish = async () => {
    try {
      await navigator.clipboard.writeText(sharePayload(r))
    } catch {
      /* clipboard best effort */
    }
    await window.wispx?.openExternal(COMMUNITY_URL)
    setNotice('Copied the routine JSON. Paste it into a new file in that repository and open a pull request to publish it.')
  }

  return (
    <div className="page">
      <SectionHeader title={`Share “${r.name}”`} onBack={onBack} />
      <div className="page-body">
        {notice ? <Banner onClose={() => setNotice(null)}>{notice}</Banner> : null}
        <div className="card">
          <p className="list-desc">{r.task}</p>
        </div>
        <div className="action-list">
          <button type="button" className="action-row" onClick={() => void copy()}>
            <Icon name="copy" size={16} />
            <span>
              <strong>Copy share text</strong>
              <small>JSON you can paste into a message.</small>
            </span>
          </button>
          <button type="button" className="action-row" onClick={() => void saveFile()}>
            <Icon name="file" size={16} />
            <span>
              <strong>Save to file…</strong>
              <small>A small .json file anyone can import.</small>
            </span>
          </button>
          <button type="button" className="action-row" onClick={() => void publish()}>
            <Icon name="globe" size={16} />
            <span>
              <strong>Publish to community…</strong>
              <small>Opens GitHub so you can submit a pull request.</small>
            </span>
          </button>
        </div>
        <p className="muted small">
          Share text holds only the routine name, task and mode, never schedules or history. Don’t put passwords or private data in a routine you share.
        </p>
      </div>
    </div>
  )
}

export function ImportSheet(props: {
  running: boolean
  onBack: () => void
  onSave: (r: WispxRoutine) => Promise<{ ok: boolean; error?: string }>
  onRun: (r: WispxRoutine) => void
}) {
  const { running, onBack, onSave, onRun } = props
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<WispxRoutine | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const doPreview = (raw: string) => {
    setError(null)
    try {
      setPreview(parseShareJson(raw))
    } catch (err) {
      setPreview(null)
      setError((err as Error).message)
    }
  }

  const openFile = async () => {
    setError(null)
    const res = await window.wispx?.shareOpen()
    if (res?.ok && res.text) {
      setText(res.text)
      doPreview(res.text)
    } else if (res && !res.ok) {
      setError(res.error || 'Could not read the file')
    }
  }

  return (
    <div className="page">
      <SectionHeader title="Import a routine" onBack={onBack} />
      <div className="page-body">
        {error ? <Banner tone="error">{error}</Banner> : null}
        {!preview ? (
          <>
            <Field label="Share text">
              <textarea
                className="input textarea mono"
                rows={6}
                placeholder="Paste routine share text (JSON) here…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                spellCheck={false}
              />
            </Field>
            <div className="row-start">
              <button type="button" className="btn btn-primary btn-sm" disabled={!text.trim()} onClick={() => doPreview(text)}>
                Preview
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void openFile()}>
                <Icon name="file" size={13} /> Open file…
              </button>
            </div>
          </>
        ) : (
          <div className="card">
            <div className="list-title">
              <strong>{preview.name}</strong>
              <Badge>{preview.mode === 'dry-run' ? 'Dry run' : 'Drive'}</Badge>
            </div>
            <p className="list-desc pre">{preview.task}</p>
            <Banner tone="warn">These are someone else’s instructions. Read them before running. Wispx’s safety gate and confirmations still apply.</Banner>
          </div>
        )}
      </div>
      {preview ? (
        <div className="page-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setPreview(null)}>
            Back
          </button>
          <button type="button" className="btn" disabled={running} onClick={() => onRun(preview)}>
            Run once
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const res = await onSave(preview)
              setBusy(false)
              if (!res.ok) setError(res.error || 'Could not save the routine')
            }}
          >
            Save to my routines
          </button>
        </div>
      ) : null}
    </div>
  )
}

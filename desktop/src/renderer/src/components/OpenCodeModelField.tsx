import { Field } from './ui'

export interface OpenCodeModel {
  id: string
  free: boolean
}

export function OpenCodeModelField(props: {
  value: string
  onChange: (value: string) => void
  models: OpenCodeModel[]
  busy: boolean
  error: string | null
  onRetry: () => void
}) {
  const { value, onChange, models, busy, error, onRetry } = props
  const free = models.filter((m) => m.free)
  const other = models.filter((m) => !m.free)
  const known = models.some((m) => m.id === value)
  let note: string
  if (models.length) {
    note = `${models.length} models on your OpenCode login (${free.length} free).`
  } else if (busy) {
    note = 'Loading models available to your OpenCode login…'
  } else {
    note = 'Leave it on the default, or retry after `opencode auth login`.'
  }
  return (
    <Field
      label="OpenCode model"
      hint={
        error ? (
          <>
            Could not load models: {error}{' '}
            <button type="button" className="link" onClick={onRetry}>
              Retry
            </button>
          </>
        ) : (
          note
        )
      }
    >
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)} disabled={busy} aria-label="OpenCode model">
        <option value="">{busy ? 'Loading models…' : 'OpenCode default (from your login)'}</option>
        {value && !known ? <option value={value}>{value}</option> : null}
        {free.length > 0 && (
          <optgroup label={`Free models (${free.length})`}>
            {free.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </optgroup>
        )}
        {other.length > 0 && (
          <optgroup label={`On your OpenCode plan (${other.length})`}>
            {other.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </Field>
  )
}

import { FormEvent, forwardRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Segmented } from '../../components/ui'
import { Mode, NATIVE_MISSING_TIP } from '../../lib/constants'

interface Props {
  text: string
  setText: (v: string) => void
  onSubmit: (e?: FormEvent) => void
  running: boolean
  correcting: boolean
  mode: Mode
  setMode: (m: Mode) => void
  modes: { id: Mode; label: string; blurb: string; available: boolean }[]
}

export const Composer = forwardRef<HTMLTextAreaElement, Props>(function Composer(props, ref) {
  const { text, setText, onSubmit, running, correcting, mode, setMode, modes } = props
  const [listening, setListening] = useState(false)
  const active = modes.find((m) => m.id === mode) ?? modes[0]

  return (
    <form className={`composer ${listening ? 'is-listening' : ''}`} onSubmit={onSubmit}>
      <textarea
        ref={ref}
        className="composer-input"
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onSubmit()
          }
        }}
        placeholder={
          listening
            ? 'Listening…'
            : correcting
              ? 'What went wrong? e.g. the last step did not open the profile'
              : 'Ask Wispx to do something, or /run <routine>'
        }
        aria-label="Ask Wispx"
        spellCheck={false}
        disabled={running}
      />
      <div className="composer-bar">
        <Segmented
          label="Mode"
          size="sm"
          value={mode}
          onChange={setMode}
          disabled={running}
          options={modes.map((m) => ({ id: m.id, label: m.label, disabled: !m.available, title: m.available ? m.blurb : NATIVE_MISSING_TIP }))}
        />
        <div className="composer-actions">
          <button
            type="button"
            className={`icon-btn mic ${listening ? 'is-active' : ''}`}
            title="Hold to talk"
            aria-label="Hold to talk"
            disabled={running}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              setListening(true)
            }}
            onPointerUp={() => setListening(false)}
            onPointerCancel={() => setListening(false)}
          >
            <Icon name="mic" size={16} />
          </button>
          <button type="submit" className="send-btn" aria-label="Send" disabled={!text.trim() || running}>
            <Icon name="send" size={16} stroke={2.2} />
          </button>
        </div>
      </div>
      <p className="composer-hint">{active.blurb}</p>
    </form>
  )
})

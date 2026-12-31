import { ReactNode, useEffect, useRef, useState } from 'react'
import { Icon, IconName } from './Icon'

export function IconButton(props: {
  icon: IconName
  label: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  title?: string
  size?: number
}) {
  const { icon, label, onClick, active, disabled, title, size } = props
  return (
    <button
      type="button"
      className={`icon-btn ${active ? 'is-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
    >
      <Icon name={icon} size={size ?? 16} />
    </button>
  )
}

export function Segmented<T extends string>(props: {
  value: T
  options: { id: T; label: string; disabled?: boolean; title?: string }[]
  onChange: (id: T) => void
  label: string
  size?: 'sm' | 'md'
  disabled?: boolean
}) {
  const { value, options, onChange, label, size = 'md', disabled } = props
  return (
    <div className={`segmented seg-${size}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`seg-item ${value === o.id ? 'is-on' : ''}`}
          disabled={disabled || o.disabled}
          title={o.title}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field(props: { label: string; hint?: ReactNode; children: ReactNode; as?: 'label' | 'div' }) {
  const Tag = props.as ?? 'label'
  return (
    <Tag className="field">
      <span className="field-label">{props.label}</span>
      {props.children}
      {props.hint ? <small className="field-hint">{props.hint}</small> : null}
    </Tag>
  )
}

export function Banner({ tone = 'info', children, onClose }: { tone?: 'info' | 'error' | 'success' | 'warn'; children: ReactNode; onClose?: () => void }) {
  return (
    <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="banner-body">{children}</div>
      {onClose ? (
        <button type="button" className="banner-x" onClick={onClose} aria-label="Dismiss">
          <Icon name="close" size={14} />
        </button>
      ) : null}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'accent' | 'warn' | 'success' | 'danger'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function StatusDot({ tone }: { tone: 'ok' | 'busy' | 'paused' | 'error' | 'off' }) {
  return <span className={`dot dot-${tone}`} aria-hidden="true" />
}

export function EmptyState({ icon, title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon ? (
        <div className="empty-icon">
          <Icon name={icon} size={20} />
        </div>
      ) : null}
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
    </div>
  )
}

export function SectionHeader({ title, onBack, actions }: { title: string; onBack?: () => void; actions?: ReactNode }) {
  return (
    <div className="section-head">
      {onBack ? <IconButton icon="back" label="Back" onClick={onBack} /> : null}
      <h2>{title}</h2>
      <div className="section-actions">{actions}</div>
    </div>
  )
}

export function Menu(props: { label: string; items: { label: string; icon?: IconName; danger?: boolean; onSelect: () => void }[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div className="menu-wrap" ref={ref}>
      <IconButton icon="more" label={props.label} onClick={() => setOpen((v) => !v)} active={open ? true : undefined} />
      {open ? (
        <div className="menu" role="menu">
          {props.items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className={`menu-item ${it.danger ? 'is-danger' : ''}`}
              onClick={() => {
                setOpen(false)
                it.onSelect()
              }}
            >
              {it.icon ? <Icon name={it.icon} size={14} /> : null}
              {it.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { cleanError, fillTemplate } from '../lib/format'

/** AI task designer conversation + draft, persisted through the main process. */
export function useDesigner() {
  const [messages, setMessages] = useState<WispxDesignMessage[]>([])
  const [draft, setDraft] = useState<WispxDesignDraft | null>(null)
  const [vars, setVars] = useState<Record<string, string>>({})
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    window.wispx
      ?.designerGet()
      .then((d) => {
        if (Array.isArray(d?.messages) && d.messages.length) setMessages(d.messages)
        if (d?.draft) setDraft(d.draft)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    window.wispx?.designerSave({ messages, draft }).catch(() => undefined)
  }, [messages, draft])

  /** Returns the task with variables filled, or null (and sets an error) if it is not ready. */
  const filled = useCallback((): string | null => {
    if (!draft) return null
    const out = fillTemplate(draft.task, draft.vars, vars)
    const missing = Array.from(new Set(Array.from(out.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)).map((m) => m[1])))
    if (missing.length) {
      setError(`Fill in the fields first: ${missing.join(', ')}`)
      return null
    }
    if (out.length > 500) {
      setError('The task text is too long (max 500 characters)')
      return null
    }
    return out
  }, [draft, vars])

  const send = useCallback(async () => {
    const raw = input.trim()
    if (!raw || busy) return
    setError(null)
    setNotice(null)
    const next: WispxDesignMessage[] = [...messages, { role: 'user', content: raw }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const res = await window.wispx?.designSend(next, draft)
      if (!res?.ok) {
        setError(res?.error || 'The task designer could not answer')
        return
      }
      setMessages([...next, { role: 'assistant', content: res.message || '' }])
      if (res.ready && res.draft) {
        setDraft(res.draft)
        setVars({})
      }
    } catch (err) {
      setError(cleanError(err))
    } finally {
      setBusy(false)
    }
  }, [busy, draft, input, messages])

  const reset = useCallback(() => {
    setMessages([])
    setDraft(null)
    setVars({})
    setError(null)
    setNotice(null)
    setInput('')
  }, [])

  return { messages, draft, setDraft, vars, setVars, input, setInput, busy, setBusy, error, setError, notice, setNotice, filled, send, reset }
}

export type DesignerApi = ReturnType<typeof useDesigner>

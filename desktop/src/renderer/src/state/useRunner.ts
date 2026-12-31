import { useCallback, useEffect, useMemo, useState } from 'react'
import { MODES, Mode } from '../lib/constants'
import { cleanError } from '../lib/format'

export interface PendingLive {
  text: string
  routine?: string
}

export interface Correction {
  assistantId: string
  task: string
  assistantText: string
  log: string[]
}

export type Notice = { tone: 'info' | 'error'; text: string } | null

export function composeCorrection(c: Correction, reply: string): string {
  const steps = c.log
    .filter((l) => /^cmd \d+\.\d+\s/.test(l) || l.startsWith('result:'))
    .slice(-14)
    .join('\n')
  return (
    `Original task: ${c.task}\n` +
    `Previous attempt ended with: ${c.assistantText || 'no result'}\n` +
    (steps ? `Commands from the previous attempt:\n${steps}\n` : '') +
    `The user says the task did not finish correctly: ${reply}\n` +
    'Look at the current screen and continue from where it stopped. Do not repeat actions that already worked.'
  )
}

/** Mode selection, live-run confirmation and task start. */
export function useRunner(nativeReady: boolean) {
  const [mode, setMode] = useState<Mode>('drive')
  const [pendingLive, setPendingLive] = useState<PendingLive | null>(null)
  const [correcting, setCorrecting] = useState<Correction | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const modes = useMemo(() => MODES.map((m) => ({ ...m, available: !m.needsNative || nativeReady })), [nativeReady])

  useEffect(() => {
    window.wispx?.setConfirming(Boolean(pendingLive))
  }, [pendingLive])

  const startRun = useCallback(async (request: string, modeToRun: Mode, confirmLive: boolean, routine?: string) => {
    setNotice(null)
    try {
      const res = await window.wispx?.runTask({ text: request, mode: modeToRun, confirmLive, routine })
      if (!res || !res.ok) setNotice({ tone: 'error', text: res?.error || 'Could not start the task' })
    } catch (err) {
      setNotice({ tone: 'error', text: cleanError(err) })
    }
  }, [])

  /** Runs in the current mode; Drive asks for confirmation first. */
  const submitRun = useCallback(
    (request: string, routine?: string) => {
      if (mode === 'drive') {
        setPendingLive({ text: request, routine })
        return
      }
      if (!modes.find((m) => m.id === mode)?.available) return
      void startRun(request, mode, false, routine)
    },
    [mode, modes, startRun]
  )

  const confirmLive = useCallback(() => {
    if (!pendingLive) return
    const payload = pendingLive
    setPendingLive(null)
    void startRun(payload.text, 'drive', true, payload.routine)
  }, [pendingLive, startRun])

  return { mode, setMode, modes, pendingLive, setPendingLive, correcting, setCorrecting, notice, setNotice, startRun, submitRun, confirmLive }
}

export type RunnerApi = ReturnType<typeof useRunner>

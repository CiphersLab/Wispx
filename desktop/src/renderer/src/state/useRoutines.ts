import { useCallback, useEffect, useState } from 'react'
import { cleanError } from '../lib/format'

type Result = { ok: boolean; error?: string }

/** Routines, templates, community catalog and schedules. */
export function useRoutines() {
  const [routines, setRoutines] = useState<WispxRoutine[]>([])
  const [templates, setTemplates] = useState<WispxTemplate[]>([])
  const [community, setCommunity] = useState<WispxTemplate[]>([])
  const [schedules, setSchedules] = useState<WispxSchedule[]>([])

  const loadRoutines = useCallback(async () => {
    try {
      const res = await window.wispx?.routinesList()
      if (res?.ok) setRoutines(res.routines)
    } catch {
      /* routines are optional */
    }
  }, [])

  const loadSchedules = useCallback(async () => {
    try {
      const res = await window.wispx?.schedulesList()
      if (res?.ok && res.schedules) setSchedules(res.schedules)
    } catch {
      /* schedules are optional */
    }
  }, [])

  useEffect(() => {
    void loadRoutines()
    void loadSchedules()
  }, [loadRoutines, loadSchedules])

  const addRoutine = useCallback(async (name: string, task: string, mode: string): Promise<Result> => {
    try {
      const res = await window.wispx?.routineAdd(name, task, mode === 'dry-run' ? 'dry-run' : 'drive')
      if (res?.ok) {
        setRoutines(res.routines)
        return { ok: true }
      }
      return { ok: false, error: res?.error || 'Could not save the routine' }
    } catch (err) {
      return { ok: false, error: cleanError(err) }
    }
  }, [])

  const removeRoutine = useCallback(async (name: string): Promise<Result> => {
    try {
      const res = await window.wispx?.routineRemove(name)
      if (res?.ok) setRoutines(res.routines)
      return { ok: Boolean(res?.ok), error: res?.error }
    } catch (err) {
      return { ok: false, error: cleanError(err) }
    }
  }, [])

  const loadTemplates = useCallback(async (): Promise<Result> => {
    if (templates.length) return { ok: true }
    try {
      const res = await window.wispx?.templates()
      if (res?.ok) {
        setTemplates(res.templates)
        return { ok: true }
      }
      return { ok: false, error: res?.error || 'Could not load templates' }
    } catch (err) {
      return { ok: false, error: cleanError(err) }
    }
  }, [templates.length])

  const loadCommunity = useCallback(async (): Promise<Result> => {
    try {
      const res = await window.wispx?.communityList()
      if (res?.ok) {
        setCommunity(res.routines)
        return { ok: true }
      }
      setCommunity([])
      return { ok: false, error: res?.error || 'Community catalog is not reachable right now' }
    } catch (err) {
      setCommunity([])
      return { ok: false, error: cleanError(err) }
    }
  }, [])

  const saveSchedule = useCallback(
    async (form: { id?: string; routine: string; at: string; repeat: WispxRepeat; allowUnattended: boolean }): Promise<Result> => {
      try {
        const res = await window.wispx?.scheduleSave(form)
        if (res?.ok && res.schedules) {
          setSchedules(res.schedules)
          return { ok: true }
        }
        return { ok: false, error: res?.error || 'Could not save the schedule' }
      } catch (err) {
        return { ok: false, error: cleanError(err) }
      }
    },
    []
  )

  const removeSchedule = useCallback(async (id: string) => {
    const res = await window.wispx?.scheduleRemove(id)
    if (res?.schedules) setSchedules(res.schedules)
  }, [])

  const runScheduleNow = useCallback(async (id: string): Promise<Result> => {
    try {
      const res = await window.wispx?.scheduleRunNow(id)
      if (res && !res.ok) return { ok: false, error: res.error || 'Could not start the routine' }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: cleanError(err) }
    }
  }, [])

  return {
    routines,
    templates,
    community,
    schedules,
    loadSchedules,
    addRoutine,
    removeRoutine,
    loadTemplates,
    loadCommunity,
    saveSchedule,
    removeSchedule,
    runScheduleNow
  }
}

export type RoutinesApi = ReturnType<typeof useRoutines>

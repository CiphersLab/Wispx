export function cleanError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  return msg.replace(/^Error invoking remote method '[^']+': /, '').replace(/^Error: /, '')
}

export function logInteresting(line: string): boolean {
  if (/^\s/.test(line) && !/^\s*(result|error|Error|Traceback)/.test(line)) return false
  if (/\[\s*\d+\.\d+\]/.test(line)) {
    return /(task:|cmd |result:|provider=|capture:|error|Error|Traceback|cannot|needs|FAIL|stopped)/.test(line)
  }
  return /(error|Error|Traceback|not found|cannot|needs|FAIL|Install|install|provider|OpenCode|codex|missing)/.test(line)
}

export function isBadLine(line: string): boolean {
  return /error|Error|Traceback|FAIL|not found/.test(line)
}

export function modeLabel(mode: ChatMode | undefined): string {
  if (mode === 'dry-run') return 'Dry run'
  if (mode === 'drive') return 'Drive'
  if (mode === 'background') return 'Background'
  if (mode === 'guide') return 'Guide'
  return ''
}

export function normName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toLocalAtInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function defaultScheduleAt(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  d.setSeconds(0, 0)
  return toLocalAtInput(d)
}

export function fillTemplate(task: string, vars: { key: string }[], values: Record<string, string>): string {
  let out = task
  for (const v of vars) {
    const val = (values[v.key] ?? '').trim()
    if (val) out = out.split(`{${v.key}}`).join(val)
  }
  return out
}

export function repeatLabel(r: WispxRepeat): string {
  return r === 'once' ? 'Once' : r === 'daily' ? 'Daily' : r === 'weekdays' ? 'Weekdays' : 'Weekly'
}

export function scheduleWhen(s: WispxSchedule): string {
  if (s.nextRun) return `Next: ${new Date(s.nextRun).toLocaleString()}`
  if (s.missed) return `Missed (was ${s.at.replace('T', ' ')})`
  if (s.done) return `Ran at ${s.lastRun ? new Date(s.lastRun).toLocaleString() : s.at.replace('T', ' ')}`
  return `At ${s.at.replace('T', ' ')}`
}

export function parseShareJson(text: string): WispxRoutine {
  if (!text.trim() || text.length > 16000) throw new Error('Share text is empty or too large')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('That is not valid routine JSON')
  }
  const d = (data ?? {}) as Record<string, unknown>
  if (d.format !== 'wispx-routine' || d.version !== 1) throw new Error('Not a Wispx routine share file')
  const name = typeof d.name === 'string' ? d.name.trim() : ''
  const task = typeof d.task === 'string' ? d.task.trim() : ''
  if (!name || name.length > 60 || !task || task.length > 500) throw new Error('Routine name or task is missing or too long')
  const mode = d.mode === 'dry-run' ? 'dry-run' : 'drive'
  return { name, task, mode }
}

export function sharePayload(r: { name: string; task: string; mode?: string }): string {
  return JSON.stringify(
    { format: 'wispx-routine', version: 1, name: r.name, task: r.task, mode: r.mode === 'dry-run' ? 'dry-run' : 'drive' },
    null,
    1
  )
}

export function shortPath(p: string): string {
  return p.split(/[\\/]/).slice(-2).join('/')
}

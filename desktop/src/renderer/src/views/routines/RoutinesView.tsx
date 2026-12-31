import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Badge, Banner, EmptyState, IconButton, Menu, Segmented } from '../../components/ui'
import { repeatLabel } from '../../lib/format'
import type { DesignerApi } from '../../state/useDesigner'
import type { RoutinesApi } from '../../state/useRoutines'
import type { RunnerApi } from '../../state/useRunner'
import { Designer } from './Designer'
import { ScheduleForm, ScheduleFormState, ScheduleList, newScheduleForm } from './Schedules'
import { ImportSheet, ShareSheet } from './Share'
import { TemplateForm, TemplateList } from './Templates'

type Section = 'mine' | 'templates' | 'community' | 'scheduled'
type Overlay =
  | null
  | { kind: 'designer' }
  | { kind: 'template'; template: WispxTemplate; from: Section }
  | { kind: 'schedule'; form: ScheduleFormState }
  | { kind: 'share'; routine: WispxRoutine }
  | { kind: 'import' }

export function RoutinesView(props: {
  routines: RoutinesApi
  runner: RunnerApi
  designer: DesignerApi
  running: boolean
  goToChat: () => void
}) {
  const { routines: api, runner, designer, running, goToChat } = props
  const [section, setSection] = useState<Section>('mine')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const run = (task: string, name: string) => {
    if (running) return
    runner.setNotice(null)
    runner.setCorrecting(null)
    runner.submitRun(task, name)
    goToChat()
  }

  const openSection = async (next: Section) => {
    setSection(next)
    setOverlay(null)
    setNotice(null)
    setLoadError(null)
    if (next === 'templates' || next === 'community') {
      setLoading(true)
      const res = next === 'templates' ? await api.loadTemplates() : await api.loadCommunity()
      setLoading(false)
      if (!res.ok) setLoadError(res.error || 'Could not load')
    }
    if (next === 'scheduled') void api.loadSchedules()
  }

  const scheduleFor = (name: string) => api.schedules.find((s) => s.routine === name && s.nextRun)

  if (overlay?.kind === 'designer') {
    return (
      <Designer
        designer={designer}
        running={running}
        onBack={() => setOverlay(null)}
        addRoutine={api.addRoutine}
        onTest={async (task, name) => {
          setOverlay(null)
          goToChat()
          await runner.startRun(task, 'dry-run', false, name)
        }}
        onRunLive={(task, name) => {
          setOverlay(null)
          runner.setPendingLive({ text: task, routine: name })
          goToChat()
        }}
        onSchedule={(name) => {
          setSection('scheduled')
          setOverlay({ kind: 'schedule', form: newScheduleForm(name) })
        }}
      />
    )
  }

  if (overlay?.kind === 'template') {
    return (
      <TemplateForm
        template={overlay.template}
        running={running}
        onBack={() => setOverlay(null)}
        onSave={async (name, task) => {
          const res = await api.addRoutine(name, task, overlay.template.mode)
          if (res.ok) {
            setOverlay(null)
            setSection('mine')
            setNotice({ tone: 'info', text: `Saved routine "${name}".` })
          }
          return res
        }}
        onRun={(task, name) => {
          setOverlay(null)
          run(task, name)
        }}
      />
    )
  }

  if (overlay?.kind === 'schedule') {
    return (
      <ScheduleForm
        initial={overlay.form}
        routines={api.routines}
        onBack={() => setOverlay(null)}
        onSave={async (form) => {
          const res = await api.saveSchedule(form)
          if (res.ok) {
            setOverlay(null)
            setSection('scheduled')
            setNotice({ tone: 'info', text: 'Schedule saved.' })
          }
          return res
        }}
      />
    )
  }

  if (overlay?.kind === 'share') {
    return <ShareSheet routine={overlay.routine} onBack={() => setOverlay(null)} />
  }

  if (overlay?.kind === 'import') {
    return (
      <ImportSheet
        running={running}
        onBack={() => setOverlay(null)}
        onSave={async (r) => {
          const res = await api.addRoutine(r.name, r.task, r.mode)
          if (res.ok) {
            setOverlay(null)
            setSection('mine')
            setNotice({ tone: 'info', text: `Saved "${r.name}" to your routines.` })
          }
          return res
        }}
        onRun={(r) => {
          setOverlay(null)
          run(r.task, r.name)
        }}
      />
    )
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Routines</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOverlay({ kind: 'designer' })}>
          <Icon name="sparkle" size={14} /> Create with AI
        </button>
      </div>
      <div className="page-sub">
        <Segmented
          label="Routine section"
          value={section}
          onChange={(s) => void openSection(s)}
          options={[
            { id: 'mine', label: 'Mine' },
            { id: 'templates', label: 'Templates' },
            { id: 'community', label: 'Community' },
            { id: 'scheduled', label: api.schedules.some((s) => s.nextRun) ? 'Scheduled •' : 'Scheduled' }
          ]}
        />
      </div>

      <div className="page-body">
        {notice ? (
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>
            {notice.text}
          </Banner>
        ) : null}

        {section === 'mine' && (
          <>
            {api.routines.length === 0 ? (
              <EmptyState icon="stack" title="No routines yet">
                Save a task from chat with “Save as routine”, start from a template, or let AI design one for you.
              </EmptyState>
            ) : (
              <ul className="list">
                {api.routines.map((r) => {
                  const sched = scheduleFor(r.name)
                  return (
                    <li key={r.name} className="list-row">
                      <div className="list-main">
                        <div className="list-title">
                          <strong>{r.name}</strong>
                          {r.mode === 'dry-run' ? <Badge>Dry run</Badge> : null}
                          {sched ? <Badge tone="accent">{repeatLabel(sched.repeat)}</Badge> : null}
                        </div>
                        <p className="list-desc" title={r.task}>
                          {r.task}
                        </p>
                      </div>
                      <div className="list-actions">
                        <button type="button" className="btn btn-sm" disabled={running} onClick={() => run(r.task, r.name)}>
                          <Icon name="play" size={12} /> Run
                        </button>
                        <IconButton icon="clock" label={`Schedule ${r.name}`} onClick={() => setOverlay({ kind: 'schedule', form: newScheduleForm(r.name) })} />
                        <Menu
                          label={`More actions for ${r.name}`}
                          items={[
                            { label: 'Share…', icon: 'share', onSelect: () => setOverlay({ kind: 'share', routine: r }) },
                            {
                              label: 'Delete',
                              icon: 'trash',
                              danger: true,
                              onSelect: async () => {
                                const res = await api.removeRoutine(r.name)
                                if (!res.ok && res.error) setNotice({ tone: 'error', text: res.error })
                              }
                            }
                          ]}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setOverlay({ kind: 'import' })}>
              <Icon name="download" size={14} /> Import a routine
            </button>
          </>
        )}

        {(section === 'templates' || section === 'community') && (
          <TemplateList
            items={section === 'templates' ? api.templates : api.community}
            loading={loading}
            error={loadError}
            community={section === 'community'}
            running={running}
            onUse={(t) => setOverlay({ kind: 'template', template: t, from: section })}
            onRun={(t) => run(t.task, t.title)}
          />
        )}

        {section === 'scheduled' && (
          <ScheduleList
            schedules={api.schedules}
            running={running}
            hasRoutines={api.routines.length > 0}
            onNew={() => setOverlay({ kind: 'schedule', form: newScheduleForm(api.routines[0]?.name ?? '') })}
            onEdit={(s) => setOverlay({ kind: 'schedule', form: { id: s.id, routine: s.routine, at: s.at, repeat: s.repeat, allowUnattended: s.allowUnattended } })}
            onRemove={(id) => void api.removeSchedule(id)}
            onRunNow={async (id) => {
              const res = await api.runScheduleNow(id)
              if (!res.ok) setNotice({ tone: 'error', text: res.error || 'Could not start the routine' })
              else goToChat()
            }}
          />
        )}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { get, put } from '../api'
import type { Status, SyllabusDomain } from '../types'
import { Load, Md, fmtPct, useAsync } from '../util'
import { usePrefs } from '../prefs'
import { Chip, Callout, Icon, PageHead, Progress, Segmented, Skeleton } from '../ui'

const STATUSES: [Status, string][] = [['not_started', 'Not started'], ['studying', 'Studying'], ['solid', 'Solid']]
const statusTone = (s: Status) => (s === 'solid' ? 'success' : s === 'studying' ? 'accent' : 'neutral') as 'success' | 'accent' | 'neutral'

function Note({ task, onStatus }: { task: string; onStatus: () => void }) {
  const { simple } = usePrefs()
  const [lvl, setLvl] = useState<'simple' | 'standard'>(simple ? 'simple' : 'standard')
  useEffect(() => { setLvl(simple ? 'simple' : 'standard') }, [simple])
  const s = useAsync(() => get<{ task: string; title: string; markdown: string; status: Status; level?: string; has_simple?: boolean }>(`/notes/${task}?level=${lvl}`), [task, lvl])
  const set = async (st: Status) => { await put(`/notes/${task}/status`, { status: st }); s.reload(); onStatus() }
  return (
    <div>
      <Link className="breadcrumb" to="/syllabus"><Icon name="left" size={18} />All tasks</Link>
      <Load s={s} skeleton={<div className="card"><Skeleton block={32} /><div style={{ height: 16 }} /><Skeleton lines={6} /></div>}>{s.data && (
        <>
          <div className="note-head"><div className="eyebrow">Task {s.data.task}</div><h1>{s.data.title}</h1></div>
          <div className="note-bar">
            <div className="field-block">
              <span className="cap" id="lvl-cap">Reading level</span>
              <Segmented value={lvl} onChange={setLvl} label="Reading level" options={[{ value: 'simple', label: 'Simple' }, { value: 'standard', label: 'Standard' }]} />
            </div>
            <div className="field-block">
              <span className="cap">My progress</span>
              <Segmented value={s.data.status} onChange={set} label="My progress on this task" options={STATUSES.map(([v, l]) => ({ value: v, label: l }))} />
            </div>
          </div>
          {lvl === 'simple' && s.data.level === 'standard' && <Callout tone="info">There is no simple version of this note yet, so you are reading the standard one.</Callout>}
          <article className="card article-card" aria-label={s.data.title}><Md text={s.data.markdown} /></article>
          <div className="row">
            <Link className="btn btn-primary btn-lg" to={`/practice?task=${task}`}><Icon name="target" />Practise this task</Link>
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => set('solid')} disabled={s.data.status === 'solid'}><Icon name="check" />Mark as solid</button>
          </div>
        </>
      )}</Load>
    </div>
  )
}

export default function Syllabus() {
  const { task } = useParams()
  const [tab, setTab] = useState<'tasks' | 'pdf'>('tasks')
  const s = useAsync(() => get<{ domains: SyllabusDomain[] }>('/syllabus'))
  const domains = s.data?.domains ?? []
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const setStatus = async (id: string, st: Status) => { await put(`/notes/${id}/status`, { status: st }); s.reload() }
  if (task) return <Note task={task} onStatus={s.reload} />
  const toggle = (id: number, cur: boolean) => setOpen(o => ({ ...o, [id]: !cur }))
  return (
    <div>
      <PageHead title="Syllabus" lead="Five domains, each with tasks to study. Open a task to read its note." actions={
        <Segmented value={tab} onChange={setTab} label="View" options={[{ value: 'tasks', label: 'Tasks' }, { value: 'pdf', label: 'Exam guide (PDF)' }]} />} />
      {tab === 'pdf' && <iframe className="pdf" src="/api/guide.pdf" title="Exam guide PDF" style={{ width: '100%', height: '78vh', border: '1px solid var(--border)', borderRadius: 'var(--r-md)' }} />}
      {tab === 'tasks' && (
        <Load s={s} skeleton={<div><div className="card"><Skeleton block={40} /></div><div className="card"><Skeleton block={40} /></div><div className="card"><Skeleton block={40} /></div></div>}>
          {domains.map((d, di) => {
            const solid = d.tasks.filter(t => t.status === 'solid').length
            const started = d.tasks.filter(t => t.status !== 'not_started').length
            const isOpen = open[d.id] ?? di === 0
            return (
              <section className="acc" key={d.id}>
                <h2 style={{ margin: 0 }}>
                  <button type="button" className="acc-btn" aria-expanded={isOpen} aria-controls={`dom-${d.id}`} onClick={() => toggle(d.id, isOpen)}>
                    <span>
                      <span className="eyebrow">Domain {d.id} · {Math.round(d.weight)}% of the exam</span>
                      <span style={{ display: 'block' }}>{d.name}</span>
                      <span className="meta">
                        <Progress value={(solid / Math.max(1, d.tasks.length)) * 100} tone="success" label={`Domain ${d.id}: ${solid} of ${d.tasks.length} tasks solid`} />
                        <span>{solid} of {d.tasks.length} solid{started > solid ? ` · ${started - solid} in progress` : ''}</span>
                      </span>
                    </span>
                    <Icon name="down" className="chev" />
                  </button>
                </h2>
                {isOpen && (
                  <div className="acc-panel" id={`dom-${d.id}`}>
                    {d.tasks.map(t => (
                      <div className="task" key={t.id}>
                        <span className="id">{t.id}</span>
                        <span className="ttl">{t.has_note ? <Link to={`/syllabus/${t.id}`}>{t.title}</Link> : t.title}</span>
                        <span className="info">{t.question_count} questions · {fmtPct(t.accuracy)} correct</span>
                        <span className="actions">
                          <select className={'status-select s-' + t.status.replace('_', '')} value={t.status} aria-label={`Status of task ${t.id}`} onChange={e => setStatus(t.id, e.target.value as Status)}>
                            {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                          <Link className="btn btn-secondary btn-sm" to={`/practice?task=${t.id}`}>Practice</Link>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </Load>
      )}
    </div>
  )
}

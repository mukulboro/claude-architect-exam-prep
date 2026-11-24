import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { get, put } from '../api'
import type { Status, SyllabusDomain } from '../types'
import { Load, Md, fmtPct, useAsync } from '../util'
import { usePrefs } from '../prefs'

const STATUSES: [Status, string][] = [['not_started', 'Not started'], ['studying', 'Studying'], ['solid', 'Solid']]

function Note({ task, onStatus }: { task: string; onStatus: () => void }) {
  const { simple } = usePrefs()
  const [lvl, setLvl] = useState<'simple' | 'standard'>(simple ? 'simple' : 'standard')
  useEffect(() => { setLvl(simple ? 'simple' : 'standard') }, [simple])
  const s = useAsync(() => get<{ task: string; title: string; markdown: string; status: Status; level?: string; has_simple?: boolean }>(`/notes/${task}?level=${lvl}`), [task, lvl])
  const set = async (st: Status) => { await put(`/notes/${task}/status`, { status: st }); s.reload(); onStatus() }
  return (
    <div className="card">
      <Load s={s}>{s.data && (
        <>
          <div className="row"><h2 style={{ margin: 0 }}>{s.data.task} {s.data.title}</h2><span className="spacer" />
            <Link to="/syllabus">close</Link></div>
          <div className="row" style={{ margin: '8px 0' }}>
            <select value={s.data.status} onChange={e => set(e.target.value as Status)}>
              {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <Link className="btn" to={`/practice?task=${task}`}>Practice this task</Link>
            <span className="level-switch" role="group" aria-label="Note level">
              <button className={lvl === 'simple' ? 'primary' : ''} aria-pressed={lvl === 'simple'} onClick={() => setLvl('simple')}>Simple</button>
              <button className={lvl === 'standard' ? 'primary' : ''} aria-pressed={lvl === 'standard'} onClick={() => setLvl('standard')}>Standard</button>
            </span>
            {lvl === 'simple' && s.data.level === 'standard' && <span className="muted small">No simple version yet; showing standard.</span>}
          </div>
          <Md text={s.data.markdown} />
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
  const setStatus = async (id: string, st: Status) => { await put(`/notes/${id}/status`, { status: st }); s.reload() }
  return (
    <div>
      <h1>Syllabus</h1>
      <div className="tabs">
        <button className={tab === 'tasks' ? 'on' : ''} onClick={() => setTab('tasks')}>Tasks</button>
        <button className={tab === 'pdf' ? 'on' : ''} onClick={() => setTab('pdf')}>Exam guide (PDF)</button>
      </div>
      {tab === 'pdf' && <iframe className="pdf" src="/api/guide.pdf" title="Exam guide" />}
      {tab === 'tasks' && (
        <>
          {task && <Note task={task} onStatus={s.reload} />}
          <Load s={s}>{domains.map(d => (
            <div className="card" key={d.id}>
              <h2 style={{ marginTop: 0 }}>Domain {d.id}: {d.name} <span className="pill">{Math.round(d.weight)}%</span></h2>
              <table className="t"><tbody>
                {d.tasks.map(t => (
                  <tr key={t.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{t.id}</td>
                    <td>{t.has_note ? <Link to={`/syllabus/${t.id}`}>{t.title}</Link> : t.title}</td>
                    <td className="muted small">{t.question_count} q · {fmtPct(t.accuracy)}</td>
                    <td>
                      <select value={t.status} onChange={e => setStatus(t.id, e.target.value as Status)}>
                        {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td><Link to={`/practice?task=${t.id}`}>practice</Link></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          ))}</Load>
        </>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { get, put } from '../api'
import type { Dashboard as D, PlanItem } from '../types'
import { Load, fmtPct, pct, useAsync } from '../util'
import PlanList from './PlanList'

export default function Dashboard() {
  const s = useAsync(() => get<D>('/dashboard'))
  const plan = useAsync(() => get<{ items: PlanItem[] }>('/plan'))
  const [date, setDate] = useState('')
  const d = s.data
  const saveDate = async () => { await put('/settings', { exam_date: date || null }); s.reload() }
  return (
    <div>
      <h1>Dashboard</h1>
      <Load s={s}>{d && (
        <>
          <div className="grid">
            <div className="card">
              <div className="muted">Days to exam</div>
              <div className="big">{d.days_to_exam ?? '—'}</div>
              <div className="row small" style={{ marginTop: 8 }}>
                <input type="date" defaultValue={d.exam_date ?? ''} onChange={e => setDate(e.target.value)} />
                <button onClick={saveDate}>Set</button>
              </div>
            </div>
            <div className="card">
              <div className="muted">Readiness (target {d.readiness.target})</div>
              <div className="big" style={{ color: d.readiness.score >= d.readiness.target ? 'var(--ok)' : 'var(--warn)' }}>
                {Math.round(d.readiness.score)}
              </div>
              <div className="bar" style={{ marginTop: 8 }}>
                <i style={{ width: Math.min(100, d.readiness.score) + '%' }} />
                <b style={{ left: d.readiness.target + '%' }} />
              </div>
              {d.readiness.basis && <div className="muted small">{d.readiness.basis}</div>}
            </div>
            <div className="card">
              <div className="muted">Streak</div>
              <div className="big">{d.streak_days} <span className="small muted">days</span></div>
              <div className="small muted">Questions today: {d.today.questions_done}</div>
            </div>
          </div>

          <div className="card">
            <h3>Accuracy by domain vs blueprint weight</h3>
            <DomainChart domains={d.domains} />
          </div>

          <div className="grid">
            <div className="card">
              <h3>Weakest 5 tasks</h3>
              {d.weakest_tasks.length === 0 && <div className="muted">Answer some questions first.</div>}
              <table className="t"><tbody>
                {d.weakest_tasks.map(t => (
                  <tr key={t.task}>
                    <td><Link to={`/syllabus/${t.task}`}>{t.task}</Link> {t.title}</td>
                    <td>{fmtPct(t.accuracy)} <span className="muted small">({t.answered})</span></td>
                    <td><Link to={`/practice?task=${t.task}`}>practice</Link></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
            <div className="card">
              <h3>Today's plan</h3>
              <Load s={plan}>
                {plan.data && <PlanList items={plan.data.items} onChange={items => plan.setData({ ...plan.data!, items })} />}
              </Load>
              <Link to="/plan" className="small">Open plan →</Link>
            </div>
          </div>
          {d.mock_history.length > 0 && (
            <div className="card">
              <h3>Mock history</h3>
              {d.mock_history.map(m => (
                <div key={m.id}><Link to={`/mock/${m.id}/report`}>{m.date}</Link> — {fmtPct(m.raw_pct)}</div>
              ))}
            </div>
          )}
        </>
      )}</Load>
    </div>
  )
}

function DomainChart({ domains }: { domains: D['domains'] }) {
  const rowH = 34, w = 600, lw = 150
  return (
    <svg viewBox={`0 0 ${w} ${domains.length * rowH + 24}`} style={{ width: '100%' }} role="img" aria-label="Domain accuracy">
      {domains.map((x, i) => {
        const y = i * rowH + 4
        const acc = pct(x.accuracy), wt = x.weight // 0-100
        const bw = w - lw - 50
        return (
          <g key={x.domain}>
            <text x={0} y={y + 16} fontSize="12" fill="var(--fg)">D{x.domain} {x.name.slice(0, 22)}</text>
            <rect x={lw} y={y + 4} width={bw} height={16} rx={4} fill="var(--code)" />
            {acc != null && <rect x={lw} y={y + 4} width={(bw * acc) / 100} height={16} rx={4} fill="var(--acc)" />}
            <rect x={lw + (bw * wt) / 100 - 1} y={y} width={2} height={24} fill="var(--warn)" />
            <text x={lw + bw + 6} y={y + 17} fontSize="12" fill="var(--fg)">{fmtPct(x.accuracy)}</text>
          </g>
        )
      })}
      <text x={lw} y={domains.length * rowH + 18} fontSize="11" fill="var(--muted)">bar = accuracy · orange tick = blueprint weight (% of 100 scale)</text>
    </svg>
  )
}

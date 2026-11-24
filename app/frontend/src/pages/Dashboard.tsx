import { useState } from 'react'
import { Link } from 'react-router-dom'
import { get, put } from '../api'
import type { Dashboard as D, PlanItem } from '../types'
import { Load, fmtPct, pct, useAsync } from '../util'
import { Callout, Chip, EmptyState, Icon, PageHead, Progress, Skeleton } from '../ui'
import PlanList from './PlanList'

const HeroSkeleton = () => (
  <div role="status" aria-busy="true"><span className="sr-only">Loading dashboard…</span>
    <div className="card"><Skeleton block={120} /></div><div className="card"><Skeleton lines={5} /></div></div>
)

export default function Dashboard() {
  const s = useAsync(() => get<D>('/dashboard'))
  const plan = useAsync(() => get<{ items: PlanItem[] }>('/plan'))
  const [date, setDate] = useState('')
  const d = s.data
  const saveDate = async () => { await put('/settings', { exam_date: date || null }); s.reload() }
  const ready = d ? Math.round(d.readiness.score) : 0
  const onTrack = d ? ready >= d.readiness.target : false
  const answeredAny = d ? d.domains.some(x => x.answered > 0) : false
  return (
    <div>
      <PageHead title="Dashboard" lead="Where you are today, and the one thing to do next." />
      <Load s={s} skeleton={<HeroSkeleton />}>{d && (
        <>
          <section className="card hero" aria-label="Exam countdown and readiness">
            <div>
              <div className="eyebrow">Days to exam</div>
              <div className="hero-num">{d.days_to_exam ?? '—'}{d.days_to_exam != null && <small>{d.days_to_exam === 1 ? 'day' : 'days'}</small>}</div>
              {d.exam_date ? <div className="muted">Exam date: {d.exam_date}</div> : <div className="muted">Set your exam date to start the countdown.</div>}
              <details open={!d.exam_date}>
                <summary>{d.exam_date ? 'Change exam date' : 'Set exam date'}</summary>
                <div className="row">
                  <label className="sr-only" htmlFor="exam-date">Exam date</label>
                  <input id="exam-date" type="date" defaultValue={d.exam_date ?? ''} onChange={e => setDate(e.target.value)} />
                  <button type="button" className="btn btn-secondary" onClick={saveDate}>Save date</button>
                </div>
              </details>
            </div>
            <div>
              <div className="eyebrow">Readiness</div>
              <div className="hero-num" style={{ color: onTrack ? 'var(--success-text)' : 'var(--text)' }}>{ready}<small>of 100</small></div>
              <div style={{ margin: 'var(--s-4) 0 0' }}>
                <Progress value={d.readiness.score} marker={d.readiness.target} tone={onTrack ? 'success' : 'accent'} label={`Readiness ${ready} out of 100, target ${d.readiness.target}`} height={14} />
                <div className="scale-labels"><span>0</span><span>Target: {d.readiness.target}</span><span>100</span></div>
              </div>
              <div style={{ marginTop: 'var(--s-3)' }}>
                {onTrack ? <Chip tone="success" icon="check">You have reached your target</Chip>
                  : <Chip tone="warn" icon="info">{d.readiness.target - ready} points to reach your target</Chip>}
              </div>
              <div className="stat-row">
                <span><b>{d.streak_days}</b> day streak</span>
                <span><b>{d.today.questions_done}</b> questions today</span>
              </div>
            </div>
          </section>

          {!answeredAny && (
            <Callout tone="info">You have not answered any questions yet. <Link to="/practice">Start with a few practice questions</Link> and your results will appear here.</Callout>
          )}

          <section className="card" aria-labelledby="dom-h">
            <div className="card-title"><h2 id="dom-h">Accuracy by domain</h2></div>
            <div className="legend" aria-hidden="true"><span><i className="acc" />Your accuracy</span><span><i className="wgt" />Share of the exam</span></div>
            <ul className="dom-list">
              {d.domains.map(x => {
                const acc = pct(x.accuracy)
                return (
                  <li key={x.domain}>
                    <div className="dom-row-head"><span className="dom-name"><span>Domain {x.domain}</span>{x.name}</span>
                      {x.answered === 0 && <Chip>Not started</Chip>}</div>
                    <div className="dom-bars">
                      <span className="lbl">Accuracy</span>
                      <Progress value={acc ?? 0} label={`Domain ${x.domain} accuracy`} tone={acc == null ? 'accent' : acc >= d.readiness.target ? 'success' : 'accent'} />
                      <span className="val">{fmtPct(x.accuracy)}</span>
                      <span className="lbl">Exam share</span>
                      <div className="progress weight" role="img" aria-label={`Domain ${x.domain} is ${Math.round(x.weight)} percent of the exam`}><div className="progress-fill" style={{ width: Math.min(100, x.weight) + '%' }} /></div>
                      <span className="val">{Math.round(x.weight)}%</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <div className="grid">
            <section className="card" aria-labelledby="weak-h">
              <div className="card-title"><h2 id="weak-h">Weakest five tasks</h2><Link to="/weak">All weak spots</Link></div>
              {d.weakest_tasks.length === 0 ? (
                <EmptyState title="Nothing to show yet" action={<Link className="btn btn-primary" to="/practice">Answer some questions</Link>}>Your weakest tasks appear after you practise.</EmptyState>
              ) : (
                <ol className="list">
                  {d.weakest_tasks.map((t, i) => (
                    <li key={t.task}>
                      <span className="rank" aria-hidden="true">{i + 1}</span>
                      <div className="grow"><Link className="t" to={`/syllabus/${t.task}`} style={{ color: 'var(--text)' }}>{t.task} {t.title}</Link>
                        <span className="sub">{fmtPct(t.accuracy)} correct · {t.answered} answered</span></div>
                      <Link className="btn btn-secondary btn-sm" to={`/practice?task=${t.task}`} aria-label={`Practice task ${t.task}`}>Practice</Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="card" aria-labelledby="plan-h">
              <div className="card-title"><h2 id="plan-h">Today's plan</h2><Link to="/plan">Open plan</Link></div>
              <Load s={plan} skeleton={<Skeleton lines={4} />}>
                {plan.data && <PlanList items={plan.data.items} onChange={items => plan.setData({ ...plan.data!, items })} />}
              </Load>
            </section>
          </div>
          {d.mock_history.length > 0 && (
            <section className="card" aria-labelledby="mh-h" style={{ marginTop: 'var(--s-4)' }}>
              <div className="card-title"><h2 id="mh-h">Mock exam history</h2><Link to="/mock">Mock exams</Link></div>
              <ul className="list">
                {d.mock_history.map(m => (
                  <li key={m.id}><div className="grow"><span className="t">{m.date}</span></div>
                    <Chip>{fmtPct(m.raw_pct)} correct</Chip>
                    <Link className="btn btn-secondary btn-sm" to={`/mock/${m.id}/report`}>Report<Icon name="arrow" size={16} /></Link></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}</Load>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { get, post, put } from '../api'
import type { Breakdown, MockData, MockRow, MockState, Report } from '../types'
import { usePrefs } from '../prefs'
import { Load, Md, fmtClock, fmtMs, fmtPct, useAsync, useKeys } from '../util'
import Options, { Explain, StyleBadges, keyToOption } from './Options'
import { Callout, Chip, ConfirmDialog, Drawer, EmptyState, ErrorState, Icon, PageHead, Progress, Segmented, Skeleton, useMedia } from '../ui'


export function MockHome() {
  const nav = useNavigate()
  const s = useAsync(() => get<MockRow[]>('/mocks'))
  const rows = s.data ?? []
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const banks = useAsync(() => get<{ medium: number; hard: number }>('/mock/banks'))
  const [mode, setMode] = useState<'standard' | 'medium' | 'hard'>('standard')
  const start = async () => {
    setBusy(true)
    try { const r = await post<MockData>('/mock/start', { mode }); nav(`/mock/${r.mock_id ?? r.id}`) }
    catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const open = rows.filter(r => r.status !== 'finished')
  const done = rows.filter(r => r.status === 'finished')
  return (
    <div>
      <PageHead title="Mock exam" lead="A full practice exam in real conditions. You see no answers until the end." />
      <section className="card" aria-label="Start a mock exam">
        <div className="row" style={{ gap: 'var(--s-6)', marginBottom: 'var(--s-5)' }}>
          <div><b className="hero-num" style={{ fontSize: 'var(--fs-2xl)' }}>60</b><div className="muted">questions</div></div>
          <div><b className="hero-num" style={{ fontSize: 'var(--fs-2xl)' }}>120</b><div className="muted">minutes</div></div>
          <div><b className="hero-num" style={{ fontSize: 'var(--fs-2xl)' }}>4</b><div className="muted">scenarios</div></div>
        </div>
        <ul className="muted" style={{ paddingLeft: '1.2em', marginTop: 0 }}>
          <li>Your answers save automatically. You can pause and continue later.</li>
          <li>You can flag questions and review them before you finish.</li>
          <li>Find a quiet place. The timer starts as soon as you begin.</li>
        </ul>
        <div style={{ marginBottom: 'var(--s-4)' }}>
          <Segmented label="Exam mode" value={mode} onChange={v => setMode(v as 'standard' | 'medium' | 'hard')}
            options={[{ value: 'standard', label: 'Standard' }, ...((banks.data?.medium ?? 0) > 0 ? [{ value: 'medium', label: 'Medium' }] : []), { value: 'hard', label: 'Hard' }]} />
          {mode === 'medium' && <p className="small muted" style={{ marginTop: 'var(--s-2)' }}>A separate, exam-style bank of {banks.data?.medium} scenario questions, kept on this computer only. Harder than Standard, easier than Hard.</p>}
          {mode === 'hard' && <p className="small muted" style={{ marginTop: 'var(--s-2)' }}>A separate bank written to the real exam's style: every option is a real technique, often from another domain, and the stem's details decide which one fits. Expect a lower score.</p>}
        </div>
        <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={start}><Icon name="play" size={18} />{busy ? 'Preparing your exam…' : mode === 'hard' ? 'Start a hard mock exam' : mode === 'medium' ? 'Start a medium mock exam' : 'Start a new mock exam'}</button>
        {err && <div style={{ marginTop: 'var(--s-4)' }}><ErrorState message={err} onRetry={start} /></div>}
      </section>
      <Load s={s} skeleton={<div className="card"><Skeleton lines={3} /></div>}>
        {open.length > 0 && (
          <section className="card" aria-labelledby="unf-h"><h2 id="unf-h" style={{ fontSize: 'var(--fs-md)', marginBottom: 'var(--s-3)' }}>Continue where you stopped</h2>
            <div className="mock-list">
              {open.map(r => (
                <div key={r.id} className="mock-item">
                  <div className="grow"><b>Mock #{r.id}</b>{r.mode === 'hard' && <> <Chip tone="warn">Hard</Chip></>}{r.mode === 'medium' && <> <Chip>Medium</Chip></>}<div className="small muted">{new Date(r.started_at).toLocaleString()} · {r.answered} of {r.total} answered</div></div>
                  <Chip tone={r.status === 'paused' ? 'warn' : 'info'}>{r.status === 'paused' ? 'Paused' : 'In progress'}</Chip>
                  <Link className="btn btn-primary" to={`/mock/${r.id}`}>Continue</Link>
                </div>
              ))}
            </div>
          </section>
        )}
        {done.length > 0 && (
          <section className="card" aria-labelledby="fin-h"><h2 id="fin-h" style={{ fontSize: 'var(--fs-md)', marginBottom: 'var(--s-3)' }}>Finished exams</h2>
            <div className="mock-list">
              {done.map(r => (
                <div key={r.id} className="mock-item">
                  <div className="grow"><b>Mock #{r.id}</b>{r.mode === 'hard' && <> <Chip tone="warn">Hard</Chip></>}{r.mode === 'medium' && <> <Chip>Medium</Chip></>}<div className="small muted">{new Date(r.started_at).toLocaleString()}</div></div>
                  {r.score != null && <span className="score-chip">{r.score}<span className="muted small"> / 1000</span></span>}
                  {r.raw_pct != null && <Chip>{fmtPct(r.raw_pct)} correct</Chip>}
                  <Link className="btn btn-secondary" to={`/mock/${r.id}/report`}>See report</Link>
                </div>
              ))}
            </div>
          </section>
        )}
        {rows.length === 0 && !s.error && <p className="muted" style={{ textAlign: 'center' }}>No mock exams yet. Your first one will appear here.</p>}
      </Load>
    </div>
  )
}

const emptyState = (): MockState => ({ answers: {}, flags: [], times: {}, confidence: {}, current: 0 })

export function MockRun() {
  const { id } = useParams()
  const nav = useNavigate()
  const [m, setM] = useState<MockData | null>(null)
  const [st, setSt] = useState<MockState>(emptyState())
  const [rem, setRem] = useState(0)
  const [review, setReview] = useState(false)
  const [err, setErr] = useState('')
  const [finishing, setFinishing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const stRef = useRef(st); stRef.current = st
  const remRef = useRef(0)
  const qStart = useRef(Date.now())
  const finished = useRef(false)

  const flushTime = () => {
    const q = m?.items[stRef.current.current]
    if (!q) return stRef.current
    const now = Date.now()
    const s = { ...stRef.current, times: { ...stRef.current.times, [q.id]: (stRef.current.times[q.id] || 0) + now - qStart.current } }
    qStart.current = now
    stRef.current = s
    return s
  }
  const save = useCallback(async () => {
    if (!m || finished.current) return
    const s = flushTime()
    try {
      await put(`/mock/${id}/state`, { answers: s.answers, flags: s.flags, times: s.times, confidence: s.confidence, current: s.current, remaining_ms: Math.round(remRef.current) })
    } catch (e) { setErr('Autosave failed: ' + (e as Error).message) }
    // eslint-disable-next-line
  }, [m, id])

  useEffect(() => {
    (async () => {
      try {
        let d = await get<MockData>(`/mock/${id}`)
        if (d.status === 'finished') { nav(`/mock/${id}/report`, { replace: true }); return }
        if (d.status === 'paused') { await post(`/mock/${id}/resume`); d = await get<MockData>(`/mock/${id}`) }
        const s = { ...emptyState(), ...(d.state ?? {}) } as MockState
        s.answers ||= {}; s.flags ||= []; s.times ||= {}; s.confidence ||= {}
        s.current = Math.min(Math.max(0, s.current || 0), d.items.length - 1)
        remRef.current = d.state?.remaining_ms ?? d.remaining_ms
        setRem(remRef.current); setSt(s); stRef.current = s; setM(d); qStart.current = Date.now()
      } catch (e) { setErr((e as Error).message) }
    })()
  }, [id, nav])

  const finish = useCallback(async () => {
    if (finished.current) return
    setFinishing(true)
    await save()
    finished.current = true
    try { await post(`/mock/${id}/finish`); nav(`/mock/${id}/report`) }
    catch (e) { finished.current = false; setErr((e as Error).message); setFinishing(false) }
  }, [save, id, nav])

  // countdown + autosave
  useEffect(() => {
    if (!m) return
    let last = Date.now()
    const tick = setInterval(() => {
      const n = Date.now(); remRef.current = Math.max(0, remRef.current - (n - last)); last = n
      setRem(remRef.current)
      if (remRef.current <= 0) { clearInterval(tick); finish() }
    }, 500)
    const auto = setInterval(save, 30000)
    return () => { clearInterval(tick); clearInterval(auto) }
  }, [m, save, finish])

  const wide = useMedia('(min-width: 901px)')
  const [navOpen, setNavOpen] = useState(false)
  const level = rem <= 300000 ? 'red' : rem <= 900000 ? 'amber' : 'ok'
  const [alertMsg, setAlertMsg] = useState('')
  const lastLevel = useRef('ok')
  useEffect(() => {
    if (level === lastLevel.current) return
    lastLevel.current = level
    setAlertMsg(level === 'amber' ? 'Fifteen minutes left.' : level === 'red' ? 'Five minutes left.' : '')
  }, [level])
  const qRef = useRef<HTMLDivElement>(null)
  const firstQ = useRef(true)
  useEffect(() => {
    if (firstQ.current) { if (m) firstQ.current = false; return }
    if (!review) qRef.current?.focus()
    // eslint-disable-next-line
  }, [st.current, review])

  const q = m?.items[st.current]
  const update = (fn: (s: MockState) => MockState) => { const s = fn(flushTime()); stRef.current = s; setSt(s); setTimeout(save, 0) }
  const need = q ? (q.type === 'multi' ? q.select_count ?? 2 : 1) : 1
  const pick = (k: string) => q && update(s => {
    const cur = s.answers[q.id] ?? []
    const next = q.type === 'multi' ? (cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]) : [k]
    return { ...s, answers: { ...s.answers, [q.id]: next } }
  })
  const flag = () => q && update(s => ({ ...s, flags: s.flags.includes(q.id) ? s.flags.filter(x => x !== q.id) : [...s.flags, q.id] }))
  const goto = (i: number) => { if (!m) return; flushTime(); const s = { ...stRef.current, current: Math.min(m.items.length - 1, Math.max(0, i)) }; stRef.current = s; setSt(s); setReview(false) }
  const pause = async () => { await save(); finished.current = true; await post(`/mock/${id}/pause`); nav('/mock') }

  useKeys(e => {
    if (!q || review) return
    if (e.key === 'Enter' || e.key === 'n' || e.key === 'N') goto(st.current + 1)
    else if (e.key === 'p' || e.key === 'P') goto(st.current - 1)
    else if (e.key === 'f' || e.key === 'F') flag()
    else { const k = keyToOption(q, e); if (k) pick(k) }
  })

  if (err && !m) return <ErrorState message={err} onRetry={() => window.location.reload()} />
  if (!m || !q) return <div role="status" aria-busy="true"><span className="sr-only">Loading your exam…</span><div className="card"><Skeleton block={40} /><div style={{ height: 16 }} /><Skeleton lines={4} /></div></div>
  const answered = (qid: string) => (st.answers[qid]?.length ?? 0) > 0
  const nAns = m.items.filter(x => answered(x.id)).length
  const prev = m.items[st.current - 1]
  const sel = st.answers[q.id] ?? []
  const scenName = (id: string) => m.scenarios.find(s => s.id === id)?.name
  const unanswered = m.items.map((x, i) => (answered(x.id) ? 0 : i + 1)).filter(Boolean)
  const flagged = m.items.map((x, i) => (st.flags.includes(x.id) ? i + 1 : 0)).filter(Boolean)
  const jump = (i: number) => { goto(i); setNavOpen(false) }

  const grid = (
    <>
      <div className="navgrid" role="group" aria-label="Question navigator">
        {m.items.map((x, i) => (
          <button key={x.id} type="button" onClick={() => jump(i)} aria-current={i === st.current ? 'true' : undefined}
            aria-label={`Question ${i + 1}${answered(x.id) ? ', answered' : ', not answered'}${st.flags.includes(x.id) ? ', flagged' : ''}`}
            className={[answered(x.id) ? 'ans' : '', st.flags.includes(x.id) ? 'flg' : '', i === st.current ? 'cur' : ''].join(' ')}>{i + 1}</button>
        ))}
      </div>
      <div className="navgrid-legend" aria-hidden="true"><span><i className="sw a" />Answered</span><span><i className="sw" />Not yet</span><span><i className="sw f" />Flagged</span></div>
    </>
  )
  const panel = (
    <>
      {grid}
      <div className="small muted">{nAns} of {m.items.length} answered · {st.flags.length} flagged</div>
      <div className="stack" style={{ marginTop: 'var(--s-4)' }}>
        <button type="button" className="btn btn-primary btn-block" onClick={() => { setReview(true); setNavOpen(false) }}>Review and finish</button>
        <button type="button" className="btn btn-secondary btn-block" onClick={pause}><Icon name="pause" size={18} />Pause and exit</button>
      </div>
    </>
  )

  return (
    <div>
      <div className="mock-bar">
        <div className="mock-bar-in">
          <div className="title">Mock #{id}<small>{m.scenarios.map(s => s.id).join(' · ')}</small></div>
          <div className="prog">
            <Progress value={(nAns / m.items.length) * 100} label="Questions answered" />
            <small>{nAns} of {m.items.length} answered</small>
          </div>
          <div className={'timer ' + level} role="timer" aria-label="Time remaining">
            <Icon name="clock" size={22} />{fmtClock(rem)}
            {level !== 'ok' && <small>{level === 'red' ? 'Under 5 min' : 'Under 15 min'}</small>}
          </div>
          {!wide && !review && <button type="button" className="btn btn-secondary" onClick={() => setNavOpen(true)} aria-haspopup="dialog" aria-label="Open question list"><Icon name="grid" size={18} /><span className="lbl-q">Questions</span></button>}
        </div>
        <div className="sr-only" role="status" aria-live="polite">{alertMsg}</div>
      </div>
      {err && <ErrorState message={err} onRetry={() => { setErr(''); save() }} />}
      {review ? (
        <section className="card" style={{ maxWidth: 760, margin: '0 auto' }} aria-labelledby="rev-h">
          <h2 id="rev-h">Review before you finish</h2>
          <div className="review-stats">
            <div><b>{nAns}</b><span className="muted">answered</span></div>
            <div><b>{unanswered.length}</b><span className="muted">not answered</span></div>
            <div><b>{flagged.length}</b><span className="muted">flagged</span></div>
          </div>
          {unanswered.length > 0 && (unanswered.length > 12
            ? <Callout tone="warn">{unanswered.length} questions have no answer yet. Choose a number below to go to it. Unanswered questions count as wrong.</Callout>
            : <Callout tone="warn">Questions with no answer: {unanswered.map((n, k) => <span key={n}>{k ? ', ' : ''}<button type="button" className="text-link" style={{ minHeight: 0 }} onClick={() => jump(n - 1)}>{n}</button></span>)}. Unanswered questions count as wrong.</Callout>)}
          {flagged.length > 0 && <Callout tone="info" icon="flag">You flagged: {flagged.map((n, k) => <span key={n}>{k ? ', ' : ''}<button type="button" className="text-link" style={{ minHeight: 0 }} onClick={() => jump(n - 1)}>{n}</button></span>)}</Callout>}
          {grid}
          <div className="mock-nav-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setReview(false)}><Icon name="left" size={18} />Back to the exam</button>
            <span className="grow" />
            <button type="button" className="btn btn-primary btn-lg" disabled={finishing} onClick={() => setConfirmOpen(true)}>{finishing ? 'Finishing…' : 'Finish exam'}</button>
          </div>
          <ConfirmDialog open={confirmOpen} title="Finish the exam?" confirmLabel="Finish exam" cancelLabel="Keep working"
            onCancel={() => setConfirmOpen(false)} onConfirm={() => { setConfirmOpen(false); finish() }}>
            <p>You will see your results right away. This cannot be undone.</p>
            <div className="review-stats">
              <div><b>{nAns}</b><span className="muted">answered</span></div>
              <div><b>{unanswered.length}</b><span className="muted">not answered</span></div>
              <div><b>{flagged.length}</b><span className="muted">flagged</span></div>
            </div>
            {unanswered.length > 0 && <p className="small muted">Unanswered questions count as wrong.</p>}
          </ConfirmDialog>
        </section>
      ) : (
        <div className="mock-lay">
          <div>
            {(!prev || prev.scenario !== q.scenario) && <Callout tone="info" icon="book"><b>Scenario {q.scenario}</b>{scenName(q.scenario) ? `: ${scenName(q.scenario)}` : ''}</Callout>}
            <div className="card q-card" ref={qRef} tabIndex={-1} aria-label={`Question ${st.current + 1} of ${m.items.length}`}>
              <div className="q-meta">
                <b>Question {st.current + 1} of {m.items.length}</b><Chip>{q.scenario}</Chip>
                <StyleBadges q={q} />
                <span className="spacer" />
                <button type="button" className={'btn btn-sm ' + (st.flags.includes(q.id) ? 'btn-primary' : 'btn-secondary')} aria-pressed={st.flags.includes(q.id)} onClick={flag}>
                  <Icon name="flag" size={16} />{st.flags.includes(q.id) ? 'Flagged' : 'Flag for review'}
                </button>
              </div>
              <div className="q-stem"><Md text={q.stem} /></div>
              {q.type === 'multi' && <div className="q-hint"><Chip tone="warn" icon="info">Choose {need} answers ({sel.length} chosen)</Chip></div>}
              <Options q={q} selected={sel} onPick={pick} />
              <div className="confidence">
                <span className="cap">How sure are you? <span className="muted small">(optional)</span></span>
                <Segmented value={st.confidence[q.id] ?? null} onChange={c => update(s => ({ ...s, confidence: { ...s.confidence, [q.id]: c } }))} label="How sure are you?"
                  options={[{ value: 1, label: 'Guess' }, { value: 2, label: 'Not sure' }, { value: 3, label: 'Sure' }]} />
              </div>
              <div className="mock-nav-actions" style={{ marginTop: 'var(--s-4)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => goto(st.current - 1)} disabled={st.current === 0}><Icon name="left" size={18} />Previous</button>
                <span className="grow" />
                {st.current === m.items.length - 1
                  ? <button type="button" className="btn btn-primary btn-lg" onClick={() => setReview(true)}>Review and finish</button>
                  : <button type="button" className="btn btn-primary btn-lg" onClick={() => goto(st.current + 1)}>Next<Icon name="arrow" /></button>}
              </div>
              <div className="kbd-hint" aria-hidden="true"><span><kbd>A</kbd>–<kbd>E</kbd> choose</span><span><kbd>Enter</kbd> next</span><span><kbd>F</kbd> flag</span><span><kbd>P</kbd> back</span></div>
            </div>
          </div>
          {wide && <aside className="card mock-side" aria-label="Question navigator"><h2 style={{ fontSize: 'var(--fs-md)', marginBottom: 'var(--s-3)' }}>Questions</h2>{panel}</aside>}
        </div>
      )}
      <Drawer open={navOpen && !wide} onClose={() => setNavOpen(false)} title="Questions" side="bottom">{panel}</Drawer>
    </div>
  )
}

function BarTable({ rows, label }: { rows: Breakdown[]; label: (r: Breakdown) => string }) {
  return (
    <table className="bar-table"><tbody>
      {rows.map(r => (
        <tr key={label(r)}>
          <td className="name">{label(r)}</td>
          <td className="bar"><Progress value={r.pct * 100} label={`${label(r)}: ${fmtPct(r.pct)}`} tone={r.pct >= 0.7 ? 'success' : r.pct < 0.5 ? 'warn' : 'accent'} /></td>
          <td className="num">{r.correct}/{r.total} · {fmtPct(r.pct)}</td>
        </tr>
      ))}
    </tbody></table>
  )
}

export function MockReport() {
  const { id } = useParams()
  const s = useAsync(() => get<Report>(`/mock/${id}/report`), [id])
  const r = s.data
  const { simple } = usePrefs()
  const items = useAsync(() => get<MockData>(`/mock/${id}`), [id])
  const scenName = (sid: string) => r?.scenarios?.find(x => x.id === sid)?.name
  // Style accuracy: stems carry `style`; misses list every wrong/unanswered item, so correct = total - misses.
  const styleRows = ['tie-breaker', 'fix-ladder'].map(st => {
    const total = (items.data?.items ?? []).filter(q => q.style?.includes(st))
    const miss = new Set((r?.misses ?? []).map(x => x.question.id))
    const correct = total.filter(q => !miss.has(q.id)).length
    return { st, correct, total: total.length, pct: total.length ? correct / total.length : 0 }
  })
  const lowPct = (x: number) => ((x - 100) / 9)
  return (
    <div>
      <PageHead title={`Mock exam #${id} results`} actions={<Link className="btn btn-secondary" to="/mock">All mock exams</Link>} />
      <Load s={s} skeleton={<div className="card"><Skeleton block={160} /></div>}>{r && (
        <>
          <section className="card score-hero" aria-labelledby="score-h">
            <div className="eyebrow" id="score-h">Your estimated score</div>
            <div style={{ marginTop: 'var(--s-2)' }}>
              <span className="num" style={{ color: r.pass ? 'var(--success-text)' : 'var(--text)' }}>{r.scaled}</span>
              <span className="muted"> / 1000</span>
              <span className="verdict"><Chip tone={r.pass ? 'success' : 'warn'} icon={r.pass ? 'check' : 'info'}>{r.pass ? `Above the ${r.pass_line} pass line` : `Below the ${r.pass_line} pass line`}</Chip></span>
            </div>
            <div className="scale" style={{ marginTop: 'var(--s-7)' }}>
              <Progress value={lowPct(r.scaled)} tone={r.pass ? 'success' : 'accent'} label={`Estimated score ${r.scaled} out of 1000`} height={16} />
              <div className="pass-line" style={{ left: lowPct(r.pass_line) + '%' }} />
              <div className="pass-label" style={{ left: lowPct(r.pass_line) + '%' }}>Pass line {r.pass_line}</div>
            </div>
            <div className="scale-axis"><span>100</span><span>1000</span></div>
            <Callout tone="info"><span><b>This score is approximate.</b> The real exam's scoring is not published, so use it as a rough guide, not a promise.</span></Callout>
            <div className="stat-row" style={{ marginTop: 0 }}>
              <span><b>{r.raw_correct} of {r.total}</b> correct ({fmtPct(r.raw_pct)})</span>
              <span><b>{fmtMs(r.time_total_ms)}</b> total time</span>
              <span><b>{fmtMs(r.time_avg_ms)}</b> per question</span>
              <span><b>{r.flagged_count}</b> flagged</span>
            </div>
          </section>
          <div className="grid">
            <section className="card" aria-labelledby="pd-h"><div className="card-title"><h2 id="pd-h">By domain</h2></div><BarTable rows={r.per_domain} label={x => x.name ? `Domain ${x.domain}: ${x.name}` : `Domain ${x.domain}`} /></section>
            <section className="card" aria-labelledby="ps-h"><div className="card-title"><h2 id="ps-h">By scenario</h2></div><BarTable rows={r.per_scenario} label={x => x.name ?? scenName(String(x.scenario)) ?? String(x.scenario)} /></section>
          </div>
          {items.data && styleRows.some(x => x.total > 0) && (
            <section className="card" style={{ marginTop: 'var(--s-4)' }} aria-labelledby="st-h"><div className="card-title"><h2 id="st-h">By question style</h2></div>
              <BarTable rows={styleRows.filter(x => x.total > 0).map(x => ({ ...x, scenario: x.st }))} label={x => String(x.scenario)} />
            </section>
          )}
          {r.slowest && r.slowest.length > 0 && (
            <section className="card" aria-labelledby="sl-h"><div className="card-title"><h2 id="sl-h">Slowest questions</h2></div>
              <ul className="list">{r.slowest.map((x, i) => <li key={i}><span className="grow">{x.question_id ?? x.id}</span><Chip icon="clock">{fmtMs(x.time_ms)}</Chip></li>)}</ul></section>
          )}
          <h2 style={{ margin: 'var(--s-6) 0 var(--s-2)' }}>Questions to review ({r.misses.length})</h2>
          <p className="muted">Open a question to see the right answer and why. Wrong or unanswered questions are listed here.</p>
          {r.misses.length === 0 && <EmptyState title="No misses. Great work!">You answered every question correctly.</EmptyState>}
          {r.misses.map(({ question: q, selected, time_ms, confidence }, n) => (
            <details className="card miss" key={q.id}>
              <summary>
                <span className="rank" aria-hidden="true">{n + 1}</span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="q-meta" style={{ marginBottom: 'var(--s-2)' }}>
                    <Chip>{q.scenario}</Chip><Chip>Task {q.task_statement}</Chip>
                    <StyleBadges q={{ ...q, style: q.style ?? items.data?.items.find(x => x.id === q.id)?.style }} />
                    <Chip icon="clock">{fmtMs(time_ms)}</Chip>
                    {confidence != null && <Chip>Sure level {['Guess', 'Not sure', 'Sure'][confidence - 1] ?? confidence}</Chip>}
                  </span>
                  <span className="stem">{q.stem.replace(/[#*`>_]/g, '')}</span>
                </span>
                <Icon name="down" className="chev" />
              </summary>
              <div className="miss-body">
                <div className="q-stem"><Md text={q.stem} /></div>
                {(selected ?? []).length === 0 && <Callout tone="warn">You did not answer this question.</Callout>}
                <Options q={q} selected={selected ?? []} onPick={() => {}} locked answerKeys={q.answer_keys ?? []} why={q.why_others_wrong} />
                <div style={{ marginTop: 'var(--s-5)' }}><Explain standard={q.explanation} simple={q.explanation_simple} simpleOn={simple} /></div>
              </div>
            </details>
          ))}
        </>
      )}</Load>
    </div>
  )
}

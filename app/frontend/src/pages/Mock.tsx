import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { get, post, put } from '../api'
import type { Breakdown, MockData, MockRow, MockState, Report } from '../types'
import { usePrefs } from '../prefs'
import { Load, Md, fmtClock, fmtMs, fmtPct, useAsync, useKeys } from '../util'
import Options, { Explain, StyleBadges, keyToOption } from './Options'


export function MockHome() {
  const nav = useNavigate()
  const s = useAsync(() => get<MockRow[]>('/mocks'))
  const rows = s.data ?? []
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const start = async () => {
    setBusy(true)
    try { const r = await post<MockData>('/mock/start', {}); nav(`/mock/${r.mock_id ?? r.id}`) }
    catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const open = rows.filter(r => r.status !== 'finished')
  return (
    <div>
      <h1>Mock exam</h1>
      <div className="card">
        <p>60 questions across 4 scenarios, 120 minutes. No feedback until you finish. Progress autosaves; you can pause and resume.</p>
        <button className="primary" disabled={busy} onClick={start}>Start new mock</button>
        {err && <div className="err">{err}</div>}
      </div>
      {open.length > 0 && (
        <div className="card"><h3>Unfinished</h3>
          {open.map(r => <div key={r.id} className="row"><Link to={`/mock/${r.id}`}>Resume #{r.id}</Link><span className="muted small">{new Date(r.started_at).toLocaleString()} · {r.status} · {r.answered}/{r.total} answered</span></div>)}
        </div>
      )}
      <Load s={s}>{rows.some(r => r.status === 'finished') && (
        <div className="card"><h3>Finished</h3>
          {rows.filter(r => r.status === 'finished').map(r => (
            <div key={r.id} className="row"><Link to={`/mock/${r.id}/report`}>Report #{r.id}</Link>
              <span className="muted small">{new Date(r.started_at).toLocaleString()}</span><span>{r.raw_pct != null ? fmtPct(r.raw_pct) : ''}{r.score != null ? ` · scaled ${r.score}` : ''}</span></div>
          ))}
        </div>
      )}</Load>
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

  if (err && !m) return <div className="err">{err}</div>
  if (!m || !q) return <div className="muted">Loading…</div>
  const answered = (qid: string) => (st.answers[qid]?.length ?? 0) > 0
  const nAns = m.items.filter(x => answered(x.id)).length
  const prev = m.items[st.current - 1]
  const sel = st.answers[q.id] ?? []
  const scenName = (id: string) => m.scenarios.find(s => s.id === id)?.name

  const nav_ = (
    <div className="card">
      <div className="navgrid">
        {m.items.map((x, i) => (
          <button key={x.id} onClick={() => goto(i)}
            className={[answered(x.id) ? 'ans' : '', st.flags.includes(x.id) ? 'flg' : '', i === st.current ? 'cur' : ''].join(' ')}>{i + 1}</button>
        ))}
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>{nAns}/{m.items.length} answered · {st.flags.length} flagged</div>
      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={() => setReview(true)}>Review &amp; finish</button>
        <button onClick={pause}>Pause &amp; exit</button>
      </div>
    </div>
  )

  return (
    <div>
      <div className="row" style={{ position: 'sticky', top: 48, background: 'var(--bg)', padding: '6px 0', zIndex: 4 }}>
        <h1 style={{ margin: 0, fontSize: '1.2rem' }}>Mock #{id}</h1><span className="spacer" />
        <span className="small muted mock-scen">{m.scenarios.map(s => `${s.id} ${s.name}`).join(' · ')}</span>
        <span className={'timer' + (rem < 600000 ? ' low' : '')}>{fmtClock(rem)}</span>
      </div>
      {err && <div className="err">{err}</div>}
      {review ? (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Review before finishing</h2>
          <p>{nAns} of {m.items.length} answered; {st.flags.length} flagged. Unanswered: {m.items.filter(x => !answered(x.id)).map(x => m.items.indexOf(x) + 1).join(', ') || 'none'}.</p>
          {nav_}
          <div className="row">
            <button onClick={() => setReview(false)}>Back to exam</button>
            <button className="primary" disabled={finishing} onClick={() => { if (window.confirm('Finish the exam and see results? This cannot be undone.')) finish() }}>Finish exam</button>
          </div>
        </div>
      ) : (
        <div className="mocklay">
          <div className="card">
            {(!prev || prev.scenario !== q.scenario) && <div className="pill warn" style={{ marginBottom: 6 }}>Scenario {q.scenario}{scenName(q.scenario) ? `: ${scenName(q.scenario)}` : ''}</div>}
            <div className="row small muted">
              <span>Question {st.current + 1} / {m.items.length}</span><span className="pill">{q.scenario}</span>
              {st.flags.includes(q.id) && <span className="pill warn">flagged</span>}
            </div>
            <Md text={q.stem} />
            {q.type === 'multi' && <div className="pill warn">Select {need} ({sel.length} chosen)</div>}
            <Options q={q} selected={sel} onPick={pick} />
            <div className="row" style={{ marginTop: 10 }}>
              <span className="small muted">Confidence:</span>
              {[1, 2, 3].map(c => (
                <button key={c} className={st.confidence[q.id] === c ? 'primary' : ''}
                  onClick={() => update(s => ({ ...s, confidence: { ...s.confidence, [q.id]: c } }))}>{c}</button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button onClick={() => goto(st.current - 1)} disabled={st.current === 0}>← Prev</button>
              <button onClick={() => goto(st.current + 1)} disabled={st.current === m.items.length - 1}>Next →</button>
              <button className={st.flags.includes(q.id) ? 'primary' : ''} onClick={flag}>⚑ Flag</button>
              {st.current === m.items.length - 1 && <button className="primary" onClick={() => setReview(true)}>Review</button>}
            </div>
          </div>
          <div>{nav_}</div>
        </div>
      )}
    </div>
  )
}

function Table({ rows, label }: { rows: Breakdown[]; label: (r: Breakdown) => string }) {
  return (
    <table className="t"><tbody>
      {rows.map(r => (
        <tr key={label(r)}><td>{label(r)}</td><td>{r.correct}/{r.total}</td><td style={{ width: '45%' }}>
          <div className="bar"><i style={{ width: r.pct * 100 + '%' }} /></div></td><td>{fmtPct(r.pct)}</td></tr>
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
  return (
    <div>
      <h1>Mock #{id} report</h1>
      <Load s={s}>{r && (
        <>
          <div className="grid">
            <div className="card"><div className="muted">Raw score</div><div className="big">{fmtPct(r.raw_pct)}</div><div>{r.raw_correct} / {r.total}</div></div>
            <div className="card">
              <div className="muted">Simulated scaled score</div>
              <div className="big" style={{ color: r.pass ? 'var(--ok)' : 'var(--bad)' }}>{r.scaled}</div>
              <div className="bar" style={{ marginTop: 8 }}>
                <i style={{ width: ((r.scaled - 100) / 9) + '%', background: r.pass ? 'var(--ok)' : 'var(--bad)' }} />
                <b style={{ left: ((r.pass_line - 100) / 9) + '%' }} />
              </div>
              <div className="small">{r.pass ? 'Above' : 'Below'} the {r.pass_line} pass line.</div>
              <div className="small muted">Approximate: {r.note || 'real scaling is unpublished'}. Treat as a rough guide only.</div>
            </div>
            <div className="card"><div className="muted">Time</div><div className="big">{fmtMs(r.time_total_ms)}</div><div>avg {fmtMs(r.time_avg_ms)} / question · {r.flagged_count} flagged</div></div>
          </div>
          <div className="grid">
            <div className="card"><h3>Per domain</h3><Table rows={r.per_domain} label={x => `Domain ${x.domain}`} /></div>
            <div className="card"><h3>Per scenario</h3><Table rows={r.per_scenario} label={x => x.name ?? scenName(String(x.scenario)) ?? String(x.scenario)} /></div>
          </div>
          {items.data && styleRows.some(x => x.total > 0) && (
            <div className="card"><h3>By question style</h3>
              <Table rows={styleRows.filter(x => x.total > 0).map(x => ({ ...x, scenario: x.st }))} label={x => String(x.scenario)} />
            </div>
          )}
          {r.slowest && r.slowest.length > 0 && (
            <div className="card"><h3>Slowest questions</h3>
              {r.slowest.map((x, i) => <div key={i}>{x.question_id ?? x.id} — {fmtMs(x.time_ms)}</div>)}</div>
          )}
          <h2>Misses ({r.misses.length})</h2>
          {r.misses.map(({ question: q, selected, time_ms, confidence }) => (
            <div className="card" key={q.id}>
              <div className="row small muted"><span className="pill">{q.scenario}</span><span className="pill">{q.task_statement}</span>
                <StyleBadges q={{ ...q, style: q.style ?? items.data?.items.find(x => x.id === q.id)?.style }} />
                <span>{fmtMs(time_ms)}</span>{confidence != null && <span>confidence {confidence}</span>}</div>
              <Md text={q.stem} />
              <Options q={q} selected={selected ?? []} onPick={() => {}} locked answerKeys={q.answer_keys ?? []} why={q.why_others_wrong} />
              <Explain standard={q.explanation} simple={q.explanation_simple} simpleOn={simple} />
            </div>
          ))}
          <Link to="/mock">Back to mock exams</Link>
        </>
      )}</Load>
    </div>
  )
}

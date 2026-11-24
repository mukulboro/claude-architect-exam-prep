import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { get, post } from '../api'
import type { AnswerResult, Question, Scenario, SyllabusDomain } from '../types'
import { usePrefs } from '../prefs'
import { Md, useAsync, useKeys } from '../util'
import Options, { Explain, RO, StyleBadges, keyToOption } from './Options'

interface QState { sel: string[]; conf: number | null; flagged: boolean; res?: AnswerResult; ro: Record<string, RO | undefined> }
const FILTERS = ['all', 'unseen', 'missed', 'flagged', 'weak']
const STYLE_TAGS: [string, string][] = [['style:tie-breaker', 'Tie-breaker'], ['style:fix-ladder', 'Fix-ladder'], ['style:root-cause-elsewhere', 'Root cause elsewhere']]

export default function Practice() {
  const [sp] = useSearchParams()
  const { simple } = usePrefs()
  const qid = sp.get('qid')
  const [f, setF] = useState({
    domain: sp.get('domain') ?? '', task: sp.get('task') ?? '', scenario: sp.get('scenario') ?? '',
    difficulty: sp.get('difficulty') ?? '', tag: sp.get('tag') ?? '', filter: sp.get('filter') ?? 'all',
  })
  const [items, setItems] = useState<Question[] | null>(null)
  const [total, setTotal] = useState(0)
  const [err, setErr] = useState('')
  const [i, setI] = useState(0)
  const [st, setSt] = useState<Record<string, QState>>({})
  const [ruleOut, setRuleOut] = useState(false)
  const [busy, setBusy] = useState(false)
  const t0 = useRef(Date.now())
  const syl = useAsync(() => get<{ domains: SyllabusDomain[]; scenarios?: Scenario[] }>('/syllabus'))
  const domains = syl.data?.domains ?? []
  const scenarios = syl.data?.scenarios ?? []
  const [skew, setSkew] = useState('')

  const load = async (useQid = false) => {
    setErr(''); setItems(null)
    if (qid && useQid) {
      // deep link to one question (from weak spots); filters apply on next Apply
      try { const one = await get<Question>(`/questions/${encodeURIComponent(qid)}/stripped`); setItems([one]); setTotal(1); setI(0); setSt({}); return }
      catch (e) { setErr((e as Error).message) }
    }
    const p = new URLSearchParams({ shuffle: '1', limit: '50' })
    for (const [k, v] of Object.entries(f)) if (v && !(k === 'filter' && v === 'all')) p.set(k, v)
    if (f.filter === 'all') p.set('filter', 'all')
    try {
      const r = await get<{ total: number; items: Question[] }>('/questions?' + p)
      setItems(r.items); setTotal(r.total); setI(0); setSt({})
    } catch (e) { setErr((e as Error).message); setItems([]) }
  }
  useEffect(() => { load(true) /* eslint-disable-next-line */ }, [])
  useEffect(() => { t0.current = Date.now() }, [i, items])
  useEffect(() => {
    get<any>('/export').then(x => {
      const a: any[] = (x.answers ?? []).slice(-50)
      const counts: Record<string, number> = {}
      let n = 0
      for (const r of a) {
        let s = r.selected; if (typeof s === 'string') { try { s = JSON.parse(s) } catch { s = [] } }
        if (Array.isArray(s) && s.length === 1) { counts[s[0]] = (counts[s[0]] || 0) + 1; n++ }
      }
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
      if (n >= 10 && top && top[1] / n > 0.4) setSkew(`Answer-letter skew: ${Math.round((top[1] / n) * 100)}% of your last ${n} answers were "${top[0]}". Pick by reasoning, not by habit.`)
    }).catch(() => {})
  }, [])

  const q = items?.[i]
  const cur: QState = (q && st[q.id]) || { sel: [], conf: null, flagged: false, ro: {} }
  const patch = (p: Partial<QState>) => q && setSt(s => ({ ...s, [q.id]: { ...cur, ...s[q.id], ...p } }))
  const need = q ? (q.type === 'multi' ? q.select_count ?? 2 : 1) : 1
  const canSubmit = !!q && !cur.res && cur.sel.length === need && !busy

  const pick = (k: string) => {
    if (!q || cur.res) return
    if (q.type === 'multi') patch({ sel: cur.sel.includes(k) ? cur.sel.filter(x => x !== k) : [...cur.sel, k] })
    else patch({ sel: [k] })
  }
  const submit = async () => {
    if (!q || !canSubmit) return
    setBusy(true)
    try {
      const res = await post<AnswerResult>('/answers', {
        question_id: q.id, selected: cur.sel, time_spent_ms: Date.now() - t0.current, flagged: cur.flagged, confidence: cur.conf,
      })
      patch({ res })
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const go = (d: number) => items && setI(x => Math.min(items.length - 1, Math.max(0, x + d)))

  useKeys(e => {
    if (!q) return
    if (e.key === 'Enter') { e.preventDefault(); cur.res ? go(1) : submit() }
    else if (e.key === 'f' || e.key === 'F') patch({ flagged: !cur.flagged })
    else if (e.key === 'n' || e.key === 'N') go(1)
    else if (e.key === 'p' || e.key === 'P') go(-1)
    else if (!cur.res) { const k = keyToOption(q, e); if (k) pick(k) }
  })

  const stats = useMemo(() => Object.values(st).filter(s => s.res), [st])
  const correct = stats.filter(s => s.res!.correct).length

  const sel = (k: keyof typeof f, label: string, opts: [string, string][]) => (
    <select value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} aria-label={label}>
      <option value="">{label}: any</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )

  return (
    <div>
      <h1>Practice</h1>
      {qid && items && items.length === 1 && <div className="muted small">Single question from link. Press Apply to return to filtered practice.</div>}
      {skew && <div className="card" style={{ borderColor: 'var(--warn)' }}>{skew}</div>}
      <div className="card row">
        {sel('domain', 'Domain', domains.map(d => [String(d.id), `D${d.id} ${d.name}`]))}
        {sel('task', 'Task', domains.filter(d => !f.domain || String(d.id) === f.domain).flatMap(d => d.tasks.map(t => [t.id, `${t.id} ${t.title}`] as [string, string])))}
        {sel('scenario', 'Scenario', scenarios.map(s => [s.id, `${s.id} ${s.name}`] as [string, string]))}
        {sel('difficulty', 'Difficulty', [['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']])}
        <select value={f.tag} onChange={e => setF({ ...f, tag: e.target.value })} aria-label="Style">
          <option value="">Style: any</option>
          {STYLE_TAGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          {f.tag && !STYLE_TAGS.some(([v]) => v === f.tag) && <option value={f.tag}>{f.tag}</option>}
        </select>
        <select value={f.filter} onChange={e => setF({ ...f, filter: e.target.value })} aria-label="Filter">
          {FILTERS.map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <button className="primary" onClick={() => load()}>Apply</button>
        <label className="small"><input type="checkbox" checked={ruleOut} onChange={e => setRuleOut(e.target.checked)} /> Rule-out mode</label>
      </div>
      {err && <div className="err">{err}</div>}
      {items && items.length === 0 && !err && <div className="card muted">No questions match these filters.</div>}
      {q && (
        <div className="card">
          <div className="row small muted">
            <span>{i + 1} / {items!.length} (of {total})</span>
            <span className="pill" title={scenarios.find(s => s.id === q.scenario)?.name}>{q.scenario}{scenarios.find(s => s.id === q.scenario) ? ' ' + scenarios.find(s => s.id === q.scenario)!.name : ''}</span><span className="pill">{q.task_statement}</span>
            <StyleBadges q={q} />
            <span className="pill">{'★'.repeat(q.difficulty)}</span>
            {q.source === 'official_sample' && <span className="pill ok">official sample</span>}
            <span className="spacer" /><span>Session: {correct}/{stats.length}</span>
          </div>
          <Md text={q.stem} />
          {q.type === 'multi' && <div className="pill warn">Select {need}</div>}
          <Options q={q} selected={cur.sel} onPick={pick} locked={!!cur.res} answerKeys={cur.res?.answer_keys}
            why={cur.res?.why_others_wrong} ruleOut={ruleOut} ro={cur.ro}
            onRo={(k, v) => patch({ ro: { ...cur.ro, [k]: v } })} />
          {!cur.res && (
            <div className="row" style={{ marginTop: 10 }}>
              <span className="small muted">Confidence:</span>
              {[1, 2, 3].map(c => (
                <button key={c} className={cur.conf === c ? 'primary' : ''} onClick={() => patch({ conf: cur.conf === c ? null : c })}>
                  {c} {['guess', 'unsure', 'sure'][c - 1]}
                </button>
              ))}
            </div>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => go(-1)} disabled={i === 0}>← Prev</button>
            {!cur.res ? <button className="primary" disabled={!canSubmit} onClick={submit}>Submit (Enter)</button>
              : <button className="primary" onClick={() => go(1)} disabled={i === items!.length - 1}>Next (Enter)</button>}
            <button onClick={() => go(1)} disabled={i === items!.length - 1}>Skip →</button>
            <button className={cur.flagged ? 'primary' : ''} onClick={() => patch({ flagged: !cur.flagged })}>⚑ Flag</button>
          </div>
          {cur.res && (
            <div style={{ marginTop: 14 }}>
              <div className={'pill ' + (cur.res.correct ? 'ok' : 'bad')}>{cur.res.correct ? 'Correct' : 'Incorrect'} — answer: {cur.res.answer_keys.join(', ')}</div>
              <Explain standard={cur.res.explanation} simple={cur.res.explanation_simple} simpleOn={simple} />
              {cur.res.doc_refs && cur.res.doc_refs.length > 0 && <div className="small muted">Refs: {cur.res.doc_refs.join(' · ')}</div>}
              <div className="small"><Link to={`/syllabus/${q.task_statement}`}>Read note for {q.task_statement}</Link></div>
            </div>
          )}
        </div>
      )}
      {items === null && <div className="muted">Loading…</div>}
      {items && i === items.length - 1 && stats.length > 0 && items.length > 0 && <div className="muted">End of set. Change filters and Apply to continue.</div>}
    </div>
  )
}

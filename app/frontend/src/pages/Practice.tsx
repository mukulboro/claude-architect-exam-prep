import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Callout, Chip, Drawer, EmptyState, ErrorState, Icon, Segmented, Skeleton, Switch, PageHead } from '../ui'
import { get, post } from '../api'
import type { AnswerResult, Question, Scenario, SyllabusDomain } from '../types'
import { usePrefs } from '../prefs'
import { Md, useAsync, useKeys } from '../util'
import Options, { Explain, RO, StyleBadges, keyToOption } from './Options'

interface QState { sel: string[]; conf: number | null; flagged: boolean; res?: AnswerResult; ro: Record<string, RO | undefined> }
const FILTERS: [string, string][] = [['all', 'All questions'], ['unseen', 'Not seen yet'], ['missed', 'Ones I missed'], ['flagged', 'Flagged by me'], ['weak', 'My weak spots']]
const STYLE_TAGS: [string, string][] = [['style:tie-breaker', 'Tie-breaker'], ['style:fix-ladder', 'Fix-ladder'], ['style:root-cause-elsewhere', 'Root cause elsewhere'], ['bank:hard', 'Hard-mode bank'], ['bank:medium', 'Medium-mode bank']]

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
  const [filtersOpen, setFiltersOpen] = useState(false)
  const qCard = useRef<HTMLDivElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const firstQ = useRef(true)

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
  const hasRes = !!(q && st[q.id]?.res)
  useEffect(() => {
    if (firstQ.current) { if (q) firstQ.current = false; return }
    qCard.current?.focus()
  }, [i, items])
  useEffect(() => { if (hasRes) feedback.current?.scrollIntoView({ block: 'nearest' }) }, [hasRes])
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

  const activeFilters = [f.domain, f.task, f.scenario, f.difficulty, f.tag, f.filter !== 'all' ? f.filter : ''].filter(Boolean).length
  const field = (k: keyof typeof f, label: string, opts: [string, string][], any = 'Any') => (
    <label className="field">{label}
      <select value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })}>
        <option value="">{any}</option>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )
  const apply = () => { setFiltersOpen(false); load() }
  const reset = () => setF({ domain: '', task: '', scenario: '', difficulty: '', tag: '', filter: 'all' })
  const scen = q ? scenarios.find(s => s.id === q.scenario) : undefined

  return (
    <div className="focus-col">
      <PageHead title="Practice questions" lead="Pick the best answer, then see why. Take your time." actions={
        <button type="button" className="btn btn-secondary" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
          <Icon name="filter" size={18} />Filters{activeFilters > 0 && <span className="filters-count" aria-label={`${activeFilters} active`}>{activeFilters}</span>}
        </button>
      } />
      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Choose questions">
        {field('domain', 'Domain', domains.map(d => [String(d.id), `D${d.id} ${d.name}`]), 'All domains')}
        {field('task', 'Task', domains.filter(d => !f.domain || String(d.id) === f.domain).flatMap(d => d.tasks.map(t => [t.id, `${t.id} ${t.title}`] as [string, string])), 'All tasks')}
        {field('scenario', 'Scenario', scenarios.map(s => [s.id, `${s.id} ${s.name}`] as [string, string]), 'All scenarios')}
        {field('difficulty', 'Difficulty', [['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']], 'Any difficulty')}
        <label className="field">Question style
          <select value={f.tag} onChange={e => setF({ ...f, tag: e.target.value })}>
            <option value="">Any style</option>
            {STYLE_TAGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            {f.tag && !STYLE_TAGS.some(([v]) => v === f.tag) && <option value={f.tag}>{f.tag}</option>}
          </select>
        </label>
        <label className="field">Show me
          <select value={f.filter} onChange={e => setF({ ...f, filter: e.target.value })}>
            {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <Switch checked={ruleOut} onChange={setRuleOut} label="Rule-out mode" hint="Mark each option before choosing" />
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={apply} style={{ flex: 1 }} data-autofocus>Show questions</button>
          <button type="button" className="btn btn-ghost" onClick={reset}>Reset</button>
        </div>
      </Drawer>

      {qid && items && items.length === 1 && <Callout tone="info">This is one question from a link. Open Filters and choose "Show questions" to go back to a full set.</Callout>}
      {skew && <Callout tone="warn">{skew}</Callout>}
      {err && <ErrorState message={err} onRetry={() => load()} />}
      {items === null && !err && <div className="card" role="status" aria-busy="true"><span className="sr-only">Loading questions…</span><Skeleton block={24} /><div style={{ height: 16 }} /><Skeleton lines={3} /><div style={{ height: 16 }} /><Skeleton block={64} /><div style={{ height: 12 }} /><Skeleton block={64} /></div>}
      {items && items.length === 0 && !err && (
        <EmptyState title="No questions match these filters" action={<button type="button" className="btn btn-primary" onClick={() => { reset(); setFiltersOpen(true) }}>Change filters</button>}>
          Try a wider choice, such as all domains or all questions.
        </EmptyState>
      )}
      {q && (
        <>
          <div className="toolbar">
            <span className="count">Question {i + 1} of {items!.length}</span>
            {total > items!.length && <span className="muted small">({total} match)</span>}
            <span className="spacer" />
            {stats.length > 0 && <Chip tone="neutral" icon="check">This session: {correct} of {stats.length} right</Chip>}
            {ruleOut && <Chip tone="accent">Rule-out on</Chip>}
          </div>
          <div className="card q-card" ref={qCard} tabIndex={-1} aria-label={`Question ${i + 1}`} key="qcard">
            <div className="q-meta">
              <Chip title={scen?.name}>{q.scenario}{scen ? ' · ' + scen.name : ''}</Chip>
              <Chip>Task {q.task_statement}</Chip>
              <StyleBadges q={q} />
              <Chip title={`Difficulty ${q.difficulty} of 3`}>{['Easy', 'Medium', 'Hard'][q.difficulty - 1] ?? 'Level ' + q.difficulty}</Chip>
              {q.source === 'official_sample' && <Chip tone="success">Official sample</Chip>}
              <span className="spacer" />
              <button type="button" className={'btn btn-sm ' + (cur.flagged ? 'btn-primary' : 'btn-secondary')} aria-pressed={cur.flagged} onClick={() => patch({ flagged: !cur.flagged })}>
                <Icon name="flag" size={16} />{cur.flagged ? 'Flagged' : 'Flag'}
              </button>
            </div>
            <div className="q-stem"><Md text={q.stem} /></div>
            {q.type === 'multi' && <div className="q-hint"><Chip tone="warn" icon="info">Choose {need} answers</Chip></div>}
            {cur.res && (
              <div className="q-result" ref={feedback} role="status">
                <div className={'result-banner ' + (cur.res.correct ? 'ok' : 'bad')}>
                  <Icon name={cur.res.correct ? 'check' : 'x'} size={28} />
                  <div>{cur.res.correct ? 'Correct' : 'Not quite'}<small>{cur.res.correct ? 'Well done. The answer is' : 'The right answer is'} {cur.res.answer_keys.join(' and ')}.</small></div>
                </div>
              </div>
            )}
            <Options q={q} selected={cur.sel} onPick={pick} locked={!!cur.res} answerKeys={cur.res?.answer_keys}
              why={cur.res?.why_others_wrong} ruleOut={ruleOut} ro={cur.ro}
              onRo={(k, v) => patch({ ro: { ...cur.ro, [k]: v } })} />
            {!cur.res && (
              <div className="confidence">
                <span className="cap" id="conf-cap">How sure are you? <span className="muted small">(optional)</span></span>
                <Segmented value={cur.conf} onChange={c => patch({ conf: cur.conf === c ? null : c })} label="How sure are you?"
                  options={[{ value: 1, label: 'Guess' }, { value: 2, label: 'Not sure' }, { value: 3, label: 'Sure' }]} />
              </div>
            )}
            <div className="q-actions" style={{ marginTop: cur.res ? 'var(--s-5)' : 0 }}>
              {!cur.res ? <button type="button" className="btn btn-primary btn-lg primary-act" disabled={!canSubmit} onClick={submit}>Check my answer</button>
                : <button type="button" className="btn btn-primary btn-lg primary-act" onClick={() => go(1)} disabled={i === items!.length - 1}>Next question <Icon name="arrow" /></button>}
              <button type="button" className="btn btn-ghost" onClick={() => go(-1)} disabled={i === 0}><Icon name="left" size={18} />Back</button>
              {!cur.res && <button type="button" className="btn btn-ghost" onClick={() => go(1)} disabled={i === items!.length - 1}>Skip<Icon name="right" size={18} /></button>}
            </div>
            {!cur.res && !canSubmit && <p className="small muted" style={{ marginTop: 'var(--s-3)', marginBottom: 0 }}>{need > 1 ? `Choose ${need} answers (${cur.sel.length} chosen) to continue.` : 'Choose an answer to continue.'}</p>}
            <div className="kbd-hint" aria-hidden="true">
              <span><kbd>A</kbd>–<kbd>E</kbd> choose</span><span><kbd>Enter</kbd> {cur.res ? 'next' : 'check'}</span><span><kbd>F</kbd> flag</span><span><kbd>N</kbd> <kbd>P</kbd> next / back</span><span><kbd>?</kbd> all shortcuts</span>
            </div>
            {cur.res && (
              <div className="feedback" role="region" aria-label="Explanation">
                <Explain standard={cur.res.explanation} simple={cur.res.explanation_simple} simpleOn={simple} />
                {cur.res.doc_refs && cur.res.doc_refs.length > 0 && <div className="refs">Read more: {cur.res.doc_refs.join(' · ')}</div>}
                <Link className="btn btn-secondary" to={`/syllabus/${q.task_statement}`}><Icon name="book" size={18} />Read the note for {q.task_statement}</Link>
              </div>
            )}
          </div>
          {i === items!.length - 1 && stats.length > 0 && <Callout tone="success" icon="check">You reached the end of this set. Open Filters to choose more questions.</Callout>}
        </>
      )}
    </div>
  )
}

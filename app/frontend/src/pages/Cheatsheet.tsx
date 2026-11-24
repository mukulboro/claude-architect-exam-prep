import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { get } from '../api'
import { Load, Md, useAsync } from '../util'
import { Chip, EmptyState, PageHead } from '../ui'

type Task = { id: string; title: string; points: string[] }
type Sheet = {
  exam: [string, string][]; pacing: string[]
  rules: { t: string; d: string }[]
  domains: { id: number; name: string; weight: number; tasks: Task[] }[]
  ladders: { p: string; t: string; s: string[] }[]
  traps: { n: string; d: string }[]
  tiebreak: string[]
  vs: { topic: string; guide: string; docs: string }[]; vs_note: string
}
type Data = { sheet: Sheet | null; sections: { id: string; title: string; markdown: string }[] }

/** Tiny inline formatter: `code` and **bold**. Builds React nodes, never raw HTML. */
function Rich({ text }: { text: string }) {
  const out: ReactNode[] = []
  text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).forEach((part, i) => {
    if (part.startsWith('`')) out.push(<code key={i}>{part.slice(1, -1)}</code>)
    else if (part.startsWith('**')) out.push(<strong key={i}>{part.slice(2, -2)}</strong>)
    else if (part) out.push(<Fragment key={i}>{part}</Fragment>)
  })
  return <>{out}</>
}

const TABS = [
  ['start', 'Start here'], ['domains', 'Facts by domain'], ['ladders', 'Fix ladders'],
  ['traps', 'Traps'], ['vs', 'Guide vs docs'], ['deep', 'Deep dive'],
] as const
type TabId = typeof TABS[number][0]

function loadTab(): TabId {
  try { const v = localStorage.getItem('cs-tab'); if (TABS.some(t => t[0] === v)) return v as TabId } catch { /* ignore */ }
  return 'start'
}

export default function Cheatsheet() {
  const s = useAsync(() => get<Data>('/cheatsheet'))
  const [tab, setTab] = useState<TabId>(loadTab)
  const [dom, setDom] = useState(1)
  const pick = (t: TabId) => { setTab(t); try { localStorage.setItem('cs-tab', t) } catch { /* ignore */ } }
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null
    if (n == null) return
    e.preventDefault()
    const t = TABS[(n + TABS.length) % TABS.length][0]
    pick(t); document.getElementById(`cs-tab-${t}`)?.focus()
  }
  const sh = s.data?.sheet
  const deep = s.data?.sections ?? []
  return (
    <div className="cs">
      <PageHead title="Cheat sheet" lead="Short rules and facts. Tap a tab. The night before the exam, read “Start here” and “Fix ladders”."
        actions={<button className="btn btn-sm cs-print" onClick={() => window.print()}>Print all</button>} />
      <Load s={s}>{s.data && (!sh ? <EmptyState title="Nothing here yet">The cheat sheet data is missing.</EmptyState> : (
        <>
          <div className="cs-tabs" role="tablist" aria-label="Cheat sheet sections">
            {TABS.map(([id, label], i) => (
              <button key={id} id={`cs-tab-${id}`} role="tab" aria-selected={tab === id} aria-controls={`cs-panel-${id}`}
                tabIndex={tab === id ? 0 : -1} className={'cs-tab' + (tab === id ? ' on' : '')}
                onClick={() => pick(id)} onKeyDown={e => onKey(e, i)}>{label}</button>
            ))}
          </div>

          <section id="cs-panel-start" role="tabpanel" aria-labelledby="cs-tab-start" hidden={tab !== 'start'} className="cs-panel">
            <h2 className="print-h">Start here</h2>
            <div className="cs-stats">
              {sh.exam.map(([n, l]) => <div key={l} className="cs-stat"><b>{n}</b><span>{l}</span></div>)}
            </div>
            <h3 className="cs-h">10 rules that decide most questions</h3>
            <ol className="cs-rules">
              {sh.rules.map((r, i) => (
                <li key={i} className="cs-rule">
                  <span className="cs-num" aria-hidden="true">{i + 1}</span>
                  <div><strong>{r.t}</strong><p><Rich text={r.d} /></p></div>
                </li>
              ))}
            </ol>
            <h3 className="cs-h">Two answers look right?</h3>
            <ul className="cs-list card">{sh.tiebreak.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
            <h3 className="cs-h">Time plan</h3>
            <ul className="cs-list card">{sh.pacing.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
          </section>

          <section id="cs-panel-domains" role="tabpanel" aria-labelledby="cs-tab-domains" hidden={tab !== 'domains'} className="cs-panel">
            <h2 className="print-h">Facts by domain</h2>
            <div className="cs-pills" role="group" aria-label="Domain">
              {sh.domains.map(d => (
                <button key={d.id} className={'cs-pill' + (dom === d.id ? ' on' : '')} aria-pressed={dom === d.id} onClick={() => setDom(d.id)}>
                  <span>D{d.id}</span> {d.name} <small>{d.weight}%</small>
                </button>
              ))}
            </div>
            {sh.domains.map(d => (
              <div key={d.id} className={'cs-dom' + (dom === d.id ? ' show' : '')}>
                <h3 className="print-h">D{d.id} {d.name} ({d.weight}%)</h3>
                <div className="cs-grid">
                  {d.tasks.map(t => (
                    <article key={t.id} className="card cs-task">
                      <h4><Chip tone="accent">{t.id}</Chip> {t.title}</h4>
                      <ul>{t.points.map((p, i) => <li key={i}><Rich text={p} /></li>)}</ul>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section id="cs-panel-ladders" role="tabpanel" aria-labelledby="cs-tab-ladders" hidden={tab !== 'ladders'} className="cs-panel">
            <h2 className="print-h">Fix ladders</h2>
            <p className="cs-intro">Questions often say <strong>“we already tried the obvious fix and it still fails”</strong>. Find the step that is already done. The answer is the <strong>next</strong> step, not the same one and not the most expensive one.</p>
            <div className="cs-grid">
              {sh.ladders.map((l, i) => (
                <article key={i} className="card cs-ladder">
                  <h4>{l.p} <Chip>{l.t}</Chip></h4>
                  <ol>{l.s.map((x, j) => <li key={j}><span className="cs-step" aria-hidden="true">{j + 1}</span><span><span className="sr-only">Step {j + 1}: </span><Rich text={x} /></span></li>)}</ol>
                </article>
              ))}
            </div>
          </section>

          <section id="cs-panel-traps" role="tabpanel" aria-labelledby="cs-tab-traps" hidden={tab !== 'traps'} className="cs-panel">
            <h2 className="print-h">Traps</h2>
            <p className="cs-intro">Wrong options usually look like one of these. Name the trap, then cross the option out.</p>
            <div className="cs-grid">
              {sh.traps.map((t, i) => (
                <article key={i} className="card cs-trap"><h4>{t.n}</h4><p><Rich text={t.d} /></p></article>
              ))}
            </div>
          </section>

          <section id="cs-panel-vs" role="tabpanel" aria-labelledby="cs-tab-vs" hidden={tab !== 'vs'} className="cs-panel">
            <h2 className="print-h">Guide vs docs</h2>
            <p className="cs-intro"><Rich text={sh.vs_note} /></p>
            <div className="cs-grid">
              {sh.vs.map((v, i) => (
                <article key={i} className="card cs-vs">
                  <h4>{v.topic}</h4>
                  <p className="g"><span>Exam (guide)</span><Rich text={v.guide} /></p>
                  <p className="d"><span>Current docs</span><Rich text={v.docs} /></p>
                </article>
              ))}
            </div>
          </section>

          <section id="cs-panel-deep" role="tabpanel" aria-labelledby="cs-tab-deep" hidden={tab !== 'deep'} className="cs-panel">
            <h2 className="print-h">Deep dive</h2>
            <p className="cs-intro">The long versions, for when you want the reasoning. Everything important is already in the tabs above.</p>
            {deep.map(x => (
              <details key={x.id} className="disclosure cs-deep">
                <summary>{x.title}</summary>
                <div className="cs-deep-body"><Md text={x.markdown} /></div>
              </details>
            ))}
          </section>
        </>
      ))}</Load>
    </div>
  )
}

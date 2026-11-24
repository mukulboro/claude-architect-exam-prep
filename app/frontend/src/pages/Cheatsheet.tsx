import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { get } from '../api'
import { Load, Md, useAsync } from '../util'
import { EmptyState, Icon, PageHead } from '../ui'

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
  ['start', 'Start here'], ['domains', 'Facts'], ['ladders', 'Fix ladders'],
  ['traps', 'Traps'], ['vs', 'Guide vs docs'], ['deep', 'Deep dive'],
] as const
type TabId = typeof TABS[number][0]

function loadTab(): TabId {
  try { const v = localStorage.getItem('cs-tab'); if (TABS.some(t => t[0] === v)) return v as TabId } catch { /* ignore */ }
  return 'start'
}

/** A fact line. "Wrong: ..." lines get a red label so they stand out from plain facts. */
function Point({ text }: { text: string }) {
  const m = /^Wrong:\s*(.*)$/s.exec(text)
  if (m) return <li className="cs-wrong"><b>Wrong</b><span><Rich text={m[1]} /></span></li>
  return <li><Rich text={text} /></li>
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
      <PageHead title="Cheat sheet" lead="For the night before the exam: read “Start here”, then “Fix ladders”."
        actions={<button className="btn btn-ghost btn-sm cs-print" onClick={() => window.print()}>Print all</button>} />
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
            <dl className="cs-stats">
              {sh.exam.map(([n, l]) => <div key={l}><dt>{l}</dt><dd>{n}</dd></div>)}
            </dl>
            <h3 className="cs-h">10 rules that decide most questions</h3>
            <ol className="cs-rules">
              {sh.rules.map((r, i) => (
                <li key={i}>
                  <span className="cs-num" aria-hidden="true">{i + 1}</span>
                  <div><strong>{r.t}</strong><p><Rich text={r.d} /></p></div>
                </li>
              ))}
            </ol>
            <h3 className="cs-h">Two answers look right?</h3>
            <ul className="cs-note">{sh.tiebreak.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
            <h3 className="cs-h">Time plan</h3>
            <ul className="cs-plain">{sh.pacing.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
          </section>

          <section id="cs-panel-domains" role="tabpanel" aria-labelledby="cs-tab-domains" hidden={tab !== 'domains'} className="cs-panel">
            <h2 className="print-h">Facts by domain</h2>
            <div className="cs-pills" role="group" aria-label="Domain">
              {sh.domains.map(d => (
                <button key={d.id} className={'cs-pill' + (dom === d.id ? ' on' : '')} aria-pressed={dom === d.id} aria-label={`Domain ${d.id}, ${d.name}`} onClick={() => setDom(d.id)}>
                  D{d.id}
                </button>
              ))}
            </div>
            {sh.domains.map(d => (
              <div key={d.id} className={'cs-dom' + (dom === d.id ? ' show' : '')}>
                <h3 className="cs-dom-h"><span>Domain {d.id}</span>{d.name}<small>{d.weight}% of the exam</small></h3>
                {d.tasks.map(t => (
                  <article key={t.id} className="cs-task">
                    <h4><span className="cs-id">{t.id}</span>{t.title}</h4>
                    <ul>{t.points.map((p, i) => <Point key={i} text={p} />)}</ul>
                  </article>
                ))}
              </div>
            ))}
          </section>

          <section id="cs-panel-ladders" role="tabpanel" aria-labelledby="cs-tab-ladders" hidden={tab !== 'ladders'} className="cs-panel">
            <h2 className="print-h">Fix ladders</h2>
            <p className="cs-intro">If the question says <strong>“we already tried the obvious fix”</strong>, find the step that is done. The answer is the <strong>next</strong> step.</p>
            {sh.ladders.map((l, i) => (
              <article key={i} className="cs-ladder">
                <h4>{l.p}<span className="cs-id">Task {l.t}</span></h4>
                <ol>{l.s.map((x, j) => <li key={j}><span className="cs-step" aria-hidden="true">{j + 1}</span><span><span className="sr-only">Step {j + 1}: </span><Rich text={x} /></span></li>)}</ol>
              </article>
            ))}
          </section>

          <section id="cs-panel-traps" role="tabpanel" aria-labelledby="cs-tab-traps" hidden={tab !== 'traps'} className="cs-panel">
            <h2 className="print-h">Traps</h2>
            <p className="cs-intro">Wrong options often look like one of these. Name the trap, then cross the option out.</p>
            <ul className="cs-traps">
              {sh.traps.map((t, i) => (
                <li key={i}><Icon name="x" size={18} /><div><strong>{t.n}</strong><p><Rich text={t.d} /></p></div></li>
              ))}
            </ul>
          </section>

          <section id="cs-panel-vs" role="tabpanel" aria-labelledby="cs-tab-vs" hidden={tab !== 'vs'} className="cs-panel">
            <h2 className="print-h">Guide vs docs</h2>
            <p className="cs-intro"><Rich text={sh.vs_note} /></p>
            {sh.vs.map((v, i) => (
              <article key={i} className="cs-vs">
                <h4>{v.topic}</h4>
                <p className="g"><span>Exam (guide)</span><Rich text={v.guide} /></p>
                <p className="d"><span>Current docs</span><Rich text={v.docs} /></p>
              </article>
            ))}
          </section>

          <section id="cs-panel-deep" role="tabpanel" aria-labelledby="cs-tab-deep" hidden={tab !== 'deep'} className="cs-panel">
            <h2 className="print-h">Deep dive</h2>
            <p className="cs-intro">The long versions, for when you want the reasoning. Everything important is already in the other tabs.</p>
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

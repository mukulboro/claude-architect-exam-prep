import { get, put } from '../api'
import type { Lab } from '../types'
import { Load, Md, useAsync } from '../util'
import { useState } from 'react'
import { Callout, CodeBlock, EmptyState, Icon, PageHead, Progress, Chip } from '../ui'

export default function Labs() {
  const s = useAsync(() => get<Lab[] | { labs: Lab[] }>('/labs'))
  const labs: Lab[] = Array.isArray(s.data) ? s.data : s.data?.labs ?? []
  const [hints, setHints] = useState<Record<string, boolean>>({})
  const [local, setLocal] = useState<Record<string, boolean>>({})
  const done = (id: string, d?: boolean) => local[id] ?? !!d
  const toggle = async (lab: Lab, step: string, v: boolean) => {
    setLocal(l => ({ ...l, [step]: v }))
    try { await put(`/labs/${lab.id}/steps/${step}`, { done: v }) } catch { setLocal(l => ({ ...l, [step]: !v })) }
  }
  return (
    <div>
      <PageHead title="Hands-on labs" lead="Short exercises to try the ideas yourself. Tick each step when you finish it." />
      <Load s={s}>
        {labs.length === 0 && <EmptyState title="No labs yet">Labs will appear here when they are added to the course content.</EmptyState>}
        {labs.map(lab => {
          const n = lab.steps.filter(x => done(x.id, x.done)).length
          const pctDone = (n / Math.max(1, lab.steps.length)) * 100
          return (
            <section className="card" key={lab.id} aria-labelledby={`lab-${lab.id}`}>
              <div className="lab-head">
                <h2 id={`lab-${lab.id}`}>{lab.title}</h2>
                <Chip tone={n === lab.steps.length ? 'success' : 'neutral'} icon={n === lab.steps.length ? 'check' : undefined}>{n === lab.steps.length ? 'Complete' : `${n} of ${lab.steps.length} steps`}</Chip>
              </div>
              <div className="lab-prog"><Progress value={pctDone} tone="success" label={`${lab.title} progress`} /><b>{n}/{lab.steps.length}</b></div>
              <div style={{ marginBottom: 'var(--s-3)' }}><Md text={lab.objective} /></div>
              {lab.optional_cost_note && <Callout tone="warn" icon="info"><b>Cost note:</b> {lab.optional_cost_note}</Callout>}
              <div>
                {lab.steps.map((st, i) => (
                  <div key={st.id} className={'step' + (done(st.id, st.done) ? ' done' : '')}>
                    <label>
                      <input type="checkbox" checked={done(st.id, st.done)} onChange={e => toggle(lab, st.id, e.target.checked)} />
                      <span className="step-text"><b>Step {i + 1}.</b> {st.text}</span>
                    </label>
                    <div className="step-extra">
                      {st.hint && (
                        <>
                          <button type="button" className="hint-btn" aria-expanded={!!hints[st.id]} onClick={() => setHints(h => ({ ...h, [st.id]: !h[st.id] }))}>
                            <Icon name={hints[st.id] ? 'down' : 'right'} size={16} />{hints[st.id] ? 'Hide hint' : 'Show hint'}
                          </button>
                          {hints[st.id] && <div className="hint-box">{st.hint}</div>}
                        </>
                      )}
                      {st.snippet && <CodeBlock code={st.snippet} id={st.id} />}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )
        })}
      </Load>
    </div>
  )
}

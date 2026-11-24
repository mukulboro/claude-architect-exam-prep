import { get, put } from '../api'
import type { Lab } from '../types'
import { Load, Md, useAsync, useCopy } from '../util'
import { useState } from 'react'

export default function Labs() {
  const s = useAsync(() => get<Lab[] | { labs: Lab[] }>('/labs'))
  const labs: Lab[] = Array.isArray(s.data) ? s.data : s.data?.labs ?? []
  const { copied, copy } = useCopy()
  const [hints, setHints] = useState<Record<string, boolean>>({})
  const [local, setLocal] = useState<Record<string, boolean>>({})
  const done = (id: string, d?: boolean) => local[id] ?? !!d
  const toggle = async (lab: Lab, step: string, v: boolean) => {
    setLocal(l => ({ ...l, [step]: v }))
    try { await put(`/labs/${lab.id}/steps/${step}`, { done: v }) } catch { setLocal(l => ({ ...l, [step]: !v })) }
  }
  return (
    <div>
      <h1>Labs</h1>
      <Load s={s}>{labs.map(lab => {
        const n = lab.steps.filter(x => done(x.id, x.done)).length
        return (
          <div className="card" key={lab.id}>
            <h2 style={{ marginTop: 0 }}>{lab.title} <span className="pill">{n}/{lab.steps.length}</span></h2>
            <Md text={lab.objective} />
            {lab.optional_cost_note && <div className="small muted">Cost: {lab.optional_cost_note}</div>}
            {lab.steps.map((st, i) => (
              <div key={st.id} style={{ marginTop: 10 }}>
                <label className="row" style={{ alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={done(st.id, st.done)} onChange={e => toggle(lab, st.id, e.target.checked)} />
                  <span><b>{i + 1}.</b> {st.text}</span>
                </label>
                <div style={{ marginLeft: 26 }}>
                  {st.hint && (
                    <>
                      <button className="ghost small" onClick={() => setHints(h => ({ ...h, [st.id]: !h[st.id] }))}>
                        {hints[st.id] ? 'Hide hint' : 'Show hint'}
                      </button>
                      {hints[st.id] && <div className="small muted">{st.hint}</div>}
                    </>
                  )}
                  {st.snippet && (
                    <div style={{ position: 'relative' }}>
                      <pre className="snip">{st.snippet}</pre>
                      <button className="small" style={{ position: 'absolute', top: 4, right: 4 }} onClick={() => copy(st.id, st.snippet!)}>
                        {copied === st.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      })}</Load>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { get } from '../api'
import type { GlossaryTerm } from '../types'

export default function Glossary() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [terms, setTerms] = useState<GlossaryTerm[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    const h = setTimeout(() => {
      get<{ terms: GlossaryTerm[] }>('/glossary' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''))
        .then(r => { setTerms(r.terms); setErr('') }).catch(e => setErr(String(e.message || e)))
    }, 200)
    return () => clearTimeout(h)
  }, [q])
  const shown = (terms ?? []).filter(t => !kind || t.kind === kind)
  const conf = (c: GlossaryTerm['confusable_with']) => (Array.isArray(c) ? c.join('; ') : c)
  return (
    <div>
      <h1>Glossary</h1>
      <div className="card row">
        <input type="search" placeholder="Search terms" aria-label="Search glossary" value={q} onChange={e => setQ(e.target.value)} />
        <select value={kind} onChange={e => setKind(e.target.value)} aria-label="Kind">
          <option value="">Kind: all</option>
          <option value="technical">technical</option>
          <option value="stem-lingo">stem-lingo</option>
        </select>
        <span className="muted small">{terms ? `${shown.length} terms` : ''}</span>
      </div>
      {err && <div className="err">{err}</div>}
      {terms === null && !err && <div className="muted">Loading…</div>}
      {terms && shown.length === 0 && <div className="card muted">No matching terms.</div>}
      {shown.map(t => (
        <div className="card glossary-entry" key={t.term}>
          <div className="row"><h3 style={{ margin: 0 }}>{t.term}</h3><span className="pill">{t.kind}</span></div>
          <p>{t.simple}</p>
          {t.exam_phrase && <div className="small"><b>Exam phrase:</b> {t.exam_phrase}</div>}
          {t.example && <div className="small"><b>Example:</b> {t.example}</div>}
          {t.confusable_with && <div className="small"><b>Don't confuse with:</b> {conf(t.confusable_with)}</div>}
        </div>
      ))}
    </div>
  )
}

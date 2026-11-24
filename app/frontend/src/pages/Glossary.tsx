import { useEffect, useState } from 'react'
import { get } from '../api'
import type { GlossaryTerm } from '../types'
import { Chip, EmptyState, ErrorState, PageHead, Segmented, Skeleton } from '../ui'

export default function Glossary() {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [terms, setTerms] = useState<GlossaryTerm[] | null>(null)
  const [err, setErr] = useState('')
  const [n, setN] = useState(0)
  useEffect(() => {
    const h = setTimeout(() => {
      get<{ terms: GlossaryTerm[] }>('/glossary' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''))
        .then(r => { setTerms(r.terms); setErr('') }).catch(e => setErr(String(e.message || e)))
    }, 200)
    return () => clearTimeout(h)
  }, [q, n])
  const shown = (terms ?? []).filter(t => !kind || t.kind === kind)
  const conf = (c: GlossaryTerm['confusable_with']) => (Array.isArray(c) ? c.join('; ') : c)
  return (
    <div>
      <PageHead title="Glossary" lead="Plain-language meanings for technical words and exam wording." />
      <div className="row" style={{ marginBottom: 'var(--s-4)', alignItems: 'flex-end' }}>
        <label className="field search">Search words
          <input type="search" placeholder="For example: context window" value={q} onChange={e => setQ(e.target.value)} />
        </label>
        <Segmented value={kind} onChange={setKind} label="Kind of word" options={[{ value: '', label: 'All' }, { value: 'technical', label: 'Technical' }, { value: 'stem-lingo', label: 'Exam wording' }]} />
      </div>
      <p className="muted small" role="status">{terms ? `${shown.length} ${shown.length === 1 ? 'word' : 'words'}` : ''}</p>
      {err && <ErrorState message={err} onRetry={() => setN(x => x + 1)} />}
      {terms === null && !err && <div className="card" role="status" aria-busy="true"><span className="sr-only">Loading…</span><Skeleton lines={4} /></div>}
      {terms && shown.length === 0 && <EmptyState title="No matching words">Try a shorter search, or choose "All".</EmptyState>}
      {shown.map(t => (
        <article className="card term" key={t.term}>
          <div className="term-head"><h2 style={{ fontSize: 'var(--fs-md)' }}>{t.term}</h2><Chip tone={t.kind === 'technical' ? 'info' : 'neutral'}>{t.kind === 'stem-lingo' ? 'Exam wording' : t.kind}</Chip></div>
          <p style={{ marginTop: 'var(--s-2)', marginBottom: 0, maxWidth: 'var(--measure)' }}>{t.simple}</p>
          {(t.exam_phrase || t.example || t.confusable_with) && (
            <dl>
              {t.exam_phrase && <><dt>Exam phrase</dt><dd>{t.exam_phrase}</dd></>}
              {t.example && <><dt>Example</dt><dd>{t.example}</dd></>}
              {t.confusable_with && <><dt>Do not mix up with</dt><dd>{conf(t.confusable_with)}</dd></>}
            </dl>
          )}
        </article>
      ))}
    </div>
  )
}

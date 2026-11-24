import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { get, put } from './api'
import type { GlossaryTerm } from './types'

function ls(k: string): string | null { try { return localStorage.getItem(k) } catch { return null } }
function lsSet(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* ignore */ } }

// Glossary is loaded once and cached for the session.
let glossaryP: Promise<GlossaryTerm[]> | null = null
export function loadGlossary(): Promise<GlossaryTerm[]> {
  if (!glossaryP) glossaryP = get<{ terms: GlossaryTerm[] }>('/glossary').then(r => r.terms ?? []).catch(() => { glossaryP = null; return [] })
  return glossaryP
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface Matcher { re: RegExp; byLower: Map<string, GlossaryTerm> }
function buildMatcher(terms: GlossaryTerm[]): Matcher | null {
  const byLower = new Map<string, GlossaryTerm>()
  for (const t of terms) if (t.term && !byLower.has(t.term.toLowerCase())) byLower.set(t.term.toLowerCase(), t)
  const keys = [...byLower.keys()].sort((a, b) => b.length - a.length) // longest first
  if (!keys.length) return null
  const re = new RegExp(`(?<![A-Za-z0-9_])(?:${keys.map(esc).join('|')})(?![A-Za-z0-9_])`, 'gi')
  return { re, byLower }
}

interface Prefs {
  simple: boolean; setSimple: (v: boolean) => void
  define: boolean; setDefine: (v: boolean) => void
  matcher: Matcher | null
}
const Ctx = createContext<Prefs>({ simple: false, setSimple: () => {}, define: false, setDefine: () => {}, matcher: null })
export const usePrefs = () => useContext(Ctx)

export type Seg = string | { match: string; term: GlossaryTerm }
/** Split plain text into text and glossary-term segments. */
export function segment(text: string, m: Matcher | null): Seg[] {
  if (!m || !text) return [text]
  const out: Seg[] = []
  let last = 0
  m.re.lastIndex = 0
  for (let r = m.re.exec(text); r; r = m.re.exec(text)) {
    const term = m.byLower.get(r[0].toLowerCase())
    if (!term) continue
    if (r.index > last) out.push(text.slice(last, r.index))
    out.push({ match: r[0], term })
    last = r.index + r[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Wrap glossary terms inside sanitized HTML, skipping code/pre/links/buttons. */
export function wrapHtml(html: string, m: Matcher | null): string {
  if (!m) return html
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!(n.parentElement as HTMLElement).closest('code,pre,a,button,kbd')) nodes.push(n as Text)
  }
  for (const n of nodes) {
    const segs = segment(n.data, m)
    if (segs.length === 1 && typeof segs[0] === 'string') continue
    const frag = doc.createDocumentFragment()
    for (const s of segs) {
      if (typeof s === 'string') frag.append(s)
      else {
        const b = doc.createElement('button')
        b.type = 'button'; b.className = 'gloss'; b.dataset.term = s.term.term.toLowerCase(); b.textContent = s.match
        frag.append(b)
      }
    }
    n.replaceWith(frag)
  }
  return doc.body.innerHTML
}

/** Plain-text with tap-to-define terms (use inside other buttons: renders a span role=button). */
export function Gloss({ text }: { text: string }) {
  const { define, matcher } = usePrefs()
  if (!define || !matcher) return <>{text}</>
  return (
    <>{segment(text, matcher).map((s, i) => typeof s === 'string' ? s
      : <span key={i} className="gloss" role="button" tabIndex={0} data-term={s.term.term.toLowerCase()}>{s.match}</span>)}</>
  )
}

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [simple, setSimpleS] = useState(ls('simple_mode') === '1')
  const [define, setDefineS] = useState(ls('define_terms') !== '0')
  const [terms, setTerms] = useState<GlossaryTerm[]>([])
  const [pop, setPop] = useState<{ t: GlossaryTerm; x: number; y: number } | null>(null)
  const popEl = useRef<HTMLDivElement>(null)
  const origin = useRef<HTMLElement | null>(null)

  useEffect(() => {
    get<{ simple_mode?: boolean }>('/settings').then(s => {
      if (typeof s.simple_mode === 'boolean') { setSimpleS(s.simple_mode); lsSet('simple_mode', s.simple_mode ? '1' : '0') }
    }).catch(() => {})
    loadGlossary().then(setTerms)
  }, [])
  const setSimple = useCallback((v: boolean) => {
    setSimpleS(v); lsSet('simple_mode', v ? '1' : '0')
    put('/settings', { simple_mode: v }).catch(() => {})
  }, [])
  const setDefine = useCallback((v: boolean) => { setDefineS(v); lsSet('define_terms', v ? '1' : '0'); if (!v) setPop(null) }, [])
  const matcher = useMemo(() => buildMatcher(terms), [terms])
  const byLower = matcher?.byLower

  useEffect(() => {
    const close = (refocus: boolean) => { setPop(null); if (refocus) origin.current?.focus() }
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.('.gloss') as HTMLElement | null
      if (el) {
        e.preventDefault(); e.stopPropagation()
        const t = byLower?.get(el.dataset.term ?? '')
        if (!t) return
        if (origin.current === el && pop) { close(false); return }
        origin.current = el
        const r = el.getBoundingClientRect()
        setPop({ t, x: Math.max(8, Math.min(r.left, window.innerWidth - 328)), y: r.bottom + 6 })
      } else if (!(e.target as HTMLElement).closest?.('.gloss-pop')) setPop(null)
    }
    const onKey = (e: KeyboardEvent) => {
      const el = (e.target as HTMLElement).closest?.('.gloss') as HTMLElement | null
      if (e.key === 'Escape' && pop) { e.preventDefault(); e.stopPropagation(); close(true); return }
      if (el && el.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); el.click() }
      else if (el && (e.key === 'Enter' || e.key === ' ')) e.stopPropagation() // native button click still fires
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true) }
  }, [byLower, pop])

  const value = useMemo(() => ({ simple, setSimple, define, setDefine, matcher }), [simple, setSimple, define, setDefine, matcher])
  return (
    <Ctx.Provider value={value}>
      {children}
      {pop && (
        <div className="gloss-pop" role="dialog" aria-label={`Definition of ${pop.t.term}`} ref={popEl}
          style={{ position: 'fixed', left: pop.x, top: pop.y, maxWidth: 320, zIndex: 50 }}>
          <strong>{pop.t.term}</strong>
          <div>{pop.t.simple}</div>
          {pop.t.exam_phrase && <div className="small muted">Exam phrase: {pop.t.exam_phrase}</div>}
          <button type="button" className="ghost small" onClick={() => { setPop(null); origin.current?.focus() }}>Close (Esc)</button>
        </div>
      )}
    </Ctx.Provider>
  )
}

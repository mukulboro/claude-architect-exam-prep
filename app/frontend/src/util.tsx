import { useEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { usePrefs, wrapHtml } from './prefs'

marked.setOptions({ breaks: true })

export function Md({ text, className = '' }: { text: string; className?: string }) {
  const { define, matcher } = usePrefs()
  let html = DOMPurify.sanitize(marked.parse(text || '') as string)
  if (define && matcher) html = wrapHtml(html, matcher)
  return <div className={'md ' + className} dangerouslySetInnerHTML={{ __html: html }} />
}

/** accuracy / pct / raw_pct are fractions 0-1 (API contract v2) -> percent. */
export const pct = (v: number | null | undefined) => (v == null ? null : v * 100)
export const fmtPct = (v: number | null | undefined) => (v == null ? '—' : Math.round(v * 100) + '%')
export const fmtMs = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(3, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setLoading(true)
    fn().then(d => { if (live) { setData(d); setError(null) } })
      .catch(e => { if (live) setError(String(e.message || e)) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return { data, error, loading, reload: () => setN(x => x + 1), setData }
}

export function Load({ s, children }: { s: { error: string | null; loading: boolean; data: unknown }; children: React.ReactNode }) {
  if (s.error) return <div className="err">Error: {s.error}</div>
  if (s.loading && !s.data) return <div className="muted">Loading…</div>
  return <>{children}</>
}

/** Global key handler; ignores typing in inputs. Handler gets the KeyboardEvent. */
export function useKeys(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (t?.closest?.('.gloss, .gloss-pop')) return
      ref.current(e)
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  return {
    copied,
    copy: (id: string, text: string) => {
      navigator.clipboard?.writeText(text).then(() => { setCopied(id); setTimeout(() => setCopied(null), 1200) }).catch(() => {})
    },
  }
}

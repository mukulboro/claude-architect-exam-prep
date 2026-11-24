import { useEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { usePrefs, wrapHtml } from './prefs'
import { ErrorState, PageSkeleton } from './ui'

marked.setOptions({ breaks: true })

export function Md({ text, className = '' }: { text: string; className?: string }) {
  const { define, matcher } = usePrefs()
  let html = DOMPurify.sanitize(marked.parse(text || '') as string)
  if (define && matcher) html = wrapHtml(html, matcher)
  // Wide tables scroll inside their own region instead of stretching the page.
  html = html.replace(/<table/g, '<div class="table-wrap" role="region" aria-label="Table, scrolls sideways" tabindex="0"><table').replace(/<\/table>/g, '</table></div>')
  const ref = useRef<HTMLDivElement>(null)
  // Add a copy button to every code block.
  useEffect(() => {
    const root = ref.current; if (!root) return
    root.querySelectorAll('pre').forEach(pre => {
      if (pre.parentElement?.classList.contains('codeblock')) return
      const wrap = document.createElement('div'); wrap.className = 'codeblock'
      pre.replaceWith(wrap); wrap.append(pre)
      pre.tabIndex = 0
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary btn-sm copy'
      b.textContent = 'Copy'; b.setAttribute('aria-label', 'Copy code')
      b.onclick = () => navigator.clipboard?.writeText(pre.textContent ?? '').then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy' }, 1200) }).catch(() => {})
      wrap.append(b)
    })
  }, [html])
  return <div ref={ref} className={'md ' + className} dangerouslySetInnerHTML={{ __html: html }} />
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

export function Load({ s, children, skeleton }: { s: { error: string | null; loading: boolean; data: unknown; reload?: () => void }; children: React.ReactNode; skeleton?: React.ReactNode }) {
  if (s.error) return <ErrorState message={s.error} onRetry={s.reload} />
  if (s.loading && !s.data) return <>{skeleton ?? <PageSkeleton />}</>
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
      // Native buttons and links handle Enter/Space themselves; avoid firing twice.
      if ((e.key === 'Enter' || e.key === ' ') && t && ['BUTTON', 'A', 'SUMMARY'].includes(t.tagName)) return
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

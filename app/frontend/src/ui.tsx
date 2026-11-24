import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useCopy } from './util'

/* ---------- Icons (inline SVG, stroke = currentColor, decorative by default) ---------- */
const P: Record<string, string> = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  sun: 'M12 4V2m0 20v-2M4.9 4.9L3.5 3.5m17 17l-1.4-1.4M4 12H2m20 0h-2M4.9 19.1l-1.4 1.4m17-17l-1.4 1.4M12 8a4 4 0 100 8 4 4 0 000-8z',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
  help: 'M9.5 9a2.5 2.5 0 114 2c-.9.7-1.5 1.2-1.5 2.2M12 17h.01M12 22a10 10 0 100-20 10 10 0 000 20z',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  arrow: 'M5 12h14m-6-6l6 6-6 6',
  filter: 'M4 5h16l-6 8v6l-4-2v-4L4 5z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  clock: 'M12 7v5l3 2M12 22a10 10 0 100-20 10 10 0 000 20z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  book: 'M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4V4zM5 16a4 4 0 014-4h10',
  target: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 17a5 5 0 100-10 5 5 0 000 10zM12 13a1 1 0 100-2 1 1 0 000 2z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  alert: 'M12 9v4m0 4h.01M10.3 4.2L2.8 17.5A2 2 0 004.5 20.5h15a2 2 0 001.7-3L13.7 4.2a2 2 0 00-3.4 0z',
  info: 'M12 16v-5m0-3h.01M12 22a10 10 0 100-20 10 10 0 000 20z',
  refresh: 'M20 11a8 8 0 00-14.5-3.5L4 9m0-5v5h5M4 13a8 8 0 0014.5 3.5L20 15m0 5v-5h-5',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l13 8-13 8V4z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z',
  flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 001.3 2.2h12.4a1.5 1.5 0 001.3-2.2L14 9V3',
  cards: 'M7 7h13v12H7zM4 16V5h13',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z',
}
export type IconName = keyof typeof P
export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={'icon ' + className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name]} />
    </svg>
  )
}

/* ---------- Small primitives ---------- */
export type Tone = 'neutral' | 'accent' | 'success' | 'warn' | 'danger' | 'info'
export function Chip({ tone = 'neutral', icon, children, title }: { tone?: Tone; icon?: IconName; children: ReactNode; title?: string }) {
  return <span className={'chip chip-' + tone} title={title}>{icon && <Icon name={icon} size={14} />}{children}</span>
}

/** Progress bar. value 0-100. marker = optional tick position 0-100 (e.g. target). */
export function Progress({ value, marker, tone = 'accent', label, height }: { value: number; marker?: number; tone?: Tone; label: string; height?: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}
      style={height ? { height } : undefined}>
      <div className={'progress-fill tone-' + tone} style={{ width: v + '%' }} />
      {marker != null && <div className="progress-marker" style={{ left: marker + '%' }} />}
    </div>
  )
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" title={hint} onClick={() => onChange(!checked)}>
      <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
      <span className="switch-label">{label}</span>
      <span className="switch-state">{checked ? 'On' : 'Off'}</span>
    </button>
  )
}

export function Segmented<T extends string | number>({ value, onChange, options, label, tone }: {
  value: T | null; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[]; label: string; tone?: 'big'
}) {
  return (
    <div className={'segmented' + (tone ? ' ' + tone : '')} role="group" aria-label={label}>
      {options.map(o => (
        <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && <Icon name="check" size={16} />}
          <span>{o.label}</span>
          {o.hint && <small>{o.hint}</small>}
        </button>
      ))}
    </div>
  )
}

export function Skeleton({ lines = 3, h = 16, block }: { lines?: number; h?: number; block?: number }) {
  if (block) return <div className="skel" style={{ height: block }} aria-hidden="true" />
  return <div aria-hidden="true">{Array.from({ length: lines }, (_, i) => <div key={i} className="skel" style={{ height: h, width: i === lines - 1 ? '60%' : '100%', marginBottom: 10 }} />)}</div>
}
export function PageSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="card"><Skeleton block={28} /><div style={{ height: 12 }} /><Skeleton lines={3} /></div>
      <div className="card"><Skeleton lines={4} /></div>
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name="star" size={28} /></div>
      <h2>{title}</h2>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  )
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="callout callout-danger" role="alert">
      <Icon name="alert" />
      <div>
        <strong>We could not load this.</strong>
        <div className="small">Check that the app server is running, then try again.</div>
        <div className="small muted detail">{message}</div>
        {onRetry && <button type="button" className="btn btn-secondary" onClick={onRetry}><Icon name="refresh" size={16} /> Try again</button>}
      </div>
    </div>
  )
}

export function Callout({ tone = 'info', icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  return <div className={'callout callout-' + tone}><Icon name={icon ?? (tone === 'warn' || tone === 'danger' ? 'alert' : 'info')} /><div>{children}</div></div>
}

export function PageHead({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function CodeBlock({ code, id }: { code: string; id: string }) {
  const { copied, copy } = useCopy()
  return (
    <div className="codeblock">
      <pre tabIndex={0}><code>{code}</code></pre>
      <button type="button" className="btn btn-secondary btn-sm copy" onClick={() => copy(id, code)} aria-label="Copy code">
        <Icon name={copied === id ? 'check' : 'copy'} size={16} />{copied === id ? 'Copied' : 'Copy'}
      </button>
      <span className="sr-only" role="status">{copied === id ? 'Copied to clipboard' : ''}</span>
    </div>
  )
}

/* ---------- Modal / drawer with focus trap ---------- */
export function Drawer({ open, onClose, title, side = 'right', children, id }: {
  open: boolean; onClose: () => void; title: string; side?: 'right' | 'bottom' | 'center'; children: ReactNode; id?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const prev = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!open) return
    prev.current = document.activeElement as HTMLElement
    const el = ref.current!
    const focusables = () => Array.from(el.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])'))
    ;(focusables().find(f => f.dataset.autofocus != null) ?? el).focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      else if (e.key === 'Tab') {
        const f = focusables(); if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey, true)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey, true); document.body.style.overflow = overflow; prev.current?.focus?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!open) return null
  return (
    <div className={'scrim scrim-' + side} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'drawer drawer-' + side} role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} id={id}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="drawer-body">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel }: {
  open: boolean; title: string; children?: ReactNode; confirmLabel: string; cancelLabel?: string; onConfirm: () => void; onCancel: () => void
}) {
  return (
    <Drawer open={open} onClose={onCancel} title={title} side="center">
      {children}
      <div className="mock-nav-actions">
        <button type="button" className="btn btn-secondary" data-autofocus onClick={onCancel}>{cancelLabel}</button>
        <span className="grow" />
        <button type="button" className="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Drawer>
  )
}

export function useMedia(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q); const f = () => setM(mq.matches)
    f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f)
  }, [q])
  return m
}

/** Move focus to an element when `key` changes (not on first render). */
export function useFocusOnChange(key: unknown) {
  const ref = useRef<HTMLElement | null>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    ref.current?.focus({ preventScroll: false })
  }, [key])
  return ref
}

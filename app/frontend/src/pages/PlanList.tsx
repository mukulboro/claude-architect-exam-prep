import { Link } from 'react-router-dom'
import { put } from '../api'
import type { PlanItem } from '../types'

export function itemLink(it: PlanItem): string | null {
  switch (it.type) {
    case 'read_note': return it.task ? `/syllabus/${it.task}` : '/syllabus'
    case 'practice': return it.task ? `/practice?task=${it.task}` : '/practice'
    case 'flashcards': return '/flashcards'
    case 'mock': return '/mock'
    case 'lab': return '/labs'
    case 'review_weak': return '/weak'
    default: return null
  }
}

export default function PlanList({ items, onChange }: { items: PlanItem[]; onChange: (items: PlanItem[]) => void }) {
  const toggle = async (it: PlanItem) => {
    const done = !it.done
    onChange(items.map(x => (x.id === it.id ? { ...x, done } : x)))
    try { await put(`/plan/items/${it.id}`, { done }) } catch { onChange(items) }
  }
  if (!items.length) return <div className="muted">No items today.</div>
  return (
    <div>
      {items.map(it => {
        const l = itemLink(it)
        return (
          <label key={it.id} className="row" style={{ padding: '4px 0' }}>
            <input type="checkbox" checked={it.done} onChange={() => toggle(it)} />
            <span style={it.done ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{it.label}</span>
            <span className="pill">{it.type.replace('_', ' ')}{it.target_count ? ` ×${it.target_count}` : ''}</span>
            {l && <Link to={l} onClick={e => e.stopPropagation()}>go →</Link>}
          </label>
        )
      })}
    </div>
  )
}

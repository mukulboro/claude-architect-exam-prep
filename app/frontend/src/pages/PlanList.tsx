import { Link } from 'react-router-dom'
import { put } from '../api'
import type { PlanItem } from '../types'
import { Chip, EmptyState, Icon } from '../ui'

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
const TYPE_LABEL: Record<string, string> = {
  read_note: 'Read', practice: 'Practice', flashcards: 'Flashcards', mock: 'Mock exam', lab: 'Lab', review_weak: 'Weak spots',
}

export default function PlanList({ items, onChange }: { items: PlanItem[]; onChange: (items: PlanItem[]) => void }) {
  const toggle = async (it: PlanItem) => {
    const done = !it.done
    onChange(items.map(x => (x.id === it.id ? { ...x, done } : x)))
    try { await put(`/plan/items/${it.id}`, { done }) } catch { onChange(items) }
  }
  if (!items.length) return <EmptyState title="Nothing planned today">Enjoy the rest, or open Practice to keep going.</EmptyState>
  return (
    <ul className="checklist">
      {items.map(it => {
        const l = itemLink(it)
        return (
          <li key={it.id} className={'check-item' + (it.done ? ' done' : '')}>
            <label>
              <input type="checkbox" checked={it.done} onChange={() => toggle(it)} />
              <span className="label-text">{it.label}</span>
            </label>
            <Chip tone="neutral">{TYPE_LABEL[it.type] ?? it.type.replace('_', ' ')}{it.target_count ? ` ×${it.target_count}` : ''}</Chip>
            {l && <Link className="btn btn-secondary btn-sm go" to={l} aria-label={`Start: ${it.label}`}>Start<Icon name="arrow" size={16} /></Link>}
          </li>
        )
      })}
    </ul>
  )
}

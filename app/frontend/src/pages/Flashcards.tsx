import { useCallback, useState } from 'react'
import { get, post } from '../api'
import type { Flashcard } from '../types'
import { Load, Md, useAsync, useKeys } from '../util'

// SM-2 quality mapping (0-5): Again=1 (lapse), Hard=3, Good=4, Easy=5
export const GRADES = [['Again', 1], ['Hard', 3], ['Good', 4], ['Easy', 5]] as const

export function FlashDeck({ cards, onDone }: { cards: Flashcard[]; onDone?: () => void }) {
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = cards[i]
  const grade = useCallback(async (g: number) => {
    if (!card) return
    try { await post(`/flashcards/${card.id}/review`, { grade: g }) } catch { /* ignore */ }
    setFlip(false); setI(x => x + 1)
  }, [card])
  useKeys(e => {
    if (e.key === ' ') { e.preventDefault(); setFlip(f => !f) }
    else if (flip && /^[1-4]$/.test(e.key)) grade(GRADES[+e.key - 1][1])
  })
  if (!card) return (
    <div className="card">Deck complete. {onDone && <button onClick={onDone}>Reload</button>}</div>
  )
  return (
    <div>
      <div className="muted small">{i + 1} / {cards.length} · {card.task_statement}</div>
      <div className="card flash" onClick={() => setFlip(f => !f)}>
        <Md text={flip ? card.back : card.front} />
      </div>
      {flip ? (
        <div className="row">
          {GRADES.map(([l, g], k) => <button key={l} onClick={() => grade(g)}><kbd>{k + 1}</kbd> {l}</button>)}
        </div>
      ) : <button onClick={() => setFlip(true)}>Show answer (Space)</button>}
      <div className="muted small" style={{ marginTop: 8 }}>
        SM-2 grade mapping: Again = 1, Hard = 3, Good = 4, Easy = 5
      </div>
    </div>
  )
}

export default function Flashcards() {
  const [due, setDue] = useState(true)
  const s = useAsync(() => get<{ items: Flashcard[]; counts?: { new: number; due: number } }>(`/flashcards?${due ? 'due=1&' : ''}limit=50`), [due])
  return (
    <div>
      <h1>Flashcards</h1>
      <div className="tabs">
        <button className={due ? 'on' : ''} onClick={() => setDue(true)}>Due</button>
        <button className={!due ? 'on' : ''} onClick={() => setDue(false)}>All</button>
        {s.data?.counts && <span className="muted small">new {s.data.counts.new} · due {s.data.counts.due}</span>}
      </div>
      <Load s={s}>{s.data && (s.data.items.length ? <FlashDeck key={String(due) + s.data.items.length} cards={s.data.items} onDone={s.reload} /> : <div className="card muted">Nothing due.</div>)}</Load>
    </div>
  )
}

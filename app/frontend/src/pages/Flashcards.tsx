import { useCallback, useEffect, useRef, useState } from 'react'
import { get, post } from '../api'
import type { Flashcard } from '../types'
import { Load, Md, useAsync, useKeys } from '../util'
import { EmptyState, Icon, PageHead, Progress, Segmented, Skeleton, Chip } from '../ui'

// Grade mapping sent to the server: Again=1 (lapse), Hard=3, Good=4, Easy=5
export const GRADES = [['Again', 1, 'g-again', 'Forgot it'], ['Hard', 3, 'g-hard', 'With effort'], ['Good', 4, 'g-good', 'Knew it'], ['Easy', 5, 'g-easy', 'Instantly']] as const

export function FlashDeck({ cards, onDone }: { cards: Flashcard[]; onDone?: () => void }) {
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = cards[i]
  const showBtn = useRef<HTMLButtonElement>(null)
  const grade = useCallback(async (g: number) => {
    if (!card) return
    try { await post(`/flashcards/${card.id}/review`, { grade: g }) } catch { /* ignore */ }
    setFlip(false); setI(x => x + 1)
  }, [card])
  useEffect(() => { if (!flip && i > 0) showBtn.current?.focus() }, [i, flip])
  useKeys(e => {
    if (e.key === ' ') { e.preventDefault(); setFlip(f => !f) }
    else if (flip && /^[1-4]$/.test(e.key)) grade(GRADES[+e.key - 1][1])
  })
  if (!card) return (
    <EmptyState title="Deck complete" action={onDone && <button type="button" className="btn btn-primary" onClick={onDone}><Icon name="refresh" size={18} />Check for more cards</button>}>
      Well done. You reviewed {cards.length} {cards.length === 1 ? 'card' : 'cards'}. Cards you found hard will come back sooner.
    </EmptyState>
  )
  return (
    <div className="fc-wrap">
      <div className="fc-top"><span aria-live="polite">Card {i + 1} of {cards.length}</span><Progress value={(i / cards.length) * 100} label="Deck progress" /><Chip>Task {card.task_statement}</Chip></div>
      <div className="fc-scene">
        <div className={'fc-card' + (flip ? ' flipped' : '')} onClick={() => setFlip(f => !f)}>
          <div className="fc-face" aria-hidden={flip} style={{ visibility: flip ? 'hidden' : 'visible', transition: 'visibility 0s linear ' + (flip ? '.25s' : '0s') }}>
            <div className="fc-side-label">Question</div><Md text={card.front} />
          </div>
          <div className="fc-face fc-back" aria-hidden={!flip} style={{ visibility: flip ? 'visible' : 'hidden', transition: 'visibility 0s linear ' + (flip ? '0s' : '.25s') }}>
            <div className="fc-side-label">Answer</div><Md text={card.back} />
          </div>
        </div>
      </div>
      {flip ? (
        <>
          <p className="muted small" style={{ textAlign: 'center' }}>How well did you know it?</p>
          <div className="grades">
            {GRADES.map(([l, g, cls, sub], k) => (
              <button key={l} type="button" className={'grade ' + cls} onClick={() => grade(g)}><kbd>{k + 1}</kbd>{l}<small>{sub}</small></button>
            ))}
          </div>
        </>
      ) : <button type="button" ref={showBtn} className="btn btn-primary btn-lg btn-block" onClick={() => setFlip(true)}>Show answer <span className="muted" style={{ color: 'inherit', opacity: .8 }}><kbd>Space</kbd></span></button>}
    </div>
  )
}

export default function Flashcards() {
  const [due, setDue] = useState(true)
  const s = useAsync(() => get<{ items: Flashcard[]; counts?: { new: number; due: number } }>(`/flashcards?${due ? 'due=1&' : ''}limit=50`), [due])
  return (
    <div>
      <PageHead title="Flashcards" lead="Read the question, say the answer in your head, then flip the card." actions={
        <Segmented value={due ? 'due' : 'all'} onChange={v => setDue(v === 'due')} label="Which cards"
          options={[{ value: 'due', label: 'Due today' }, { value: 'all', label: 'All cards' }]} />} />
      {s.data?.counts && <p className="muted"><b>{s.data.counts.due}</b> due · <b>{s.data.counts.new}</b> new</p>}
      <Load s={s} skeleton={<div className="fc-wrap"><div className="card"><Skeleton block={260} /></div></div>}>{s.data && (s.data.items.length
        ? <FlashDeck key={String(due) + s.data.items.length} cards={s.data.items} onDone={s.reload} />
        : <EmptyState title="Nothing due right now" action={<button type="button" className="btn btn-primary" onClick={() => setDue(false)}>Review all cards</button>}>You are up to date. Come back later, or review all cards to practise more.</EmptyState>)}</Load>
    </div>
  )
}

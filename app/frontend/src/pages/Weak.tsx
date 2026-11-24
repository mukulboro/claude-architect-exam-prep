import { useState } from 'react'
import { get } from '../api'
import type { Flashcard, Weak as W } from '../types'
import { Load, useAsync } from '../util'
import { Link } from 'react-router-dom'
import { FlashDeck } from './Flashcards'
import { Chip, EmptyState, Icon, PageHead } from '../ui'

export default function Weak() {
  const s = useAsync(() => get<W>('/weakspots'))
  const [cards, setCards] = useState<Flashcard[] | null>(null)
  const startCards = async () => {
    const r = await get<{ items: Flashcard[] }>('/flashcards?limit=500')
    const ids = new Set(s.data!.flashcards)
    setCards(r.items.filter(c => ids.has(c.id)))
  }
  const w = s.data
  const qs = w?.question_items ?? []
  const fcs = w?.flashcard_items ?? []
  return (
    <div>
      <PageHead title="Weak spots" lead="Questions and cards you got wrong, or were not sure about. Fix these first." actions={
        w && w.questions.length > 0 ? <Link className="btn btn-primary" to="/practice?filter=weak"><Icon name="target" size={18} />Practise weak questions</Link> : undefined} />
      <Load s={s}>{w && (
        <>
          <section className="card" aria-labelledby="wq-h">
            <div className="card-title"><h2 id="wq-h">Questions ({w.questions.length})</h2></div>
            {w.questions.length === 0 ? (
              <EmptyState title="No weak questions yet" action={<Link className="btn btn-primary" to="/practice">Start practising</Link>}>When you miss a question or feel unsure, it will show up here.</EmptyState>
            ) : (
              <ul className="list">
                {qs.slice(0, 30).map(q => (
                  <li key={q.id} className="weak-item">
                    <div>
                      <div className="row" style={{ marginBottom: 'var(--s-2)' }}><Chip>Task {q.task_statement}</Chip><Chip tone="warn" icon="info">{q.reason}</Chip></div>
                      <div className="stem">{q.stem.replace(/[#*`>_]/g, '')}</div>
                    </div>
                    <Link className="btn btn-secondary btn-sm" to={`/practice?qid=${encodeURIComponent(q.id)}`} aria-label={`Practise question from task ${q.task_statement}`}>Practise</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-labelledby="wf-h">
            <div className="card-title"><h2 id="wf-h">Flashcards ({w.flashcards.length})</h2>
              {w.flashcards.length > 0 && !cards && <button type="button" className="btn btn-primary" onClick={startCards}><Icon name="cards" size={18} />Review weak flashcards</button>}</div>
            {w.flashcards.length === 0 && <p className="muted">No weak flashcards right now.</p>}
            {cards ? <FlashDeck cards={cards} /> : fcs.length > 0 && (
              <ul className="list">
                {fcs.slice(0, 30).map(c => (
                  <li key={c.id}><div className="grow"><div className="row" style={{ marginBottom: 4 }}><Chip>Task {c.task_statement}</Chip><Chip tone="warn" icon="info">{c.reason}</Chip></div>{c.front}</div></li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}</Load>
    </div>
  )
}

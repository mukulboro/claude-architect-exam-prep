import { useState } from 'react'
import { get } from '../api'
import type { Flashcard, Weak as W } from '../types'
import { Load, useAsync } from '../util'
import { Link } from 'react-router-dom'
import { FlashDeck } from './Flashcards'

const badge = (r: string) => <span className="pill warn reason">{r}</span>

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
      <h1>Weak-spot queue</h1>
      <Load s={s}>{w && (
        <>
          <div className="card">
            <h3>Questions ({w.questions.length})</h3>
            {w.questions.length === 0 ? <div className="muted">Nothing weak yet.</div> : (
              <>
                <Link className="btn primary" to="/practice?filter=weak">Practice weak questions</Link>
                <table className="t" style={{ marginTop: 8 }}><tbody>
                  {qs.slice(0, 30).map(q => (
                    <tr key={q.id}>
                      <td className="small" style={{ whiteSpace: 'nowrap' }}>{q.task_statement}</td>
                      <td>{q.stem.length > 220 ? q.stem.slice(0, 220) + '…' : q.stem}</td>
                      <td>{badge(q.reason)}</td>
                      <td><Link to={`/practice?qid=${encodeURIComponent(q.id)}`}>practice</Link></td>
                    </tr>
                  ))}
                </tbody></table>
              </>
            )}
          </div>
          <div className="card">
            <h3>Flashcards ({w.flashcards.length})</h3>
            {fcs.length > 0 && (
              <table className="t"><tbody>
                {fcs.slice(0, 30).map(c => (
                  <tr key={c.id}><td className="small" style={{ whiteSpace: 'nowrap' }}>{c.task_statement}</td><td>{c.front}</td><td>{badge(c.reason)}</td></tr>
                ))}
              </tbody></table>
            )}
            {w.flashcards.length > 0 && !cards && <button onClick={startCards}>Review weak flashcards</button>}
            {cards && <FlashDeck cards={cards} />}
          </div>
        </>
      )}</Load>
    </div>
  )
}

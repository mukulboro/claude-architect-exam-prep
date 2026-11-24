import type { Question } from '../types'
import { Gloss } from '../prefs'
import { Md } from '../util'

export type RO = 'holds' | 'now' | 'later'
export const ROL: [RO, string][] = [['holds', 'holds'], ['now', 'breaks now'], ['later', 'breaks later']]

interface Props {
  q: Question
  selected: string[]
  onPick: (k: string) => void
  locked?: boolean
  answerKeys?: string[]
  why?: Record<string, string>
  ruleOut?: boolean
  ro?: Record<string, RO | undefined>
  onRo?: (k: string, v: RO | undefined) => void
}

export default function Options({ q, selected, onPick, locked, answerKeys, why, ruleOut, ro, onRo }: Props) {
  return (
    <div>
      {q.options.map((o, i) => {
        let cls = 'opt'
        if (selected.includes(o.key)) cls += ' sel'
        if (locked && answerKeys) {
          if (answerKeys.includes(o.key)) cls += ' right'
          else if (selected.includes(o.key)) cls += ' wrong'
        }
        const r = ro?.[o.key]
        if (ruleOut && r) cls += ' ro-' + r
        return (
          <div key={o.key}>
            <button className={cls} disabled={locked && !answerKeys} onClick={() => !locked && onPick(o.key)} aria-pressed={selected.includes(o.key)}>
              <span className="k">{o.key}</span><span><Gloss text={o.text} /></span>
              <span className="muted small" style={{ marginLeft: 'auto' }}>{i < 5 ? i + 1 : ''}</span>
            </button>
            {ruleOut && onRo && (
              <div className="ro">
                {ROL.map(([v, l]) => (
                  <button key={v} className={r === v ? 'on' : ''} onClick={() => onRo(o.key, r === v ? undefined : v)}>{l}</button>
                ))}
              </div>
            )}
            {locked && why?.[o.key] && !answerKeys?.includes(o.key) && <div className="why"><b>{o.key} is wrong:</b> <Gloss text={why[o.key]} /></div>}
          </div>
        )
      })}
    </div>
  )
}

/** Map a key press to an option key for this question (A–E or 1–5). */
export function keyToOption(q: Question, e: KeyboardEvent): string | null {
  const k = e.key
  if (/^[1-9]$/.test(k)) return q.options[+k - 1]?.key ?? null
  const up = k.toUpperCase()
  if (up.length === 1 && q.options.some(o => o.key === up) && /[A-E]/.test(up) && k !== 'f' && k !== 'F' && k !== 'n' && k !== 'p') return up
  return null
}

/** Explanation block: in simple mode shows the simple text first, standard collapsed. */
export function Explain({ standard, simple, simpleOn }: { standard?: string | null; simple?: string | null; simpleOn: boolean }) {
  if (simpleOn && simple) {
    return (
      <div className="explain">
        <h3>In simple words</h3>
        <Md text={simple} />
        <details><summary>Full explanation</summary><Md text={standard ?? ''} /></details>
      </div>
    )
  }
  return <div className="explain"><h3>Explanation</h3><Md text={standard ?? ''} /></div>
}

const STYLE_LABEL: Record<string, string> = {
  'tie-breaker': 'tie-breaker', 'fix-ladder': 'fix-ladder', 'root-cause-elsewhere': 'root cause elsewhere',
}
export function StyleBadges({ q }: { q: Question }) {
  return <>{(q.style ?? []).map(s => <span key={s} className={'pill style style-' + s}>{STYLE_LABEL[s] ?? s}</span>)}</>
}

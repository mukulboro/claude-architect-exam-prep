import type { Question } from '../types'
import { Gloss } from '../prefs'
import { Md } from '../util'
import { Chip, Icon } from '../ui'

export type RO = 'holds' | 'now' | 'later'
export const ROL: [RO, string][] = [['holds', 'Holds up'], ['now', 'Breaks now'], ['later', 'Breaks later']]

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
    <div className="options" role="group" aria-label="Answer options">
      {q.options.map(o => {
        const isSel = selected.includes(o.key)
        const isRight = !!(locked && answerKeys && answerKeys.includes(o.key))
        const isWrong = !!(locked && answerKeys && !isRight && isSel)
        let cls = 'option'
        if (isRight) cls += ' right'
        else if (isWrong) cls += ' wrong'
        const r = ro?.[o.key]
        if (ruleOut && r) cls += ' ro-' + r
        return (
          <div key={o.key} className="opt-wrap">
            <button type="button" className={cls} disabled={locked && !answerKeys} aria-disabled={locked || undefined}
              onClick={() => !locked && onPick(o.key)} aria-pressed={isSel}>
              <span className="badge" aria-hidden="true">{isRight ? <Icon name="check" size={20} /> : isWrong ? <Icon name="x" size={20} /> : o.key}</span>
              <span className="option-text"><span className="sr-only">Option {o.key}. </span><Gloss text={o.text} />
                {isRight && <span className="option-tag">{isSel ? 'Your answer: correct' : 'Correct answer'}</span>}
                {isWrong && <span className="option-tag">Your answer: not correct</span>}
              </span>
              <span />
            </button>
            {ruleOut && onRo && !locked && (
              <div className="ro" role="group" aria-label={`Rule out option ${o.key}`}>
                {ROL.map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={r === v} onClick={() => onRo(o.key, r === v ? undefined : v)}>{l}</button>
                ))}
              </div>
            )}
            {locked && why?.[o.key] && !isRight && <div className="why"><b>Why not {o.key}:</b> <Gloss text={why[o.key]} /></div>}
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

/** Explanation block: "In simple words" first when available; the full text is collapsed. */
export function Explain({ standard, simple, simpleOn }: { standard?: string | null; simple?: string | null; simpleOn: boolean }) {
  if (simple) {
    return (
      <div className="explain">
        <div className="simple-box"><h3>In simple words</h3><Md text={simple} /></div>
        <details className="disclosure" open={!simpleOn}><summary>Full explanation</summary><div><Md text={standard ?? ''} /></div></details>
      </div>
    )
  }
  return (
    <div className="explain">
      <details className="disclosure" open><summary>Full explanation</summary><div><Md text={standard ?? ''} /></div></details>
    </div>
  )
}

const STYLE_LABEL: Record<string, string> = {
  'tie-breaker': 'Tie-breaker', 'fix-ladder': 'Fix ladder', 'root-cause-elsewhere': 'Root cause elsewhere',
}
export function StyleBadges({ q }: { q: Question }) {
  return <>{(q.style ?? []).map(s => <Chip key={s} tone="info">{STYLE_LABEL[s] ?? s}</Chip>)}</>
}

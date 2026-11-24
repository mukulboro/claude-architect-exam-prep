import { useEffect, useState } from 'react'
import { get } from '../api'
import { Load, Md, useAsync } from '../util'
import { EmptyState, PageHead } from '../ui'

export default function Cheatsheet() {
  const s = useAsync(() => get<{ sections: { id: string; title: string; markdown: string }[] }>('/cheatsheet'))
  const [active, setActive] = useState('')
  const secs = s.data?.sections ?? []
  useEffect(() => {
    if (!secs.length) return
    const io = new IntersectionObserver(es => {
      const v = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (v) setActive(v.target.id)
    }, { rootMargin: '-80px 0px -65% 0px' })
    secs.forEach(x => { const el = document.getElementById(`cs-${x.id}`); if (el) io.observe(el) })
    return () => io.disconnect()
  }, [secs.length])  // eslint-disable-line
  return (
    <div>
      <PageHead title="Cheat sheet" lead="Quick rules to read just before you practise or sit the exam." />
      <Load s={s}>{s.data && (secs.length === 0 ? <EmptyState title="Nothing here yet">The cheat sheet has no sections.</EmptyState> : (
        <div className="cs-lay">
          <nav className="toc" aria-label="Cheat sheet sections">
            <h2>On this page</h2>
            {secs.map(x => <a key={x.id} href={`#cs-${x.id}`} className={active === `cs-${x.id}` ? 'on' : ''} aria-current={active === `cs-${x.id}` ? 'location' : undefined}>{x.title}</a>)}
          </nav>
          <div>
            <details className="disclosure toc-mobile"><summary>Jump to a section</summary>
              <div>{secs.map(x => <a key={x.id} href={`#cs-${x.id}`}>{x.title}</a>)}</div></details>
            {secs.map(x => (
              <section key={x.id} id={`cs-${x.id}`} className="card cs-section" aria-labelledby={`h-${x.id}`}>
                <h2 id={`h-${x.id}`} className="sec-title">{x.title}</h2>
                <Md text={x.markdown} />
              </section>
            ))}
          </div>
        </div>
      ))}</Load>
    </div>
  )
}

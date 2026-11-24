import { get } from '../api'
import { Load, Md, useAsync } from '../util'

export default function Cheatsheet() {
  const s = useAsync(() => get<{ sections: { id: string; title: string; markdown: string }[] }>('/cheatsheet'))
  return (
    <div>
      <h1>Cheat sheet</h1>
      <Load s={s}>{s.data && (
        <>
          <nav className="toc card">
            <b>Contents</b>
            {s.data.sections.map(x => <a key={x.id} href={`#cs-${x.id}`}>{x.title}</a>)}
          </nav>
          {s.data.sections.map(x => (
            <section key={x.id} id={`cs-${x.id}`} className="card" style={{ overflow: 'hidden' }}>
              <h2 style={{ marginTop: 0 }}>{x.title}</h2>
              <Md text={x.markdown} />
            </section>
          ))}
        </>
      )}</Load>
    </div>
  )
}

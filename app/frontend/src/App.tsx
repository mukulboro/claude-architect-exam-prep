import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useKeys } from './util'
import { usePrefs } from './prefs'
import { useTheme, effectiveDark } from './theme'
import { Drawer, Icon, Switch } from './ui'
import type { IconName } from './ui'
import Glossary from './pages/Glossary'
import Dashboard from './pages/Dashboard'
import Syllabus from './pages/Syllabus'
import Practice from './pages/Practice'
import { MockHome, MockRun, MockReport } from './pages/Mock'
import Weak from './pages/Weak'
import Flashcards from './pages/Flashcards'
import Labs from './pages/Labs'
import Cheatsheet from './pages/Cheatsheet'
import Plan from './pages/Plan'
import Settings from './pages/Settings'
import { EmptyState } from './ui'

type NavItem = [string, string, IconName]
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Study', items: [['/', 'Dashboard', 'home'], ['/plan', 'Study plan', 'list'], ['/syllabus', 'Syllabus', 'book']] },
  { title: 'Practise', items: [['/practice', 'Practice questions', 'target'], ['/mock', 'Mock exam', 'clock'], ['/weak', 'Weak spots', 'flag'], ['/flashcards', 'Flashcards', 'cards']] },
  { title: 'Reference', items: [['/labs', 'Hands-on labs', 'flask'], ['/cheatsheet', 'Cheat sheet', 'star'], ['/glossary', 'Glossary', 'help']] },
  { title: 'App', items: [['/settings', 'Settings', 'gear']] },
]
const TABS: NavItem[] = [['/', 'Home', 'home'], ['/syllabus', 'Learn', 'book'], ['/practice', 'Practice', 'target'], ['/mock', 'Mock', 'clock']]

export default function App() {
  const [help, setHelp] = useState(false)
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const first = useRef(true)
  const { simple, setSimple, define, setDefine } = usePrefs()
  const { toggle } = useTheme()
  const dark = effectiveDark()
  // Exam / focus screens hide the app navigation.
  const focus = /^\/mock\/[^/]+$/.test(loc.pathname)

  useEffect(() => {
    setMore(false)
    if (first.current) { first.current = false; return }
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [loc.pathname])
  useKeys(e => {
    if (e.key === '?') setHelp(h => !h)
  })

  const switches = (
    <>
      <Switch checked={simple} onChange={setSimple} label="Simple mode" hint="Plain-language notes and explanations" />
      <Switch checked={define} onChange={setDefine} label="Define terms" hint="Tap underlined words for a quick meaning" />
    </>
  )

  return (
    <div className={'shell' + (focus ? ' focus' : '')}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); mainRef.current?.focus(); mainRef.current?.scrollIntoView() }}>Skip to main content</a>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand"><span className="brand-mark" aria-hidden="true">C</span>CCAR-F Prep</Link>
          <span className="spacer" />
          <div className="switches" role="group" aria-label="Reading helpers">{switches}</div>
          <button className="icon-btn" onClick={() => setHelp(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><Icon name="help" /></button>
          <button className="icon-btn" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title="Light / dark theme"><Icon name={dark ? 'sun' : 'moon'} /></button>
        </div>
        <div className="subbar" role="group" aria-label="Reading helpers">{switches}</div>
      </header>
      <div className="layout">
        <nav className="sidenav" aria-label="Main">
          {GROUPS.map(g => (
            <div key={g.title}>
              <h2>{g.title}</h2>
              {g.items.map(([to, l, ic]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={ic} size={20} />{l}</NavLink>)}
            </div>
          ))}
        </nav>
        <main id="main" ref={mainRef} tabIndex={-1}>
          <div className="content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/syllabus" element={<Syllabus />} />
              <Route path="/syllabus/:task" element={<Syllabus />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/mock" element={<MockHome />} />
              <Route path="/mock/:id" element={<MockRun />} />
              <Route path="/mock/:id/report" element={<MockReport />} />
              <Route path="/weak" element={<Weak />} />
              <Route path="/flashcards" element={<Flashcards />} />
              <Route path="/labs" element={<Labs />} />
              <Route path="/cheatsheet" element={<Cheatsheet />} />
              <Route path="/glossary" element={<Glossary />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<EmptyState title="Page not found" action={<Link className="btn btn-primary" to="/">Go to dashboard</Link>}>That page does not exist.</EmptyState>} />
            </Routes>
          </div>
        </main>
      </div>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(([to, l, ic]) => (
          <NavLink key={to} to={to} end={to === '/'}><span className="tab-ic"><Icon name={ic} /></span>{l}</NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog"><span className="tab-ic"><Icon name="more" /></span>More</button>
      </nav>
      <Drawer open={more} onClose={() => setMore(false)} title="More" side="bottom">
        <nav className="sheet-links" aria-label="More pages">
          {[...GROUPS[1].items.slice(2), ...GROUPS[0].items.slice(1, 2), ...GROUPS[2].items, ...GROUPS[3].items].map(([to, l, ic]) => (
            <NavLink key={to} to={to} onClick={() => setMore(false)}><Icon name={ic} />{l}</NavLink>
          ))}
        </nav>
      </Drawer>
      <Drawer open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts" side="center">
        <table className="keys"><tbody>
          <tr><td><kbd>?</kbd></td><td>Show or hide this help</td></tr>
          <tr className="grp"><td colSpan={2}>Practice and mock exam</td></tr>
          <tr><td><kbd>A</kbd> to <kbd>E</kbd> or <kbd>1</kbd> to <kbd>5</kbd></td><td>Choose an answer</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Submit, or go to the next question</td></tr>
          <tr><td><kbd>F</kbd></td><td>Flag the question</td></tr>
          <tr><td><kbd>N</kbd> / <kbd>P</kbd></td><td>Next / previous question</td></tr>
          <tr className="grp"><td colSpan={2}>Flashcards</td></tr>
          <tr><td><kbd>Space</kbd></td><td>Flip the card</td></tr>
          <tr><td><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></td><td>Again, Hard, Good, Easy</td></tr>
        </tbody></table>
        <button className="btn btn-primary" onClick={() => setHelp(false)} data-autofocus>Close</button>
      </Drawer>
    </div>
  )
}

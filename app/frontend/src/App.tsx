import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useKeys } from './util'
import { usePrefs } from './prefs'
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

const NAV = [
  ['/', 'Dashboard'], ['/syllabus', 'Syllabus'], ['/practice', 'Practice'], ['/mock', 'Mock exam'],
  ['/weak', 'Weak spots'], ['/flashcards', 'Flashcards'], ['/labs', 'Labs'], ['/cheatsheet', 'Cheat sheet'], ['/glossary', 'Glossary'],
  ['/plan', 'Plan'], ['/settings', 'Settings'],
] as const

function getTheme(): string | null { try { return localStorage.getItem('theme') } catch { return null } }

export default function App() {
  const [theme, setTheme] = useState<string | null>(getTheme())
  const [help, setHelp] = useState(false)
  const [menu, setMenu] = useState(false)
  const nav = useNavigate()
  const { simple, setSimple, define, setDefine } = usePrefs()

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
    else delete document.documentElement.dataset.theme
  }, [theme])
  const toggle = () => {
    const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
    const next = dark ? 'light' : 'dark'
    setTheme(next)
    try { localStorage.setItem('theme', next) } catch { /* ignore */ }
  }
  useKeys(e => {
    if (e.key === '?') setHelp(h => !h)
    else if (e.key === 'Escape') setHelp(false)
    else if (e.key === 'g') { /* reserved */ }
    else if (e.shiftKey && /^[1-9]$/.test(e.code.replace('Digit', ''))) { /* ignore */ }
  })

  return (
    <div className="shell">
      <header className="top">
        <button className="ghost burger" onClick={() => setMenu(m => !m)} aria-label="Menu">☰</button>
        <strong className="brand" onClick={() => nav('/')}>CCAR-F Prep</strong>
        <span className="spacer" />
        <button className="ghost" aria-pressed={simple} onClick={() => setSimple(!simple)} title="Simple mode: plain-language notes and explanations">Simple: {simple ? 'on' : 'off'}</button>
        <button className="ghost" aria-pressed={define} onClick={() => setDefine(!define)} title="Tap underlined terms for a quick definition">Define terms: {define ? 'on' : 'off'}</button>
        <button className="ghost" onClick={() => setHelp(true)} title="Keyboard shortcuts">?</button>
        <button className="ghost" onClick={toggle} title="Toggle dark mode">◐</button>
      </header>
      <nav className={'side' + (menu ? ' open' : '')} onClick={() => setMenu(false)}>
        {NAV.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'}>{l}</NavLink>)}
      </nav>
      <main className="main">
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
          <Route path="*" element={<div>Not found</div>} />
        </Routes>
      </main>
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <div className="card" onClick={e => e.stopPropagation()}>
            <h3>Keyboard shortcuts</h3>
            <table className="keys"><tbody>
              <tr><td><kbd>?</kbd></td><td>Toggle this help</td></tr>
              <tr><td colSpan={2}><b>Practice / Mock</b></td></tr>
              <tr><td><kbd>A</kbd>–<kbd>E</kbd> / <kbd>1</kbd>–<kbd>5</kbd></td><td>Select option</td></tr>
              <tr><td><kbd>Enter</kbd></td><td>Submit / next</td></tr>
              <tr><td><kbd>F</kbd></td><td>Flag question</td></tr>
              <tr><td><kbd>N</kbd> / <kbd>P</kbd></td><td>Next / previous</td></tr>
              <tr><td colSpan={2}><b>Flashcards</b></td></tr>
              <tr><td><kbd>Space</kbd></td><td>Flip card</td></tr>
              <tr><td><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></td><td>Again / Hard / Good / Easy</td></tr>
            </tbody></table>
            <button onClick={() => setHelp(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  )
}

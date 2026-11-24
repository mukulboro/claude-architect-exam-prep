import { useSyncExternalStore } from 'react'

export type ThemeChoice = 'system' | 'light' | 'dark'
function read(): ThemeChoice {
  try {
    const q = new URLSearchParams(location.search).get('theme')
    if (q === 'dark' || q === 'light') return q
  } catch { /* ignore */ }
  try { const t = localStorage.getItem('theme'); if (t === 'dark' || t === 'light') return t } catch { /* ignore */ }
  return 'system'
}
let choice: ThemeChoice = read()
const subs = new Set<() => void>()
export function applyTheme() {
  if (choice === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = choice
}
export function setTheme(c: ThemeChoice) {
  choice = c; applyTheme()
  try { if (c === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', c) } catch { /* ignore */ }
  subs.forEach(f => f())
}
export const effectiveDark = () => choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
export function useTheme() {
  const c = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => choice)
  return { choice: c, setTheme, toggle: () => setTheme(effectiveDark() ? 'light' : 'dark') }
}

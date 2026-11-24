import { useRef, useState } from 'react'
import { api, get, put } from '../api'
import { Load, useAsync } from '../util'
import { Callout, ConfirmDialog, Icon, PageHead, Segmented } from '../ui'
import { useTheme } from '../theme'
import type { ThemeChoice } from '../theme'

export default function Settings() {
  const s = useAsync(() => get<{ exam_date: string | null }>('/settings'))
  const [date, setDate] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const { choice, setTheme } = useTheme()
  const save = async () => {
    try { await put('/settings', { exam_date: (date ?? s.data?.exam_date) || null }); setMsg({ tone: 'success', text: 'Exam date saved.' }); s.reload() }
    catch (e) { setMsg({ tone: 'danger', text: 'Could not save: ' + (e as Error).message }) }
  }
  const exp = async () => {
    const data = await get('/export')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = `ccar-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click(); URL.revokeObjectURL(a.href)
    setMsg({ tone: 'success', text: 'Backup file downloaded.' })
  }
  const [pending, setPending] = useState<unknown>(null)
  const doImport = async () => {
    const json = pending; setPending(null)
    try {
      await api('/import', { method: 'POST', body: json })
      setMsg({ tone: 'success', text: 'Import complete.' })
    } catch (e) { setMsg({ tone: 'danger', text: 'Import failed: ' + (e as Error).message }) }
  }
  const imp = async (f: File | undefined) => {
    if (!f) return
    try {
      const json = JSON.parse(await f.text())
      setPending(json)
      return
    } catch (e) { setMsg({ tone: 'danger', text: 'Import failed: ' + (e as Error).message }) }
    if (file.current) file.current.value = ''
  }
  return (
    <div>
      <ConfirmDialog open={pending != null} title="Replace all progress?" confirmLabel="Replace progress" cancelLabel="Keep current progress"
        onCancel={() => setPending(null)} onConfirm={doImport}>
        <p>Importing REPLACES all current progress with the contents of this file.</p>
      </ConfirmDialog>
      <PageHead title="Settings" />
      {msg && <div role="status"><Callout tone={msg.tone} icon={msg.tone === 'success' ? 'check' : 'alert'}>{msg.text}</Callout></div>}
      <div className="cols-2">
        <Load s={s} skeleton={<div className="card" style={{ minHeight: 120 }} />}>
          <section className="card" aria-labelledby="ed-h">
            <h2 id="ed-h" style={{ fontSize: 'var(--fs-md)' }}>Exam date</h2>
            <p className="muted">Your dashboard counts the days and plans your study around this date.</p>
            <div className="setting-row">
              <label className="sr-only" htmlFor="set-date">Exam date</label>
              <input id="set-date" type="date" defaultValue={s.data?.exam_date ?? ''} key={s.data?.exam_date ?? 'none'} onChange={e => setDate(e.target.value)} />
              <button type="button" className="btn btn-primary" onClick={save}>Save date</button>
            </div>
          </section>
        </Load>
        <section className="card" aria-labelledby="ap-h">
          <h2 id="ap-h" style={{ fontSize: 'var(--fs-md)' }}>Appearance</h2>
          <p className="muted">Dark is easier on the eyes at night. System follows your device.</p>
          <Segmented<ThemeChoice> value={choice} onChange={setTheme} label="Colour theme" options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </section>
        <section className="card" aria-labelledby="bk-h">
          <h2 id="bk-h" style={{ fontSize: 'var(--fs-md)' }}>Backup</h2>
          <p className="muted">Download all your progress as one file, or restore it from a file.</p>
          <div className="stack">
            <button type="button" className="btn btn-secondary" onClick={exp}><Icon name="arrow" size={18} />Download backup</button>
            <label className="field">Restore from a backup file
              <input ref={file} type="file" accept="application/json,.json" onChange={e => imp(e.target.files?.[0])} />
            </label>
          </div>
        </section>
      </div>
    </div>
  )
}

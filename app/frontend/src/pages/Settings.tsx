import { useRef, useState } from 'react'
import { api, get, put } from '../api'
import { Load, useAsync } from '../util'

export default function Settings() {
  const s = useAsync(() => get<{ exam_date: string | null }>('/settings'))
  const [date, setDate] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const save = async () => { await put('/settings', { exam_date: (date ?? s.data?.exam_date) || null }); setMsg('Saved.'); s.reload() }
  const exp = async () => {
    const data = await get('/export')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = `ccar-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click(); URL.revokeObjectURL(a.href)
  }
  const imp = async (f: File | undefined) => {
    if (!f) return
    try {
      const json = JSON.parse(await f.text())
      if (!window.confirm('Importing REPLACES all current progress with the contents of this file. Continue?')) return
      await api('/import', { method: 'POST', body: json })
      setMsg('Import complete.')
    } catch (e) { setMsg('Import failed: ' + (e as Error).message) }
    if (file.current) file.current.value = ''
  }
  return (
    <div>
      <h1>Settings</h1>
      <Load s={s}>
        <div className="card">
          <h3>Exam date</h3>
          <div className="row">
            <input type="date" defaultValue={s.data?.exam_date ?? ''} key={s.data?.exam_date ?? 'none'} onChange={e => setDate(e.target.value)} />
            <button className="primary" onClick={save}>Save</button>
          </div>
        </div>
      </Load>
      <div className="card">
        <h3>Backup</h3>
        <div className="row">
          <button onClick={exp}>Export JSON</button>
          <input ref={file} type="file" accept="application/json,.json" onChange={e => imp(e.target.files?.[0])} />
        </div>
      </div>
      {msg && <div className="muted">{msg}</div>}
    </div>
  )
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch('/api' + path, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  if (!r.ok) {
    let msg = r.statusText
    try { const j = await r.json(); msg = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail ?? j) } catch { /* ignore */ }
    throw new Error(`${r.status}: ${msg}`)
  }
  const t = await r.text()
  return (t ? JSON.parse(t) : null) as T
}
export const get = <T,>(p: string) => api<T>(p)
export const post = <T,>(p: string, body: unknown = {}) => api<T>(p, { method: 'POST', body })
export const put = <T,>(p: string, body: unknown = {}) => api<T>(p, { method: 'PUT', body })

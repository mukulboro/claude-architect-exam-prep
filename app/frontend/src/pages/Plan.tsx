import { get, post } from '../api'
import type { PlanItem } from '../types'
import { Load, useAsync } from '../util'
import { PageHead, Progress, Icon } from '../ui'
import PlanList from './PlanList'

export default function Plan() {
  const s = useAsync(() => get<{ items: PlanItem[] }>('/plan'))
  const regen = async () => { s.setData(await post('/plan/regenerate')) }
  const items = s.data?.items ?? []
  const done = items.filter(i => i.done).length
  return (
    <div>
      <PageHead title="Study plan" lead="A short list for today, based on how many days you have left and where you are weakest."
        actions={<button type="button" className="btn btn-secondary" onClick={regen}><Icon name="refresh" size={18} />Make a new plan</button>} />
      <Load s={s}>{s.data && (
        <div className="card">
          {items.length > 0 && (
            <div className="row" style={{ marginBottom: 'var(--s-4)', flexWrap: 'nowrap' }}>
              <div style={{ flex: 1 }}><Progress value={(done / items.length) * 100} tone="success" label="Plan progress" /></div>
              <b>{done} of {items.length} done</b>
            </div>
          )}
          <PlanList items={items} onChange={x => s.setData({ ...s.data!, items: x })} />
        </div>
      )}</Load>
    </div>
  )
}

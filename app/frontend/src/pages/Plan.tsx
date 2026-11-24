import { get, post } from '../api'
import type { PlanItem } from '../types'
import { Load, useAsync } from '../util'
import PlanList from './PlanList'

export default function Plan() {
  const s = useAsync(() => get<{ items: PlanItem[] }>('/plan'))
  const regen = async () => { s.setData(await post('/plan/regenerate')) }
  return (
    <div>
      <h1>Study plan</h1>
      <div className="card">
        <Load s={s}>{s.data && <PlanList items={s.data.items} onChange={items => s.setData({ ...s.data!, items })} />}</Load>
      </div>
      <button onClick={regen}>Regenerate plan</button>
    </div>
  )
}

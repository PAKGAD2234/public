import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { baht } from '../lib/media'
import { ORDER_STATUS, type Order } from '../lib/types'
import { AreaChart, BarRow, HourColumns, Sparkline } from './charts'

interface Dash {
  days: number; generated_at: string
  kpi: Record<'revenue' | 'revenue_prev' | 'orders' | 'orders_prev' | 'aov' | 'aov_prev' | 'buyers' | 'buyers_prev' | 'new_users' | 'new_users_prev' | 'projects' | 'projects_prev' | 'views' | 'views_prev', number>
  totals: Record<'today' | 'today_orders' | 'month' | 'all_time' | 'all_orders' | 'users' | 'templates_live' | 'awaiting' | 'links_active' | 'views_all', number>
  daily: { day: string; revenue: number; orders: number }[]
  funnel: { created: number; checkout: number; slip: number; paid: number }
  status: Partial<Record<Order['status'], number>>
  by_plan: { name: string; price: number; orders: number; amount: number }[]
  top_templates: { name: string; sold: number; amount: number }[]
  by_category: { name: string; sold: number; amount: number }[]
  hours: { hour: number; orders: number }[]
  recent: { id: string; created_at: string; amount_thb: number; status: Order['status']; customer: string; template: string | null }[]
}

const PERIODS = [7, 30, 90] as const
const SERIES = ['var(--viz-1)', 'var(--viz-2)', 'var(--viz-3)']
const STATUS_TONE: Record<Order['status'], string> = { paid: 'green', awaiting_review: 'amber', pending: 'gray', rejected: 'red', refunded: 'lav' }
const num = (n: number) => Number(n).toLocaleString('th-TH')

function Delta({ cur, prev, days }: { cur: number; prev: number; days: number }) {
  if (!prev && !cur) return <span className="delta flat">— เท่าเดิม</span>
  if (!prev) return <span className="delta up" title={`ช่วง ${days} วันก่อนหน้าไม่มียอด`}>▲ ใหม่</span>
  const pct = ((cur - prev) / prev) * 100
  const cls = pct > 0.5 ? 'up' : pct < -0.5 ? 'down' : 'flat'
  return <span className={`delta ${cls}`} title={`เทียบ ${days} วันก่อนหน้า`}>{cls === 'up' ? '▲' : cls === 'down' ? '▼' : '—'} {Math.abs(pct).toFixed(pct && Math.abs(pct) < 10 ? 1 : 0)}%</span>
}

export default function Dashboard() {
  const [days, setDays] = useState<number>(30)
  const [d, setD] = useState<Dash | null>(null)
  const [err, setErr] = useState('')
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (n: number) => {
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_dashboard', { p_days: n })
    setBusy(false)
    if (error) setErr(error.message); else { setErr(''); setD(data as Dash) }
  }, [])
  useEffect(() => { load(days) }, [days, load])

  if (err) return <div className="error">{err}</div>
  if (!d) return <Loading />

  const k = d.kpi, t = d.totals
  const series = d.daily.map((x) => ({ day: x.day, value: metric === 'revenue' ? Number(x.revenue) : Number(x.orders) }))
  const periodTotal = series.reduce((s, x) => s + x.value, 0)
  const planTotal = d.by_plan.reduce((s, p) => s + Number(p.amount), 0)
  const f = d.funnel
  const funnel = [
    { label: 'สร้างผลงาน', value: f.created },
    { label: 'กดชำระเงิน', value: f.checkout },
    { label: 'ส่งสลิป', value: f.slip },
    { label: 'ชำระสำเร็จ', value: f.paid },
  ]
  const conv = f.created ? (f.paid / f.created) * 100 : 0
  const topMax = Math.max(1, ...d.top_templates.map((x) => x.sold))
  const catMax = Math.max(1, ...d.by_category.map((x) => x.sold))
  const updated = new Date(d.generated_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="dash">
      <header className="dash-head">
        <div>
          <h1 className="h-icon"><LIcon name="chart" size={38} trigger="loop" delay={3000} />แดชบอร์ดผู้บริหาร</h1>
          <p className="muted small">ข้อมูล {d.days} วันล่าสุด เทียบกับ {d.days} วันก่อนหน้า · อัปเดต {updated} น.</p>
        </div>
        <div className="dash-tools">
          <div className="seg" role="tablist" aria-label="ช่วงเวลา">
            {PERIODS.map((p) => <button key={p} role="tab" aria-selected={days === p} className={days === p ? 'on' : ''} onClick={() => setDays(p)}>{p} วัน</button>)}
          </div>
          <button className="icon-btn" onClick={() => load(days)} aria-label="รีเฟรช" title="รีเฟรช" disabled={busy}><LIcon name="rotate" size={22} target="button" /></button>
        </div>
      </header>

      {t.awaiting > 0 && (
        <Link to="/admin/orders" className="dash-alert"><LIcon name="mailBell" size={28} trigger="loop" delay={1500} /><em>มีสลิปรอตรวจสอบ <b>{t.awaiting}</b> รายการ</em><span>ตรวจเลย →</span></Link>
      )}

      {/* headline KPIs */}
      <section className="kpis">
        <div className="kpi">
          <div className="kpi-top"><span>รายได้</span><Delta cur={k.revenue} prev={k.revenue_prev} days={d.days} /></div>
          <b>{baht(k.revenue)}</b>
          <Sparkline values={d.daily.map((x) => Number(x.revenue))} />
          <small>ก่อนหน้า {baht(k.revenue_prev)}</small>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>คำสั่งซื้อที่ชำระแล้ว</span><Delta cur={k.orders} prev={k.orders_prev} days={d.days} /></div>
          <b>{num(k.orders)}</b>
          <Sparkline values={d.daily.map((x) => Number(x.orders))} color="var(--viz-2)" />
          <small>ก่อนหน้า {num(k.orders_prev)} ออเดอร์</small>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>ยอดเฉลี่ยต่อออเดอร์</span><Delta cur={k.aov} prev={k.aov_prev} days={d.days} /></div>
          <b>{baht(Math.round(k.aov))}</b>
          <small>ลูกค้าที่ซื้อ {num(k.buyers)} คน · ซื้อซ้ำเฉลี่ย {k.buyers ? (k.orders / k.buyers).toFixed(1) : '0'} ครั้ง/คน</small>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>อัตราปิดการขาย</span></div>
          <b>{conv.toFixed(0)}%</b>
          <small>ผลงานที่สร้าง {num(f.created)} → ชำระ {num(f.paid)}</small>
        </div>
      </section>

      {/* secondary numbers */}
      <section className="mini-stats">
        <div><span>วันนี้</span><b>{baht(t.today)}</b><small>{t.today_orders} ออเดอร์</small></div>
        <div><span>เดือนนี้</span><b>{baht(t.month)}</b></div>
        <div><span>รายได้รวมทั้งหมด</span><b>{baht(t.all_time)}</b><small>{num(t.all_orders)} ออเดอร์</small></div>
        <div><span>สมาชิก</span><b>{num(t.users)}</b><small>ใหม่ {num(k.new_users)} <Delta cur={k.new_users} prev={k.new_users_prev} days={d.days} /></small></div>
        <div><span>ผลงานที่สร้าง</span><b>{num(k.projects)}</b><small><Delta cur={k.projects} prev={k.projects_prev} days={d.days} /></small></div>
        <div><span>ลิงก์ของขวัญที่ใช้งาน</span><b>{num(t.links_active)}</b><small>เปิดดูรวม {num(t.views_all)} ครั้ง</small></div>
        <div><span>เทมเพลตที่เปิดขาย</span><b>{num(t.templates_live)}</b></div>
      </section>

      {/* main trend */}
      <section className="card dash-card">
        <div className="dash-card-head">
          <div>
            <h3>{metric === 'revenue' ? 'รายได้รายวัน' : 'คำสั่งซื้อรายวัน'}</h3>
            <p className="small muted">รวม {d.days} วัน: <b>{metric === 'revenue' ? baht(periodTotal) : `${num(periodTotal)} ออเดอร์`}</b></p>
          </div>
          <div className="seg sm" role="tablist" aria-label="ตัวชี้วัด">
            <button role="tab" aria-selected={metric === 'revenue'} className={metric === 'revenue' ? 'on' : ''} onClick={() => setMetric('revenue')}>รายได้</button>
            <button role="tab" aria-selected={metric === 'orders'} className={metric === 'orders' ? 'on' : ''} onClick={() => setMetric('orders')}>ออเดอร์</button>
          </div>
        </div>
        <AreaChart key={metric} data={series} label={metric === 'revenue' ? 'กราฟรายได้รายวัน' : 'กราฟคำสั่งซื้อรายวัน'}
          color={metric === 'revenue' ? 'var(--viz-1)' : 'var(--viz-2)'}
          format={(n) => (metric === 'revenue' ? baht(n) : `${num(n)} ออเดอร์`)} />
      </section>

      <div className="dash-grid">
        <section className="card dash-card">
          <h3>เส้นทางการซื้อ</h3>
          <p className="small muted">จากสร้างผลงานจนชำระเงินสำเร็จ ({d.days} วัน)</p>
          <div className="stack" style={{ gap: 12 }}>
            {funnel.map((s, i) => (
              <BarRow key={s.label} label={s.label} value={s.value} max={Math.max(1, funnel[0].value)}
                right={<><b>{num(s.value)}</b>{i > 0 && <span className="muted"> · {funnel[i - 1].value ? Math.round((s.value / funnel[i - 1].value) * 100) : 0}%</span>}</>} />
            ))}
          </div>
        </section>

        <section className="card dash-card">
          <h3>รายได้แยกตามแพ็กเกจ</h3>
          <p className="small muted">สัดส่วนรายได้ {d.days} วัน</p>
          {d.by_plan.length ? (
            <>
              <div className="stackbar" role="img" aria-label="สัดส่วนรายได้แยกตามแพ็กเกจ">
                {d.by_plan.map((p, i) => <i key={p.name} style={{ flex: Number(p.amount), background: SERIES[i % SERIES.length] }} title={`${p.name}: ${baht(p.amount)}`} />)}
              </div>
              <ul className="legend-list">
                {d.by_plan.map((p, i) => (
                  <li key={p.name}>
                    <span className="dot" style={{ background: SERIES[i % SERIES.length] }} />
                    <span className="legend-name">{p.name} <span className="muted small">({p.price} ฿)</span></span>
                    <span className="muted small">{num(p.orders)} ออเดอร์</span>
                    <b>{baht(p.amount)}</b>
                    <span className="muted small legend-pct">{planTotal ? Math.round((Number(p.amount) / planTotal) * 100) : 0}%</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="muted small">ยังไม่มียอดขายในช่วงนี้</p>}
        </section>

        <section className="card dash-card">
          <h3>ช่วงเวลาที่ขายดี</h3>
          <p className="small muted">จำนวนออเดอร์ที่ชำระ แยกตามชั่วโมง</p>
          <HourColumns data={d.hours} />
        </section>
      </div>

      <div className="dash-grid two">
        <section className="card dash-card">
          <h3>เทมเพลตขายดี</h3>
          {d.top_templates.length ? (
            <div className="stack" style={{ gap: 12 }}>
              {d.top_templates.map((x, i) => (
                <BarRow key={x.name} label={<><span className="rank">{i + 1}</span>{x.name}</>} value={x.sold} max={topMax}
                  right={<><b>{num(x.sold)}</b><span className="muted"> ชิ้น · {baht(x.amount)}</span></>} />
              ))}
            </div>
          ) : <p className="muted small">ยังไม่มียอดขายในช่วงนี้</p>}
        </section>
        <section className="card dash-card">
          <h3>หมวดหมู่ขายดี</h3>
          {d.by_category.length ? (
            <div className="stack" style={{ gap: 12 }}>
              {d.by_category.map((x) => (
                <BarRow key={x.name} label={x.name} value={x.sold} max={catMax} color="var(--viz-2)"
                  right={<><b>{num(x.sold)}</b><span className="muted"> ชิ้น · {baht(x.amount)}</span></>} />
              ))}
            </div>
          ) : <p className="muted small">ยังไม่มียอดขายในช่วงนี้</p>}
        </section>
      </div>

      <section className="card dash-card">
        <div className="dash-card-head">
          <h3>คำสั่งซื้อล่าสุด</h3>
          <Link to="/admin/orders" className="btn btn-ghost sm">ดูทั้งหมด</Link>
        </div>
        {d.recent.length ? (
          <ul className="recent">
            <li className="recent-row recent-headrow"><span>ลูกค้า / เทมเพลต</span><span>เวลา</span><span>ยอด</span><span>สถานะ</span></li>
            {d.recent.map((o) => (
              <li className="recent-row" key={o.id}>
                <span className="recent-who"><b>{o.customer}</b><small>{o.template ?? '—'}</small></span>
                <span className="small muted">{new Date(o.created_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                <span className="recent-amt">{baht(o.amount_thb)}</span>
                <span><span className={`badge ${STATUS_TONE[o.status]}`}>{ORDER_STATUS[o.status]}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="muted small">ยังไม่มีคำสั่งซื้อ</p>}
      </section>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { baht } from '../lib/media'

interface Stats {
  users: number; templates: number; projects: number; orders: number; awaiting: number
  today: number; month: number; total: number
  daily: { day: string; amount: number }[]
  top_templates: { name: string; sold: number }[]
  by_plan: { name: string; orders: number; amount: number }[]
}

export default function Dashboard() {
  const [s, setS] = useState<Stats | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    supabase.rpc('admin_stats').then(({ data, error }) => (error ? setErr(error.message) : setS(data as Stats)))
  }, [])
  if (err) return <div className="error">{err}</div>
  if (!s) return <Loading />

  const max = Math.max(1, ...s.daily.map((d) => d.amount))
  return (
    <div className="stack">
      <h1 className="h-icon"><LIcon name="chart" size={40} trigger="loop" delay={3000} />ภาพรวมระบบ</h1>
      {s.awaiting > 0 && <Link to="/admin/orders" className="notice"><LIcon name="mailBell" size={30} trigger="loop" delay={1500} />มีสลิปรอตรวจสอบ {s.awaiting} รายการ — กดเพื่อตรวจ</Link>}
      <div className="grid grid-4">
        <div className="stat p"><LIcon name="coins" size={36} /><span>ยอดขายวันนี้</span><b>{baht(s.today)}</b></div>
        <div className="stat l"><LIcon name="calendar" size={36} /><span>ยอดขายเดือนนี้</span><b>{baht(s.month)}</b></div>
        <div className="stat y"><LIcon name="piggy" size={36} /><span>รายได้รวม</span><b>{baht(s.total)}</b></div>
        <div className="stat g"><LIcon name="users" size={36} /><span>สมาชิกทั้งหมด</span><b>{s.users.toLocaleString()}</b></div>
        <div className="stat l"><LIcon name="mailImage" size={36} /><span>เทมเพลต</span><b>{s.templates}</b></div>
        <div className="stat p"><LIcon name="pencil" size={36} /><span>ผลงานที่ถูกสร้าง</span><b>{s.projects}</b></div>
        <div className="stat g"><LIcon name="cart" size={36} /><span>คำสั่งซื้อ</span><b>{s.orders}</b></div>
        <div className="stat y"><LIcon name="clock" size={36} /><span>รอตรวจสลิป</span><b>{s.awaiting}</b></div>
      </div>
      <div className="card">
        <h3><LIcon name="chart" size={28} />ยอดขาย 14 วันที่ผ่านมา</h3>
        <svg className="chart" viewBox={`0 0 ${s.daily.length * 40} 180`} preserveAspectRatio="none" role="img" aria-label="กราฟยอดขายรายวัน">
          {s.daily.map((d, i) => {
            const h = (d.amount / max) * 140
            return (
              <g key={d.day}>
                <rect x={i * 40 + 8} y={150 - h} width={24} height={Math.max(h, 2)} rx={6} fill="#f07c94" opacity={d.amount ? 1 : .25}>
                  <title>{`${d.day}: ${d.amount} บาท`}</title>
                </rect>
                <text x={i * 40 + 20} y={170} fontSize="10" textAnchor="middle" fill="#a3828a">{d.day.slice(8)}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
        <div className="card"><h3><LIcon name="medal" size={28} />เทมเพลตขายดี</h3>
          {s.top_templates.length ? s.top_templates.map((t) => <div className="row between" key={t.name}><span>{t.name}</span><b>{t.sold}</b></div>) : <p className="muted small">ยังไม่มียอดขาย</p>}
        </div>
        <div className="card"><h3><LIcon name="coins" size={28} />รายได้แยกตามแพ็กเกจ</h3>
          {s.by_plan.length ? s.by_plan.map((p) => <div className="row between" key={p.name}><span>{p.name} ({p.orders})</span><b>{baht(p.amount)}</b></div>) : <p className="muted small">ยังไม่มียอดขาย</p>}
        </div>
      </div>
    </div>
  )
}

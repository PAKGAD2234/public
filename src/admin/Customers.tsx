import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { LIcon } from '../components/Icon'
import { baht } from '../lib/media'

interface Row { id: string; email: string | null; phone: string | null; display_name: string | null; status: string; created_at: string; projects: number; paid: number; spent: number }

export default function Customers() {
  const [rows, setRows] = useState<Row[]>([])
  const [q, setQ] = useState('')

  async function load() {
    const [{ data: profs }, { data: projs }, { data: ords }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('projects').select('user_id'),
      supabase.from('orders').select('user_id, amount_thb, status').eq('status', 'paid'),
    ])
    setRows((profs ?? []).map((p) => ({
      ...p,
      projects: (projs ?? []).filter((x) => x.user_id === p.id).length,
      paid: (ords ?? []).filter((x) => x.user_id === p.id).length,
      spent: (ords ?? []).filter((x) => x.user_id === p.id).reduce((s, x) => s + x.amount_thb, 0),
    })))
  }
  useEffect(() => { load() }, [])

  async function toggle(r: Row) {
    const status = r.status === 'active' ? 'suspended' : 'active'
    if (!confirm(status === 'suspended' ? `ระงับบัญชี ${r.email}?` : `เปิดใช้บัญชี ${r.email} อีกครั้ง?`)) return
    await supabase.from('profiles').update({ status }).eq('id', r.id)
    load()
  }

  const shown = rows.filter((r) => `${r.email} ${r.phone} ${r.display_name}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="stack">
      <div className="row between"><h1 className="h-icon" style={{ margin: 0 }}><LIcon name="users" size={40} />ลูกค้า ({rows.length})</h1>
        <label className="search" style={{ width: 280 }}><LIcon name="search" size={24} /><input className="input" placeholder="ค้นหาอีเมล / ชื่อ" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>ชื่อ</th><th>อีเมล / เบอร์</th><th>สมัครเมื่อ</th><th>ผลงาน</th><th>ซื้อแล้ว</th><th>ยอดรวม</th><th>สถานะ</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id}>
              <td>{r.display_name}</td><td>{r.email}<div className="small muted">{r.phone}</div></td>
              <td>{new Date(r.created_at).toLocaleDateString('th-TH')}</td>
              <td>{r.projects}</td><td>{r.paid}</td><td>{baht(r.spent)}</td>
              <td><button className={`btn sm ${r.status === 'active' ? 'btn-soft' : 'btn-danger'}`} onClick={() => toggle(r)}>{r.status === 'active' ? 'ใช้งาน' : 'ระงับ'}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

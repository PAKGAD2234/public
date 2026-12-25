import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import GiftShare from '../components/GiftShare'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { baht } from '../lib/media'
import { ORDER_STATUS, PROJECT_STATUS, type GiftLink, type Order, type Project } from '../lib/types'

type Row = Project & { template: { name: string } | null }

export default function Account() {
  const { user, signOut } = useAuth()
  const [projects, setProjects] = useState<Row[] | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [links, setLinks] = useState<GiftLink[]>([])
  const [name, setName] = useState('')
  const [openQr, setOpenQr] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    // filter by owner explicitly: RLS lets admins read everyone's rows
    supabase.from('projects').select('*, template:templates(name)').eq('user_id', user.id).order('updated_at', { ascending: false })
      .then(({ data }) => {
        const rows = (data ?? []) as Row[]
        setProjects(rows)
        const ids = rows.map((r) => r.id)
        if (ids.length) supabase.from('gift_links').select('*').in('project_id', ids).then(({ data: l }) => setLinks((l ?? []) as GiftLink[]))
      })
    supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setOrders((data ?? []) as Order[]))
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle().then(({ data }) => setName(data?.display_name ?? ''))
  }, [user])

  async function remove(id: string) {
    if (!confirm('ลบฉบับร่างนี้ใช่ไหม? ลบแล้วกู้คืนไม่ได้')) return
    await supabase.from('projects').delete().eq('id', id)
    setProjects((p) => (p ?? []).filter((x) => x.id !== id))
  }

  async function saveName() {
    if (user) await supabase.from('profiles').update({ display_name: name }).eq('id', user.id)
  }

  if (!projects) return <Loading />

  return (
    <section className="section" style={{ paddingTop: 30 }}>
      <div className="container stack">
        <div className="row between">
          <h1 className="h-icon" style={{ margin: 0 }}><LIcon name="mailOpen" size={44} trigger="loop" delay={3000} />ผลงานของฉัน</h1>
          <Link to="/templates" className="btn"><LIcon name="plus" size={22} target="a" colors="primary:#ffffff,secondary:#ffd0dc" />สร้างของขวัญใหม่</Link>
        </div>

        {projects.length === 0 && <div className="soon"><LIcon name="gift" size={64} trigger="loop" />ยังไม่มีผลงาน ลองเลือกการ์ดแรกกันเลย ♡</div>}
        <div className="grid grid-3">
          {projects.map((p) => {
            const link = links.find((l) => l.project_id === p.id)
            return (
              <div className="card stack" key={p.id}>
                <div className="row between">
                  <b>{p.title || p.template?.name}</b>
                  <span className={`pill ${p.status === 'paid' ? 'green' : p.status === 'draft' ? 'gray' : 'amber'}`}>{PROJECT_STATUS[p.status]}</span>
                </div>
                <span className="small muted">{p.template?.name} · แก้ไขล่าสุด {new Date(p.updated_at).toLocaleDateString('th-TH')}</span>
                <div className="row">
                  {p.status === 'draft' && <Link className="btn sm" to={`/edit/${p.id}`}>แก้ไข</Link>}
                  {p.status === 'draft' && <Link className="btn btn-ghost sm" to={`/checkout/${p.id}`}>ชำระเงิน</Link>}
                  {p.status === 'pending_payment' && <Link className="btn btn-ghost sm" to={`/checkout/${p.id}`}>ดูสถานะ</Link>}
                  {link && <button className="btn sm" onClick={() => setOpenQr(openQr === p.id ? null : p.id)}>ลิงก์ / QR</button>}
                  {p.status === 'draft' && <button className="btn btn-danger sm" onClick={() => remove(p.id)}>ลบ</button>}
                </div>
                {link && openQr === p.id && <GiftShare token={link.token} name={p.title ?? 'gift'} />}
              </div>
            )
          })}
        </div>

        <div className="card stack">
          <h3><LIcon name="file" size={28} />ประวัติคำสั่งซื้อ</h3>
          {orders.length === 0 ? <p className="muted small">ยังไม่มีคำสั่งซื้อ</p> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>วันที่</th><th>ยอด</th><th>สถานะ</th></tr></thead>
              <tbody>{orders.map((o) => (
                <tr key={o.id}><td>{new Date(o.created_at).toLocaleString('th-TH')}</td><td>{baht(o.amount_thb)}</td><td>{ORDER_STATUS[o.status]}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>

        <div className="card stack" style={{ maxWidth: 520 }}>
          <h3><LIcon name="user" size={28} />ข้อมูลบัญชี</h3>
          <span className="small muted">{user?.email ?? user?.phone}</span>
          <label className="field">ชื่อที่แสดง
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
          </label>
          <button className="btn btn-ghost sm" onClick={signOut}>ออกจากระบบ</button>
        </div>
      </div>
    </section>
  )
}

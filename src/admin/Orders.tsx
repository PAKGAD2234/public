import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { LIcon } from '../components/Icon'
import { baht, signPaths } from '../lib/media'
import { ORDER_STATUS, type Order } from '../lib/types'

type Row = Order & { project: { title: string | null; template: { name: string } | null } | null; profile?: { email: string | null; display_name: string | null } }

export default function Orders() {
  const [filter, setFilter] = useState<string>('awaiting_review')
  const [rows, setRows] = useState<Row[]>([])
  const [slip, setSlip] = useState<{ url: string; order: Row } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    let q = supabase.from('orders').select('*, project:projects(title, template:templates(name))').order('created_at', { ascending: false }).limit(200)
    if (filter !== 'all') q = q.eq('status', filter)
    const { data } = await q
    const list = (data ?? []) as Row[]
    const ids = [...new Set(list.map((o) => o.user_id))]
    if (ids.length) {
      const { data: profs } = await supabase.from('profiles').select('id, email, display_name').in('id', ids)
      for (const o of list) o.profile = profs?.find((p) => p.id === o.user_id)
    }
    setRows(list)
  }, [filter])

  useEffect(() => { load() }, [load])

  async function viewSlip(o: Row) {
    if (!o.slip_path) return
    const m = await signPaths([o.slip_path], 'payment-slips')
    setSlip({ url: m[o.slip_path], order: o })
  }

  async function review(o: Row, approve: boolean) {
    const note = approve ? null : prompt('เหตุผลที่ไม่ผ่าน (ลูกค้าจะเห็น)', 'ยอดเงินไม่ตรง / สลิปไม่ชัด')
    if (!approve && note === null) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_review_order', { p_order_id: o.id, p_approve: approve, p_note: note })
    setBusy(false)
    if (error) alert(error.message)
    setSlip(null)
    load()
  }

  return (
    <div className="stack">
      <h1 className="h-icon"><LIcon name="file" size={40} />คำสั่งซื้อ</h1>
      <div className="tabs">
        {['awaiting_review', 'pending', 'paid', 'rejected', 'all'].map((s) => (
          <button key={s} className={`tab ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
            {s === 'all' ? 'ทั้งหมด' : ORDER_STATUS[s as Order['status']]}
          </button>
        ))}
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>วันที่</th><th>ลูกค้า</th><th>ผลงาน</th><th>ยอด</th><th>เลขอ้างอิง</th><th>สถานะ</th><th></th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td>{new Date(o.created_at).toLocaleString('th-TH')}</td>
                <td>{o.profile?.display_name}<div className="small muted">{o.profile?.email}</div></td>
                <td>{o.project?.title}<div className="small muted">{o.project?.template?.name}</div></td>
                <td><b>{baht(o.amount_thb)}</b></td>
                <td className="small">{o.provider === 'omise' ? <span className="pill lav">PromptPay อัตโนมัติ</span> : (o.reference ?? '-')}</td>
                <td><span className={`pill ${o.status === 'paid' ? 'green' : o.status === 'awaiting_review' ? 'amber' : 'gray'}`}>{ORDER_STATUS[o.status]}</span></td>
                <td>{o.slip_path && <button className="btn btn-soft sm" onClick={() => viewSlip(o)}><LIcon name="eye" size={20} target="button" />ดูสลิป</button>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="center muted">ไม่มีรายการ</td></tr>}
          </tbody>
        </table>
      </div>

      {slip && (
        <div className="modal-back" onClick={() => setSlip(null)}>
          <div className="card stack" style={{ maxWidth: 440, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <h3><LIcon name="searchHeart" size={28} />ตรวจสลิป · {baht(slip.order.amount_thb)}</h3>
            <img src={slip.url} alt="สลิป" style={{ maxHeight: '60vh', objectFit: 'contain', borderRadius: 12 }} />
            <p className="small muted">เช็กในแอปธนาคารว่าเงินเข้าจริงและยอดตรง ก่อนกดอนุมัติ</p>
            {slip.order.status === 'awaiting_review' && (
              <div className="row">
                <button className="btn" disabled={busy} onClick={() => review(slip.order, true)}><LIcon name="check" size={22} target="button" colors="primary:#ffffff,secondary:#ffd0dc" />อนุมัติ + สร้างลิงก์ของขวัญ</button>
                <button className="btn btn-danger" disabled={busy} onClick={() => review(slip.order, false)}>ไม่ผ่าน</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

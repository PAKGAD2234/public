import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import GiftShare from '../components/GiftShare'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { MiniCover } from '../components/TemplateCard'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { baht, deleteUnusedImages, sweepOldImages } from '../lib/media'
import { ORDER_STATUS, PROJECT_STATUS, type GiftLink, type Order, type Project, type Template } from '../lib/types'

type Row = Project & { template: Template | null }
type Tab = 'all' | 'paid' | 'draft'

const PROJECT_TONE: Record<Project['status'], string> = { paid: 'green', pending_payment: 'amber', draft: 'gray' }
const ORDER_TONE: Record<Order['status'], string> = { paid: 'green', awaiting_review: 'amber', pending: 'gray', rejected: 'red', refunded: 'lav' }

const thDate = (d: string) => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
const thTime = (d: string) => new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })

/** project thumbnail: the template cover, with the envelope the customer picked */
function Thumb({ p }: { p: Row }) {
  const t = p.template
  if (!t) return <div className="acc-thumb"><LIcon name="gift" size={40} /></div>
  if (t.cover_url && t.layout !== 'envelope') return <div className="acc-thumb"><img src={t.cover_url} alt="" /></div>
  const cfg = t.version?.config
  const tt: Template = cfg ? { ...t, version: { ...t.version!, config: { ...cfg, defaults: { ...cfg.defaults, envelope: p.content?.envelope ?? cfg.defaults?.envelope } } } } : t
  return <div className="acc-thumb"><MiniCover t={tt} /></div>
}

function QrDialog({ row, token, onClose }: { row: Row; token: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="ลิงก์และ QR ของขวัญ" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div>
            <h3>{row.title || row.template?.name}</h3>
            <p className="small muted">ส่งลิงก์หรือ QR นี้ให้ผู้รับ เปิดได้ทันทีไม่ต้องสมัคร</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="ปิด">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <GiftShare token={token} name={row.title ?? 'gift'} />
      </div>
    </div>
  )
}

export default function Account() {
  const { user, signOut } = useAuth()
  const [projects, setProjects] = useState<Row[] | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [links, setLinks] = useState<GiftLink[]>([])
  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState('')
  const [tab, setTab] = useState<Tab>('all')
  const [qrFor, setQrFor] = useState<string | null>(null)
  const closeQr = useCallback(() => setQrFor(null), [])

  useEffect(() => {
    if (!user) return
    // filter by owner explicitly: RLS lets admins read everyone's rows
    supabase.from('projects')
      .select('*, template:templates(*, version:template_versions!templates_current_version_fk(id, version, config))')
      .eq('user_id', user.id).order('updated_at', { ascending: false })
      .then(({ data }) => {
        const rows = (data ?? []) as Row[]
        setProjects(rows)
        const ids = rows.map((r) => r.id)
        if (ids.length) supabase.from('gift_links').select('*').in('project_id', ids).then(({ data: l }) => setLinks((l ?? []) as GiftLink[]))
      })
    supabase.from('orders').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setOrders((data ?? []) as Order[]))
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle().then(({ data }) => { setName(data?.display_name ?? ''); setSavedName(data?.display_name ?? '') })
    sweepOldImages(user.id).catch(() => {})
  }, [user])

  const counts = useMemo(() => {
    const ps = projects ?? []
    return { all: ps.length, paid: ps.filter((p) => p.status === 'paid').length, draft: ps.filter((p) => p.status !== 'paid').length }
  }, [projects])
  const shown = (projects ?? []).filter((p) => tab === 'all' || (tab === 'paid' ? p.status === 'paid' : p.status !== 'paid'))
  const qrRow = projects?.find((p) => p.id === qrFor)
  const qrLink = links.find((l) => l.project_id === qrFor)
  const spent = orders.filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.amount_thb), 0)

  async function remove(id: string) {
    if (!confirm('ลบฉบับร่างนี้ใช่ไหม? ลบแล้วกู้คืนไม่ได้')) return
    const files = (projects?.find((p) => p.id === id)?.content.images ?? []).flatMap((i) => i.path ?? [])
    const { data, error } = await supabase.from('projects').delete().eq('id', id).select('id')
    if (error || !data?.length) { alert('ลบไม่สำเร็จ ลองใหม่อีกครั้งนะ'); return }
    setProjects((p) => (p ?? []).filter((x) => x.id !== id))
    if (user) deleteUnusedImages(user.id, files).catch(() => {})
  }

  async function saveName() {
    if (!user || name === savedName) return
    await supabase.from('profiles').update({ display_name: name }).eq('id', user.id)
    setSavedName(name)
  }

  if (!projects) return <Loading />

  const initial = (name || user?.email || '?').trim().charAt(0).toUpperCase()

  return (
    <section className="section acc" style={{ paddingTop: 26 }}>
      <div className="container stack" style={{ gap: 22 }}>
        <header className="acc-head">
          <div>
            <h1 className="h-icon"><LIcon name="mailOpen" size={40} trigger="loop" delay={3000} />ผลงานของฉัน</h1>
            <p className="muted">การ์ดที่สร้างไว้ทั้งหมด กดดูลิงก์ / QR เพื่อส่งให้คนพิเศษได้เลย</p>
          </div>
          <Link to="/templates" className="btn"><LIcon name="plus" size={22} target="a" colors="primary:#ffffff,secondary:#ffd0dc" />สร้างของขวัญใหม่</Link>
        </header>

        <div className="acc-stats">
          <div><span className="acc-stat-ic pink"><LIcon name="gift" size={26} /></span><b>{counts.all}</b><span>ผลงานทั้งหมด</span></div>
          <div><span className="acc-stat-ic mint"><LIcon name="mail" size={26} /></span><b>{counts.paid}</b><span>พร้อมส่ง</span></div>
          <div><span className="acc-stat-ic butter"><LIcon name="pencil" size={26} /></span><b>{counts.draft}</b><span>ฉบับร่าง / รอตรวจ</span></div>
          <div><span className="acc-stat-ic lav"><LIcon name="coins" size={26} /></span><b>{baht(spent)}</b><span>ยอดที่ชำระแล้ว</span></div>
        </div>

        <div className="seg" role="tablist">
          {([['all', 'ทั้งหมด'], ['paid', 'พร้อมส่ง'], ['draft', 'ฉบับร่าง']] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {label}<span>{counts[k]}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="acc-empty">
            <LIcon name="gift" size={72} trigger="loop" />
            <b>{counts.all === 0 ? 'ยังไม่มีผลงาน' : 'ไม่มีผลงานในหมวดนี้'}</b>
            <span className="muted small">เลือกการ์ดที่ชอบ ใส่รูปกับข้อความ แล้วส่งให้คนพิเศษได้เลย</span>
            <Link to="/templates" className="btn sm">เลือกการ์ด</Link>
          </div>
        ) : (
          <div className="acc-grid">
            {shown.map((p) => {
              const link = links.find((l) => l.project_id === p.id)
              return (
                <article className="acc-card" key={p.id}>
                  <Thumb p={p} />
                  <div className="acc-card-body">
                    <div className="acc-card-top">
                      <span className={`badge ${PROJECT_TONE[p.status]}`}>{PROJECT_STATUS[p.status]}</span>
                      <span className="small muted">{thDate(p.updated_at)}</span>
                    </div>
                    <h3 title={p.title || ''}>{p.title || p.template?.name}</h3>
                    <span className="small muted acc-tpl">{p.template?.name}</span>
                    <div className="acc-actions">
                      {link && (
                        <button className="btn sm" onClick={() => setQrFor(p.id)}>
                          <LIcon name="qr" size={20} target="button" colors="primary:#ffffff,secondary:#ffd0dc" />ลิงก์ / QR
                        </button>
                      )}
                      {p.status === 'draft' && <Link className="btn sm" to={`/edit/${p.id}`}><LIcon name="pencil" size={20} target="a" colors="primary:#ffffff,secondary:#ffd0dc" />แก้ไข</Link>}
                      {p.status === 'draft' && <Link className="btn btn-ghost sm" to={`/checkout/${p.id}`}>ชำระเงิน</Link>}
                      {p.status === 'pending_payment' && <Link className="btn btn-ghost sm" to={`/checkout/${p.id}`}>ดูสถานะ</Link>}
                      {p.status === 'draft' && (
                        <button className="icon-btn danger" onClick={() => remove(p.id)} aria-label="ลบฉบับร่าง" title="ลบฉบับร่าง">
                          <LIcon name="trash" size={22} target="button" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        <div className="acc-bottom">
          <div className="card acc-orders">
            <h3><LIcon name="file" size={28} />ประวัติคำสั่งซื้อ</h3>
            {orders.length === 0 ? <p className="muted small">ยังไม่มีคำสั่งซื้อ</p> : (
              <ul className="order-list">
                <li className="order-row order-headrow"><span>วันที่</span><span>ยอด</span><span>สถานะ</span></li>
                {orders.map((o) => (
                  <li className="order-row" key={o.id}>
                    <span className="order-date"><b>{thDate(o.created_at)}</b><small>{thTime(o.created_at)} น.</small></span>
                    <span className="order-amt">{baht(o.amount_thb)}</span>
                    <span><span className={`badge ${ORDER_TONE[o.status]}`}>{ORDER_STATUS[o.status]}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card acc-profile">
            <div className="acc-avatar" style={{ '--h': (initial.charCodeAt(0) * 37) % 360 } as CSSProperties}>{initial}</div>
            <div className="acc-who">
              <b>{savedName || 'บัญชีของฉัน'}</b>
              <span className="small muted">{user?.email ?? user?.phone}</span>
            </div>
            <label className="field">ชื่อที่แสดง
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
            </label>
            {name !== savedName && <span className="small muted">กด Enter หรือคลิกที่อื่นเพื่อบันทึก</span>}
            <button className="btn btn-ghost sm" onClick={signOut}><LIcon name="exit" size={20} target="button" />ออกจากระบบ</button>
          </div>
        </div>
      </div>

      {qrRow && qrLink && <QrDialog row={qrRow} token={qrLink.token} onClose={closeQr} />}
    </section>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import Effects from '../components/Effects'
import GiftShare from '../components/GiftShare'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { errMsg, fetchSetting } from '../lib/data'
import { baht, compressImage } from '../lib/media'
import { maskPromptPayId, normalizePromptPayId, promptPayPayload } from '../lib/promptpay'
import { ORDER_STATUS, type GiftLink, type Order, type Project } from '../lib/types'

interface PaymentSetting { promptpay_id?: string; qr_image_url?: string; account_display?: string; note?: string }

/** PromptPay QR with the exact amount (falls back to the uploaded K SHOP image). */
function PaymentQr({ pay, amount }: { pay: PaymentSetting | null; amount: number }) {
  const ppId = pay?.promptpay_id && normalizePromptPayId(pay.promptpay_id)
  const payload = useMemo(() => (ppId ? promptPayPayload(ppId, amount) : ''), [ppId, amount])
  const [img, setImg] = useState('')
  useEffect(() => {
    if (!payload) return
    QRCode.toDataURL(payload, { width: 560, margin: 2, errorCorrectionLevel: 'M' }).then(setImg)
  }, [payload])

  return (
    <div className="qr-box">
      <span className="pill"><LIcon name="qr" size={22} />Payment QR — สแกนจ่ายด้วยแอปธนาคารใดก็ได้</span>
      {ppId ? (
        <>
          <div className="pp-head">PromptPay · พร้อมเพย์</div>
          {img && <img src={img} alt={`QR พร้อมเพย์ ยอด ${amount} บาท`} />}
          <b style={{ fontSize: '1.15rem' }}>ยอด {baht(amount)}</b>
          <span className="small muted">ยอดเงินใส่ไว้ใน QR แล้ว ไม่ต้องพิมพ์เอง</span>
        </>
      ) : pay?.qr_image_url ? (
        <>
          <img src={pay.qr_image_url} alt="QR ชำระเงิน" />
          <span className="small muted">โอนยอด <b>{baht(amount)}</b> ให้ตรงเพื่อให้ตรวจสอบเร็วขึ้น</span>
        </>
      ) : <p className="muted small center">ร้านยังไม่ได้ตั้งค่า QR ชำระเงิน</p>}
      {pay?.account_display && <b>ชื่อบัญชี: {pay.account_display}</b>}
      {ppId && <span className="small muted">พร้อมเพย์ {maskPromptPayId(ppId)}</span>}
    </div>
  )
}

export default function Checkout() {
  const { projectId } = useParams()
  const { user } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [link, setLink] = useState<GiftLink | null>(null)
  const [pay, setPay] = useState<PaymentSetting | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    if (!projectId) return
    const { data: p } = await supabase.from('projects').select('*').eq('id', projectId).maybeSingle()
    setProject(p as Project)
    const { data: l } = await supabase.from('gift_links').select('*').eq('project_id', projectId).maybeSingle()
    setLink(l as GiftLink | null)
    if (!l) {
      const { data: o, error } = await supabase.rpc('create_order', { p_project_id: projectId })
      if (error) setErr(errMsg(error)); else setOrder(o as Order)
    }
  }, [projectId])

  useEffect(() => { load(); fetchSetting<PaymentSetting>('payment').then(setPay) }, [load])

  // while the owner checks the slip: look every 5 s, pop up the gift as soon as it is approved
  useEffect(() => {
    if (order?.status !== 'awaiting_review') return
    const t = setInterval(async () => {
      const { data: l } = await supabase.from('gift_links').select('id').eq('project_id', order.project_id).maybeSingle()
      if (l) setCelebrate(true)
      load()
    }, 5000)
    return () => clearInterval(t)
  }, [order?.status, order?.project_id, load])

  async function submit() {
    if (!file || !order || !user) return
    setBusy(true); setErr('')
    try {
      const blob = await compressImage(file, 1800, 0.9, 'image/jpeg')
      const path = `${user.id}/${order.id}-${Date.now()}.jpg`
      const up = await supabase.storage.from('payment-slips').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const { data, error } = await supabase.rpc('submit_slip', { p_order_id: order.id, p_slip_path: path, p_reference: ref || null })
      if (error) throw error
      setOrder(data as Order)
      // ping the owner on Telegram; the admin page still lists the order if this fails
      supabase.functions.invoke('telegram', { body: { action: 'notify', order_id: order.id } }).catch(() => {})
    } catch (e) { setErr(errMsg(e)) }
    setBusy(false)
  }

  if (!project) return <Loading />

  if (link) {
    const share = <GiftShare token={link.token} name={project.title ?? 'gift'} />
    return (
      <section className="section">
        <div className="container stack" style={{ maxWidth: 560 }}>
          <div className="center"><LIcon name="confetti" size={84} trigger="loop" /><h1>ของขวัญพร้อมส่งแล้ว!</h1>
            <p className="muted">ส่งลิงก์หรือ QR นี้ให้คนพิเศษของคุณได้เลย ผู้รับไม่ต้องสมัครสมาชิก</p></div>
          {!celebrate && share}
          {link.expires_at && <p className="small muted center">ลิงก์ใช้ได้ถึง {new Date(link.expires_at).toLocaleDateString('th-TH', { dateStyle: 'long' })} · เปิดดูแล้ว {link.views} ครั้ง</p>}
          <Link to="/account" className="btn btn-ghost">ไปที่ผลงานของฉัน</Link>
        </div>

        {celebrate && (
          <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) setCelebrate(false) }}>
            <Effects effect="confetti" count={36} />
            <div className="paid-pop stack">
              <div className="center">
                <div className="paid-pop-ic"><LIcon name="mailOpen" size={84} trigger="loop" /></div>
                <h2 style={{ margin: '4px 0' }}>ชำระเงินสำเร็จ!</h2>
                <p className="muted small" style={{ margin: 0 }}>ของขวัญปลดล็อกแล้ว เลือกลาย QR ที่ชอบ แล้วส่งให้คนพิเศษได้เลย ♡</p>
              </div>
              {share}
              <button className="btn btn-ghost" onClick={() => setCelebrate(false)}>ปิด</button>
            </div>
          </div>
        )}
      </section>
    )
  }

  const awaitingSlip = order && (order.status === 'pending' || order.status === 'rejected')

  return (
    <section className="section">
      <div className="container stack" style={{ maxWidth: 560 }}>
        <div className="row between">
          <Link to={`/edit/${project.id}`} className="btn btn-ghost sm"><LIcon name="left" size={20} target="a" />กลับไปแก้ไข</Link>
          {order && <span className="pill amber">{ORDER_STATUS[order.status]}</span>}
        </div>
        <div className="card stack">
          <h2 className="h-icon"><LIcon name="coins" size={36} />ชำระเงิน</h2>
          <div className="row between"><span className="muted">ผลงาน</span><b>{project.title || 'ของขวัญของฉัน'}</b></div>
          {order && <div className="row between"><span className="muted">ยอดที่ต้องชำระ</span><span className="price" style={{ fontSize: '1.2rem' }}>{baht(order.amount_thb)}</span></div>}

          {awaitingSlip && (
            <>
              {order.status === 'rejected' && <div className="error">สลิปยังไม่ผ่านการตรวจสอบ{order.note ? `: ${order.note}` : ''} กรุณาแนบใหม่อีกครั้ง</div>}
              <PaymentQr pay={pay} amount={order.amount_thb} />
              <ol className="small muted pay-steps">
                <li>สแกน QR ด้านบนด้วยแอปธนาคาร แล้วกดยืนยันการโอน</li>
                <li>บันทึกหรือแคปหน้าจอสลิป แล้วแนบด้านล่าง</li>
                <li>ร้านตรวจแล้วกดอนุมัติ ของขวัญจะเด้งขึ้นมาที่หน้านี้เอง</li>
              </ol>
              {pay?.note && <p className="small muted">{pay.note}</p>}
              <label className="field">แนบสลิปการโอน
                <input className="input" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <label className="field">เลขที่รายการ (ถ้ามี)
                <input className="input" value={ref} maxLength={40} onChange={(e) => setRef(e.target.value)} placeholder="ดูได้ในสลิป" />
              </label>
              <button className="btn" disabled={!file || busy} onClick={submit}>{busy ? 'กำลังส่ง…' : 'ส่งสลิปยืนยันการชำระเงิน'}</button>
            </>
          )}

          {order?.status === 'awaiting_review' && (
            <div className="notice center stack" style={{ gap: 6 }}>
              <div><LIcon name="clock" size={56} trigger="loop" /></div>
              <b>ได้รับสลิปแล้ว ร้านกำลังตรวจสอบ</b>
              <span className="paid-wait">รอสักครู่นะ ของขวัญจะเด้งขึ้นมาเองเมื่ออนุมัติ<span>.</span><span>.</span><span>.</span></span>
              <span className="small muted">ปิดหน้านี้ได้ แล้วกลับมาดูที่ "ผลงานของฉัน" ได้ตลอด</span>
            </div>
          )}
          {err && <div className="error">{err}</div>}
        </div>
      </div>
    </section>
  )
}

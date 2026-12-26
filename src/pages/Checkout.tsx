import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { ContactButtons, type Shop } from '../components/Contact'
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

interface PaymentSetting { promptpay_id?: string; qr_image_url?: string; account_display?: string; note?: string; bank_name?: string; bank_account?: string }

function CopyBtn({ text, label = 'คัดลอก' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className={`copy-btn${ok ? ' ok' : ''}`} onClick={async () => {
      try { await navigator.clipboard.writeText(text) } catch { /* old browsers: user can still long-press */ }
      setOk(true); setTimeout(() => setOk(false), 1600)
    }}>
      <LIcon name={ok ? 'check' : 'link'} size={18} target="button" />{ok ? 'คัดลอกแล้ว' : label}
    </button>
  )
}

/** PromptPay QR with the exact amount (falls back to the uploaded K SHOP image). */
function PaymentQr({ pay, amount }: { pay: PaymentSetting | null; amount: number }) {
  const ppId = pay?.promptpay_id && normalizePromptPayId(pay.promptpay_id)
  const payload = useMemo(() => (ppId ? promptPayPayload(ppId, amount) : ''), [ppId, amount])
  const [img, setImg] = useState('')
  useEffect(() => {
    if (!payload) return
    QRCode.toDataURL(payload, { width: 640, margin: 2, errorCorrectionLevel: 'M' }).then(setImg)
  }, [payload])
  const src = ppId ? img : pay?.qr_image_url

  return (
    <div className="pay-card">
      <div className="pay-card-head">
        <span className="pp-logo">PromptPay</span>
        <span>สแกนจ่ายได้ทุกธนาคาร</span>
      </div>
      <div className="pay-card-body">
        {src ? <img className="pay-qr" src={src} alt={`QR ชำระเงิน ยอด ${amount} บาท`} /> : <p className="muted small center">ร้านยังไม่ได้ตั้งค่า QR ชำระเงิน</p>}
        <div className="pay-amount"><small>ยอดชำระ</small><b>{baht(amount)}</b></div>
        {ppId && <span className="small muted">ยอดเงินใส่ไว้ใน QR แล้ว ไม่ต้องพิมพ์เอง</span>}
        {(pay?.account_display || ppId) && (
          <div className="pay-to">
            {pay?.account_display && <b>{pay.account_display}</b>}
            {ppId && <span className="small muted">พร้อมเพย์ {maskPromptPayId(ppId)}</span>}
          </div>
        )}
        {src && <a className="btn btn-ghost sm" href={src} download="thuengthoe-payment-qr.png">บันทึกรูป QR ไว้สแกนในแอป</a>}
      </div>
    </div>
  )
}

function BankCard({ pay, amount }: { pay: PaymentSetting; amount: number }) {
  if (!pay.bank_account) return null
  const digits = pay.bank_account.replace(/\D/g, '')
  const kbank = /กสิกร|kbank|kasikorn/i.test(pay.bank_name ?? '')
  return (
    <div className="bank-card">
      <div className="bank-top">
        <span className={`bank-logo${kbank ? ' kbank' : ''}`}>{kbank ? 'K' : 'B'}</span>
        <div className="bank-name"><b>{pay.bank_name || 'โอนผ่านบัญชีธนาคาร'}</b>{pay.account_display && <span className="small muted">{pay.account_display}</span>}</div>
      </div>
      <div className="bank-row">
        <div><small>เลขบัญชี</small><b className="bank-no">{pay.bank_account}</b></div>
        <CopyBtn text={digits} />
      </div>
      <div className="bank-row">
        <div><small>ยอดโอน</small><b>{baht(amount)}</b></div>
        <CopyBtn text={String(amount)} />
      </div>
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
  const [shop, setShop] = useState<Shop | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const slipUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file])
  useEffect(() => () => { if (slipUrl) URL.revokeObjectURL(slipUrl) }, [slipUrl])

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

  useEffect(() => { load(); fetchSetting<PaymentSetting>('payment').then(setPay); fetchSetting<Shop>('shop').then(setShop) }, [load])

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
      const blob = await compressImage(file, 1600, 0.8, 'image/jpeg')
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
  const step = order?.status === 'awaiting_review' ? 3 : file ? 2 : 1

  return (
    <section className="section checkout">
      <div className="container stack" style={{ maxWidth: 560, gap: 14 }}>
        <div className="row between">
          <Link to={`/edit/${project.id}`} className="btn btn-ghost sm"><LIcon name="left" size={20} target="a" />กลับไปแก้ไข</Link>
          {order && <span className={`badge ${order.status === 'rejected' ? 'red' : order.status === 'awaiting_review' ? 'amber' : 'gray'}`}>{ORDER_STATUS[order.status]}</span>}
        </div>

        <div className="card co-summary">
          <h2 className="h-icon"><LIcon name="coins" size={34} />ชำระเงิน</h2>
          <div className="co-line"><span className="muted">ผลงาน</span><b>{project.title || 'ของขวัญของฉัน'}</b></div>
          {order && <div className="co-line"><span className="muted">ยอดที่ต้องชำระ</span><span className="co-total">{baht(order.amount_thb)}</span></div>}
          <ol className="co-steps">
            {['สแกน / โอนเงิน', 'แนบสลิป', 'รับของขวัญ'].map((label, i) => (
              <li key={label} className={step > i + 1 ? 'done' : step === i + 1 ? 'on' : ''}><span>{i + 1}</span>{label}</li>
            ))}
          </ol>
        </div>

        {awaitingSlip && (
          <>
            {order.status === 'rejected' && <div className="error">สลิปยังไม่ผ่านการตรวจสอบ{order.note ? `: ${order.note}` : ''} กรุณาแนบใหม่อีกครั้ง</div>}
            <div className="card co-pay">
              <h3 className="co-h"><span>1</span>สแกน QR หรือโอนเข้าบัญชี</h3>
              <PaymentQr pay={pay} amount={order.amount_thb} />
              {pay?.bank_account && <div className="co-or"><span>หรือโอนผ่านเลขบัญชี</span></div>}
              {pay && <BankCard pay={pay} amount={order.amount_thb} />}
              {pay?.note && <p className="small muted" style={{ margin: 0 }}>{pay.note}</p>}
            </div>

            <div className="card co-pay">
              <h3 className="co-h"><span>2</span>แนบสลิปการโอน</h3>
              <label className={`slip-drop${file ? ' has' : ''}`}>
                {slipUrl ? <img src={slipUrl} alt="สลิปที่เลือก" /> : <LIcon name="image" size={48} />}
                <b>{file ? 'เปลี่ยนรูปสลิป' : 'แตะเพื่อเลือกรูปสลิป'}</b>
                <span className="small muted">{file ? file.name : 'บันทึกหรือแคปหน้าจอสลิปจากแอปธนาคาร'}</span>
                <input type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <label className="field">เลขที่รายการ (ถ้ามี)
                <input className="input" value={ref} maxLength={40} onChange={(e) => setRef(e.target.value)} placeholder="ดูได้ในสลิป" />
              </label>
              <button className="btn lg co-submit" disabled={!file || busy} onClick={submit}>{busy ? 'กำลังส่ง…' : 'ส่งสลิปยืนยันการชำระเงิน'}</button>
              <p className="small muted center" style={{ margin: 0 }}>ร้านตรวจสลิปเสร็จแล้ว ลิงก์ของขวัญจะขึ้นที่หน้านี้เอง{shop?.review_time && ` ปกติใช้เวลา${shop.review_time}`}</p>
            </div>
          </>
        )}

        {order?.status === 'awaiting_review' && (
          <div className="card co-wait">
            <LIcon name="clock" size={64} trigger="loop" />
            <b>ได้รับสลิปแล้ว ร้านกำลังตรวจสอบ</b>
            <span className="paid-wait">รอสักครู่นะ ของขวัญจะเด้งขึ้นมาเองเมื่ออนุมัติ<span>.</span><span>.</span><span>.</span></span>
            <span className="small muted">ปิดหน้านี้ได้เลย แล้วกลับมาดูที่ "ผลงานของฉัน" ได้ตลอด</span>
            {shop?.review_time && <span className="small">ปกติใช้เวลา{shop.review_time}</span>}
            <Link to="/account" className="btn btn-ghost sm">ไปที่ผลงานของฉัน</Link>
            <ContactButtons shop={shop} />
          </div>
        )}
        {err && <div className="error">{err}</div>}
      </div>
    </section>
  )
}

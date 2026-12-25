import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { errMsg, fetchCategories, fetchPlans, fetchSetting } from '../lib/data'
import { uploadTemplateAsset } from '../lib/media'
import { maskPromptPayId, normalizePromptPayId } from '../lib/promptpay'
import type { Category, Plan } from '../lib/types'
import { CATEGORY_ICON_CHOICES, CatIcon, LIcon } from '../components/Icon'

export default function Settings() {
  return (
    <div className="stack">
      <h1 className="h-icon"><LIcon name="wrench" size={40} />ตั้งค่า</h1>
      <PaymentSettings />
      <TelegramSettings />
      <PlansEditor />
      <CategoriesEditor />
      <ShopSettings />
    </div>
  )
}

function PaymentSettings() {
  const [v, setV] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  useEffect(() => { fetchSetting('payment').then((x) => setV(x ?? {})) }, [])
  async function save(next = v) {
    if (next.promptpay_id && !normalizePromptPayId(next.promptpay_id)) { setMsg('เลขพร้อมเพย์ไม่ถูกต้อง'); return }
    if (next.promptpay_id) next = { ...next, promptpay_id: normalizePromptPayId(next.promptpay_id)! }
    const { error } = await supabase.from('settings').upsert({ key: 'payment', value: next, updated_at: new Date().toISOString() })
    setMsg(error ? errMsg(error) : 'บันทึกแล้ว')
  }
  async function uploadQr(f?: File) {
    if (!f) return
    try { const url = await uploadTemplateAsset('payment', f); const next = { ...v, qr_image_url: url }; setV(next); save(next) }
    catch (e) { setMsg(errMsg(e)) }
  }
  return (
    <div className="card stack">
      <h3><LIcon name="coins" size={30} />การชำระเงิน</h3>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <label className="dropzone" style={{ width: 220 }}>
          {v.qr_image_url ? <img src={v.qr_image_url} alt="" /> : <LIcon name="qr" size={44} />}
          <span className="small">อัปโหลดรูป QR จากแอป K SHOP</span>
          <input type="file" accept="image/*" hidden onChange={(e) => uploadQr(e.target.files?.[0])} />
        </label>
        <div className="stack" style={{ flex: 1, minWidth: 240 }}>
          <label className="field">เลขพร้อมเพย์ (เบอร์มือถือ หรือเลขบัตรประชาชน)
            <input className="input" inputMode="numeric" placeholder="เช่น 0812345678" value={v.promptpay_id ?? ''} onChange={(e) => setV({ ...v, promptpay_id: e.target.value })} />
            <span className="small muted">{!v.promptpay_id ? 'ใส่แล้วลูกค้าจะได้ QR ที่มียอดเงินในตัว (แนะนำ) · ถ้าเว้นว่างจะใช้รูป QR K SHOP แทน'
              : normalizePromptPayId(v.promptpay_id) ? `ถูกต้อง · ลูกค้าจะเห็น ${maskPromptPayId(v.promptpay_id)}` : 'ต้องเป็นเบอร์ 10 หลัก หรือเลขบัตร 13 หลัก'}</span>
          </label>
          <label className="field">ชื่อบัญชีที่แสดงใต้ QR (ให้ตรงกับชื่อในแอปธนาคาร)<input className="input" value={v.account_display ?? ''} onChange={(e) => setV({ ...v, account_display: e.target.value })} /></label>
          <div className="row" style={{ gap: 10 }}>
            <label className="field" style={{ flex: 1, minWidth: 160 }}>ธนาคาร (โอนผ่านเลขบัญชี)<input className="input" placeholder="เช่น ธนาคารกสิกรไทย" value={v.bank_name ?? ''} onChange={(e) => setV({ ...v, bank_name: e.target.value })} /></label>
            <label className="field" style={{ flex: 1, minWidth: 160 }}>เลขบัญชี<input className="input" inputMode="numeric" placeholder="เช่น 123-4-56789-0" value={v.bank_account ?? ''} onChange={(e) => setV({ ...v, bank_account: e.target.value })} /></label>
          </div>
          <label className="field">ข้อความแนะนำ<textarea className="input" style={{ minHeight: 70 }} value={v.note ?? ''} onChange={(e) => setV({ ...v, note: e.target.value })} /></label>
          <button className="btn sm" onClick={() => save()}>บันทึก</button>
          {msg && <span className="small muted">{msg}</span>}
        </div>
      </div>
    </div>
  )
}

function PlansEditor() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [msg, setMsg] = useState('')
  useEffect(() => { fetchPlans().then(setPlans) }, [])
  const upd = (i: number, k: keyof Plan, val: unknown) => setPlans(plans.map((p, j) => (j === i ? { ...p, [k]: val } : p)))
  async function saveAll() {
    for (const p of plans) {
      const { id, ...rest } = p
      const { error } = await supabase.from('plans').update(rest).eq('id', id)
      if (error) return setMsg(errMsg(error))
    }
    setMsg('บันทึกราคาแล้ว (ลูกค้าเห็นราคาใหม่ทันที คำสั่งซื้อเดิมไม่เปลี่ยน)')
  }
  async function addPlan() {
    const { data } = await supabase.from('plans').insert({ code: `plan-${Date.now().toString(36)}`, name: 'แพ็กเกจใหม่', price_thb: 99, is_active: false, sort_order: plans.length + 1 }).select().single()
    if (data) setPlans([...plans, data as Plan])
  }
  return (
    <div className="card stack">
      <div className="row between"><h3><LIcon name="coupon" size={30} />แพ็กเกจและราคา</h3><button className="btn btn-soft sm" onClick={addPlan}><LIcon name="plus" size={20} target="button" />เพิ่มแพ็กเกจ</button></div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>ชื่อ</th><th>ราคา</th><th>รูปสูงสุด</th><th>หน้าสูงสุด</th><th>เพลง</th><th>รหัสลับ</th><th>อายุลิงก์ (วัน)</th><th>จุดเด่น (บรรทัดละข้อ)</th><th>เปิด</th></tr></thead>
        <tbody>{plans.map((p, i) => (
          <tr key={p.id}>
            <td><input className="input" style={{ width: 120 }} value={p.name} onChange={(e) => upd(i, 'name', e.target.value)} /></td>
            <td><input className="input" style={{ width: 80 }} type="number" min={0} value={p.price_thb} onChange={(e) => upd(i, 'price_thb', Number(e.target.value))} /></td>
            <td><input className="input" style={{ width: 70 }} type="number" min={0} value={p.max_images} onChange={(e) => upd(i, 'max_images', Number(e.target.value))} /></td>
            <td><input className="input" style={{ width: 70 }} type="number" min={1} value={p.max_pages} onChange={(e) => upd(i, 'max_pages', Number(e.target.value))} /></td>
            <td><input type="checkbox" checked={p.allow_music} onChange={(e) => upd(i, 'allow_music', e.target.checked)} /></td>
            <td><input type="checkbox" checked={p.allow_secret_code} onChange={(e) => upd(i, 'allow_secret_code', e.target.checked)} /></td>
            <td><input className="input" style={{ width: 80 }} type="number" min={1} value={p.link_days} onChange={(e) => upd(i, 'link_days', Number(e.target.value))} /></td>
            <td><textarea className="input" style={{ minWidth: 220, minHeight: 80, fontSize: 12 }} value={p.features.join('\n')} onChange={(e) => upd(i, 'features', e.target.value.split('\n').filter(Boolean))} /></td>
            <td><button className={`switch ${p.is_active ? 'on' : ''}`} onClick={() => upd(i, 'is_active', !p.is_active)} /></td>
          </tr>
        ))}</tbody>
      </table></div>
      <div className="row"><button className="btn sm" onClick={saveAll}>บันทึกทั้งหมด</button>{msg && <span className="small muted">{msg}</span>}</div>
    </div>
  )
}

function CategoriesEditor() {
  const [cats, setCats] = useState<Category[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const load = () => fetchCategories().then(setCats)
  useEffect(() => { load() }, [])
  async function add() {
    const name = prompt('ชื่อหมวดหมู่ (ไทย)')
    if (!name) return
    await supabase.from('categories').insert({ name_th: name, icon: CATEGORY_ICON_CHOICES[0].key, slug: `c-${Date.now().toString(36)}`, sort_order: cats.length + 1 })
    load()
  }
  async function save(c: Category) { await supabase.from('categories').update({ name_th: c.name_th, icon: c.icon, is_active: c.is_active, sort_order: c.sort_order }).eq('id', c.id) }
  async function remove(c: Category) {
    if (!confirm(`ลบหมวด "${c.name_th}"? เทมเพลตในหมวดนี้จะไม่มีหมวด`)) return
    await supabase.from('categories').delete().eq('id', c.id); load()
  }
  const upd = (i: number, k: keyof Category, v: unknown) => setCats(cats.map((c, j) => (j === i ? { ...c, [k]: v } : c)))
  const choose = (i: number, icon: string) => { const n = { ...cats[i], icon }; upd(i, 'icon', icon); save(n); setPick(null) }
  return (
    <div className="card stack">
      <div className="row between"><h3><LIcon name="folder" size={30} />หมวดหมู่</h3><button className="btn btn-soft sm" onClick={add}><LIcon name="plus" size={20} target="button" />เพิ่มหมวด</button></div>
      <p className="small muted" style={{ margin: 0 }}>กดที่ไอคอนเพื่อเปลี่ยน · ไอคอนจาก Lordicon จะขยับเมื่อลูกค้าชี้</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>{cats.map((c, i) => (
        <div key={c.id} className="stack" style={{ gap: 6 }}>
          <div className="cat-row">
            <button className="bubble" title="เปลี่ยนไอคอน" onClick={() => setPick(pick === c.id ? null : c.id)}><CatIcon icon={c.icon} size={32} target=".bubble" /></button>
            <input className="input" style={{ flex: 1 }} value={c.name_th} onChange={(e) => upd(i, 'name_th', e.target.value)} onBlur={() => save(cats[i])} />
            <button className={`switch ${c.is_active ? 'on' : ''}`} onClick={() => { const n = { ...c, is_active: !c.is_active }; upd(i, 'is_active', n.is_active); save(n) }} />
            <button className="btn btn-danger sm" onClick={() => remove(c)} aria-label="ลบ"><LIcon name="trash" size={18} target="button" /></button>
          </div>
          {pick === c.id && (
            <div className="icon-pick">
              {CATEGORY_ICON_CHOICES.map((o) => (
                <button key={o.key} className={c.icon === o.key ? 'on' : ''} onClick={() => choose(i, o.key)}><CatIcon icon={o.key} size={34} target="button" />{o.label}</button>
              ))}
            </div>
          )}
        </div>
      ))}</div>
    </div>
  )
}

function ShopSettings() {
  const [v, setV] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  useEffect(() => { fetchSetting('shop').then((x) => setV(x ?? {})) }, [])
  async function save() {
    const { error } = await supabase.from('settings').upsert({ key: 'shop', value: v, updated_at: new Date().toISOString() })
    setMsg(error ? errMsg(error) : 'บันทึกแล้ว')
  }
  return (
    <div className="card stack" style={{ maxWidth: 620 }}>
      <h3><LIcon name="signboard" size={30} />ข้อมูลร้าน & ช่องทางติดต่อ</h3>
      {([['name', 'ชื่อร้าน (ไทย)'], ['name_en', 'ชื่อร้าน (อังกฤษ)'], ['tagline', 'Tagline'], ['line', 'LINE ร้าน (ลิงก์ หรือ ID เช่น @thuengthoe)'], ['facebook', 'ลิงก์ Facebook'], ['tiktok', 'ลิงก์ TikTok'], ['email', 'อีเมลติดต่อ'], ['review_time', 'เวลาตรวจสลิปโดยประมาณ (เช่น ไม่เกิน 30 นาที) เว้นว่างได้']] as const).map(([k, l]) => (
        <label key={k} className="field">{l}<input className="input" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>
      ))}
      <div className="row"><button className="btn sm" onClick={save}>บันทึก</button>{msg && <span className="small muted">{msg}</span>}</div>
    </div>
  )
}

function TelegramSettings() {
  const [st, setSt] = useState<{ bot?: string; connected?: boolean; reason?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.functions.invoke('telegram', { body: { action: 'status' } }).then(({ data }) => setSt(data ?? { reason: 'error' }))
  }, [])
  async function connect() {
    setBusy(true); setMsg('')
    const { data, error } = await supabase.functions.invoke('telegram', { body: { action: 'setup' } })
    setBusy(false)
    if (error) { setMsg('เชื่อมต่อไม่สำเร็จ ตรวจ Bot Token อีกครั้ง'); return }
    if (data?.reason === 'no_message') { setMsg(`ยังไม่เจอข้อความ: เปิด Telegram ส่งข้อความอะไรก็ได้ถึง @${data.bot} ก่อน แล้วกดปุ่มนี้อีกครั้ง`); return }
    if (data?.ok) { setSt({ ...data, connected: true }); setMsg(`เชื่อมต่อแล้ว ดูข้อความทดสอบใน Telegram ได้เลย${data.sent ? ` · ส่งสลิปที่ค้างอยู่ไปให้แล้ว ${data.sent} รายการ` : ''}`) }
  }
  const noToken = st?.reason === 'no_token'
  return (
    <div className="card stack">
      <h3><LIcon name="telegram" size={30} />แจ้งเตือนสลิปทาง Telegram</h3>
      {st === null ? <span className="small muted">กำลังตรวจสอบ…</span> : st.connected ? (
        <span className="pill green">เชื่อมต่อแล้ว · @{st.bot}</span>
      ) : (
        <ol className="small muted" style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
          <li>ใน Telegram คุยกับ <b>@BotFather</b> พิมพ์ <code>/newbot</code> ตั้งชื่อบอท แล้วคัดลอก Bot Token</li>
          <li>ใส่ Token ใน Supabase → Edge Functions → Secrets ชื่อ <code>TELEGRAM_BOT_TOKEN</code>{noToken && <b> (ยังไม่ได้ใส่)</b>}</li>
          <li>เปิดบอทของคุณใน Telegram แล้วกด Start หรือพิมพ์อะไรก็ได้ 1 ข้อความ</li>
          <li>กดปุ่ม "เชื่อมต่อ Telegram" ด้านล่าง</li>
        </ol>
      )}
      <div className="row">
        <button className="btn sm" disabled={busy || noToken} onClick={connect}>{busy ? 'กำลังเชื่อมต่อ…' : st?.connected ? 'เชื่อมต่อใหม่ / ส่งข้อความทดสอบ' : 'เชื่อมต่อ Telegram'}</button>
      </div>
      {msg && <span className="small muted">{msg}</span>}
    </div>
  )
}

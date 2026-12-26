import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GiftRenderer from '../components/GiftRenderer'
import { Loading } from '../components/Layout'
import { supabase } from '../lib/supabase'
import { errMsg, fetchCategories, fetchPlans, fetchTemplate } from '../lib/data'
import { uploadTemplateAsset } from '../lib/media'
import { CatIcon, LIcon } from '../components/Icon'
import { SAMPLE_PHOTOS } from '../components/TemplateCard'
import { EnvelopePicker } from '../components/Envelopes'
import PlayFields from '../games/PlayFields'
import { applyPreset } from '../games/presets'
import { GAME_IDS, PAPER_IDS, PLAY, cleanPlay, playId, playProblem } from '../games/play'
import { EFFECT_LABELS, FIELD_LABELS, FROM_LABELS, NO_FROM_LABEL, type Category, type EffectName, type GameId, type Layout, type PaperId, type Plan, type TemplateConfig } from '../lib/types'

const ALL_FIELDS = Object.keys(FIELD_LABELS)
const ALL_FONTS = ['Mali', 'Itim', 'Prompt']
const ALL_EFFECTS: EffectName[] = ['hearts', 'stars', 'confetti', 'none']

const BLANK: TemplateConfig = {
  theme: { bg: 'linear-gradient(160deg,#ffe3ef 0%,#f3dcff 55%,#dbe8ff 100%)', envelope: '#ffd0e2', seal: '#ff4d8d' },
  colors: ['#ff4d8d', '#b65cff', '#ff8fab'],
  fonts: ['Mali'],
  effects: ['hearts'],
  defaults: { to: 'ถึงเธอ', title: 'ถึงเธอคนพิเศษ', message: 'พิมพ์ข้อความเริ่มต้นตรงนี้', from: '', button: 'เปิดจดหมาย', color: '#ff4d8d', font: 'Mali', effect: 'hearts', images: [] },
  editable: ['to', 'title', 'message', 'from', 'button', 'color', 'images'],
}

interface Meta {
  slug: string; name: string; description: string; category_id: string; plan_id: string; layout: Layout
  cover_url: string; preview_video_url: string; preview_images: string[]; status: 'draft' | 'published' | 'archived'; sort_order: number
}

export default function TemplateEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const nav = useNavigate()
  const [meta, setMeta] = useState<Meta | null>(null)
  const [config, setConfig] = useState<TemplateConfig>(BLANK)
  const [original, setOriginal] = useState('')
  const [plans, setPlans] = useState<Plan[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [json, setJson] = useState('')
  const [showJson, setShowJson] = useState(false)
  const [pk, setPk] = useState(0)

  useEffect(() => {
    Promise.all([fetchPlans(), fetchCategories()]).then(async ([p, c]) => {
      setPlans(p); setCats(c)
      if (isNew) {
        setMeta({ slug: '', name: '', description: '', category_id: c[0]?.id ?? '', plan_id: p[0]?.id ?? '', layout: 'envelope', cover_url: '', preview_video_url: '', preview_images: [], status: 'draft', sort_order: 100 })
        setOriginal('')
      } else {
        const t = await fetchTemplate(id!)
        if (!t) { setMsg({ type: 'error', text: 'ไม่พบเทมเพลต' }); return }
        setMeta({ slug: t.slug, name: t.name, description: t.description ?? '', category_id: t.category_id ?? '', plan_id: t.plan_id, layout: t.layout,
          cover_url: t.cover_url ?? '', preview_video_url: t.preview_video_url ?? '', preview_images: t.preview_images ?? [], status: t.status, sort_order: t.sort_order })
        const cfg = t.version?.config ?? BLANK
        setConfig(cfg); setOriginal(JSON.stringify(cfg))
      }
    })
  }, [id, isNew])

  if (!meta) return msg ? <div className="error">{msg.text}</div> : <Loading />

  const m = (k: keyof Meta, v: string | number | string[]) => setMeta({ ...meta, [k]: v })
  const d = config.defaults ?? {}
  const play = playId(meta.layout, config)
  // envelope / pages mean nothing in a game, and game texts mean nothing in an envelope
  const fields = ALL_FIELDS.filter((f) => (play ? f !== 'envelope' && f !== 'pages' : f !== 'play'))
  function setLayout(layout: Layout) {
    setMeta({ ...meta!, layout })
    if (layout !== 'game' && layout !== 'paper') return
    setConfig({
      ...config,
      ...(layout === 'game' ? { game: config.game ?? 'runaway' } : { paper: config.paper ?? 'receipt' }),
      // an untouched starter template takes the game's own background and button text
      theme: config.theme?.bg === BLANK.theme?.bg ? { ...config.theme, bg: '#1d6b57' } : config.theme,
      defaults: { ...d, button: d.button === BLANK.defaults?.button ? '' : d.button },
      editable: [...new Set([...(config.editable ?? []), 'play'])],
    })
  }
  const setD = (k: string, v: unknown) => setConfig({ ...config, defaults: { ...d, [k]: v } })
  const toggleIn = <T,>(list: T[] | undefined, v: T) => (list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]

  async function upload(kind: 'cover_url' | 'preview_video_url', file?: File) {
    if (!file) return
    setBusy(kind === 'cover_url' ? 'กำลังอัปโหลดภาพปก…' : 'กำลังอัปโหลดคลิป…')
    try { m(kind, await uploadTemplateAsset(kind === 'cover_url' ? 'covers' : 'videos', file)) }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setBusy('')
  }

  async function addShots(files: FileList | null) {
    if (!files?.length) return
    const room = 12 - meta!.preview_images.length
    if (room <= 0) return setMsg({ type: 'error', text: 'ใส่ภาพตัวอย่างได้สูงสุด 12 รูป' })
    setBusy('กำลังอัปโหลดภาพตัวอย่าง…')
    try {
      const urls: string[] = []
      for (const f of [...files].slice(0, room)) urls.push(await uploadTemplateAsset('previews', f))
      setMeta((cur) => cur && { ...cur, preview_images: [...cur.preview_images, ...urls] })
      setMsg({ type: 'success', text: 'เพิ่มภาพแล้ว กดบันทึกเพื่อให้ลูกค้าเห็น' })
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setBusy('')
  }
  const moveShot = (i: number, d: number) => {
    const list = [...meta.preview_images]; const j = i + d
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]; m('preview_images', list)
  }

  async function save(publish?: boolean) {
    const goesLive = publish ?? meta!.status === 'published'
    if (play && goesLive && !PLAY[play].ready) return setMsg({ type: 'error', text: `"${PLAY[play].label}" ยังทำไม่เสร็จ บันทึกเป็นร่างได้ แต่ยังเผยแพร่ไม่ได้` })
    const problem = play && playProblem(play, d.play)
    if (problem) return setMsg({ type: 'error', text: `ยังบันทึกไม่ได้: ${problem}` })
    const config_ = play ? { ...config, defaults: { ...d, play: cleanPlay(play, d.play) } } : config
    if (!meta!.name.trim()) return setMsg({ type: 'error', text: 'กรุณาใส่ชื่อเทมเพลต' })
    setBusy('กำลังบันทึก…'); setMsg(null)
    try {
      const slug = meta!.slug.trim() || meta!.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `t-${Date.now().toString(36)}`
      const row = { ...meta!, slug, category_id: meta!.category_id || null, cover_url: meta!.cover_url || null, preview_video_url: meta!.preview_video_url || null,
        status: publish === undefined ? meta!.status : publish ? 'published' : 'draft' }
      let tid = id
      if (isNew) {
        const { data, error } = await supabase.from('templates').insert({ ...row, status: 'draft' }).select().single()
        if (error) throw error
        tid = data.id
      } else {
        const { error } = await supabase.from('templates').update(row).eq('id', tid!)
        if (error) throw error
      }
      // a new version only when the configuration changed, so customers' saved gifts never shift
      if (isNew || JSON.stringify(config_) !== original) {
        const { error } = await supabase.rpc('admin_publish_version', { p_template_id: tid, p_config: config_ })
        if (error) throw error
        setConfig(config_); setOriginal(JSON.stringify(config_))
      }
      if (isNew && row.status === 'published') await supabase.from('templates').update({ status: 'published' }).eq('id', tid!)
      setMeta({ ...meta!, slug, status: row.status as Meta['status'] })
      setMsg({ type: 'success', text: row.status === 'published' ? 'บันทึกและเผยแพร่แล้ว — แสดงบนหน้าร้านทันที ♡' : 'บันทึกฉบับร่างแล้ว' })
      if (isNew) nav(`/admin/templates/${tid}`, { replace: true })
    } catch (e) {
      const text = errMsg(e)
      setMsg({ type: 'error', text: text.includes('templates_layout_check') ? 'ฐานข้อมูลยังไม่รู้จักรูปแบบนี้ ต้องรัน migration allow_game_paper_layouts ก่อน' : text })
    }
    setBusy('')
  }

  const plan = plans.find((p) => p.id === meta.plan_id)

  return (
    <div className="stack">
      <div className="row between">
        <div className="row"><Link to="/admin/templates" className="btn btn-ghost sm"><LIcon name="left" size={20} target="a" />กลับ</Link><h1 style={{ margin: 0 }}>{isNew ? 'อัปโหลดเทมเพลตใหม่' : `แก้ไข: ${meta.name}`}</h1></div>
        <div className="row">
          <button className="btn btn-ghost" disabled={!!busy} onClick={() => save(false)}>บันทึกเป็นร่าง</button>
          <button className="btn" disabled={!!busy} onClick={() => save(true)}>บันทึกและเผยแพร่</button>
        </div>
      </div>
      {busy && <div className="notice"><LIcon name="clock" size={24} trigger="loop" />{busy}</div>}
      {msg && <div className={msg.type}>{msg.text}</div>}

      <div className="editor" style={{ paddingTop: 0 }}>
        <div className="editor-side">
          <div className="card stack">
            <h3><LIcon name="filePen" size={28} />1. ข้อมูลการ์ด</h3>
            <label className="field">ชื่อเทมเพลต<input className="input" value={meta.name} onChange={(e) => m('name', e.target.value)} placeholder="เช่น จดหมายถึงเธอ" /></label>
            <label className="field">คำอธิบาย<textarea className="input" style={{ minHeight: 70 }} value={meta.description} onChange={(e) => m('description', e.target.value)} /></label>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>หมวดหมู่
                <select className="input" value={meta.category_id} onChange={(e) => m('category_id', e.target.value)}>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}
                </select></label>
              <label className="field" style={{ flex: 1 }}>แพ็กเกจ / ราคา
                <select className="input" value={meta.plan_id} onChange={(e) => m('plan_id', e.target.value)}>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.price_thb} บาท{p.is_active ? '' : ' (ปิดอยู่)'}</option>)}
                </select></label>
            </div>
            <div className="row">
              <label className="field" style={{ flex: 1 }}>รูปแบบการแสดงผล
                <select className="input" value={meta.layout} onChange={(e) => setLayout(e.target.value as Layout)}>
                  <option value="envelope">ซองจดหมาย (หน้าเดียว)</option>
                  <option value="story">เรื่องราว (หลายหน้า + โพลารอยด์)</option>
                  <option value="game">เกม (เล่นผ่านก่อนเปิดจดหมาย)</option>
                  <option value="paper">กระดาษตลก</option>
                </select></label>
              {play && <label className="field" style={{ flex: 1 }}>{meta.layout === 'game' ? 'เกม' : 'กระดาษ'}
                <select className="input" value={play} onChange={(e) => setConfig({ ...config, ...(meta.layout === 'game' ? { game: e.target.value as GameId } : { paper: e.target.value as PaperId }) })}>
                  {(meta.layout === 'game' ? GAME_IDS : PAPER_IDS).map((x) => <option key={x} value={x}>{PLAY[x].label}{PLAY[x].ready ? '' : ' (กำลังทำ)'}</option>)}
                </select></label>}
              <label className="field" style={{ width: 100 }}>ลำดับ<input className="input" type="number" value={meta.sort_order} onChange={(e) => m('sort_order', Number(e.target.value))} /></label>
            </div>
            <label className="field">Slug (ลิงก์)<input className="input" value={meta.slug} onChange={(e) => m('slug', e.target.value)} placeholder="สร้างให้อัตโนมัติ" /></label>
          </div>

          <div className="card stack">
            <h3><LIcon name="image" size={28} />2. รูปหน้าการ์ด & คลิปตัวอย่าง</h3>
            {cats.find((c) => c.id === meta.category_id) && <span className="small muted row" style={{ gap: 4 }}>หมวด: <CatIcon icon={cats.find((c) => c.id === meta.category_id)?.icon} size={22} />{cats.find((c) => c.id === meta.category_id)?.name_th}</span>}
            <label className="dropzone">
              {meta.cover_url ? <img src={meta.cover_url} alt="" /> : <LIcon name="image" size={52} target=".dropzone" />}
              <span className="small">{meta.cover_url ? 'คลิกเพื่อเปลี่ยนรูปหน้าการ์ด' : 'คลิกเพื่ออัปโหลดรูปหน้าการ์ด'} (แนวตั้ง 4:5 เช่น 800×1000)</span>
              <input type="file" accept="image/*" hidden onChange={(e) => upload('cover_url', e.target.files?.[0])} />
            </label>
            <label className="dropzone">
              {meta.preview_video_url ? <video src={meta.preview_video_url} muted controls playsInline /> : <LIcon name="film" size={52} target=".dropzone" />}
              <span className="small">คลิกเพื่ออัปโหลดคลิปตัวอย่าง (แนวตั้ง 9:16, ไม่เกิน 50MB — แนะนำบีบให้เหลือ ~3MB)</span>
              <input type="file" accept="video/mp4,video/webm" hidden onChange={(e) => upload('preview_video_url', e.target.files?.[0])} />
            </label>
            {(meta.cover_url || meta.preview_video_url) && (
              <div className="row">
                {meta.cover_url && <button className="btn btn-ghost sm" onClick={() => m('cover_url', '')}>ลบรูปหน้าการ์ด</button>}
                {meta.preview_video_url && <button className="btn btn-ghost sm" onClick={() => m('preview_video_url', '')}>ลบคลิป</button>}
              </div>
            )}
          </div>

          <div className="card stack">
            <h3><LIcon name="eye" size={28} />ภาพตัวอย่างข้างในการ์ด</h3>
            <p className="small muted" style={{ margin: 0 }}>รูปจำลองที่ลูกค้าเห็นในหน้าการ์ด (แนวตั้ง 9:16 เช่นภาพแคปหน้าจอมือถือ) · สูงสุด 12 รูป · ถ้าไม่ใส่ ระบบจะสร้างภาพจำลองจากตัวการ์ดให้อัตโนมัติ</p>
            <div className="shots">
              {meta.preview_images.map((u, i) => (
                <div className="shot" key={u}>
                  <img src={u} alt="" />
                  <div className="tools">
                    <span><button onClick={() => moveShot(i, -1)} aria-label="เลื่อนซ้าย">‹</button> <button onClick={() => moveShot(i, 1)} aria-label="เลื่อนขวา">›</button></span>
                    <button onClick={() => m('preview_images', meta.preview_images.filter((_, k) => k !== i))} aria-label="ลบ">✕</button>
                  </div>
                </div>
              ))}
              {meta.preview_images.length < 12 && (
                <label className="shot add"><LIcon name="plus" size={36} target=".shot" />เพิ่มภาพ<input type="file" accept="image/*" multiple hidden onChange={(e) => { addShots(e.target.files); e.target.value = '' }} /></label>
              )}
            </div>
          </div>

          <div className="card stack">
            <h3><LIcon name="pencil" size={28} />3. เนื้อหาเริ่มต้น (ลูกค้าเห็นก่อนแก้)</h3>
            {(['to', 'title', 'from', 'button'] as const).map((f) => (
              <label className="field" key={f}>{FIELD_LABELS[f]}<input className="input" value={(d[f] as string) ?? ''} onChange={(e) => setD(f, e.target.value)} /></label>
            ))}
            <label className="field">คำนำหน้าชื่อผู้ส่ง (ค่าเริ่มต้น)
              <select className="input" value={d.from_label ?? 'จาก'} onChange={(e) => setD('from_label', e.target.value)}>
                {FROM_LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
                <option value={NO_FROM_LABEL}>ไม่ใส่</option>
              </select>
            </label>
            <label className="field">{FIELD_LABELS.message}<textarea className="input" value={d.message ?? ''} onChange={(e) => setD('message', e.target.value)} /></label>
            {play && <PlayFields id={play} value={d.play} onChange={(v) => setD('play', v)}
              onPreset={(p) => { setConfig({ ...config, defaults: applyPreset(play, p, d, BLANK.defaults) }); setPk((k) => k + 1) }} />}
            {meta.layout === 'story' && (
              <label className="field">ข้อความแต่ละหน้า (บรรทัดละ 1 หน้า)
                <textarea className="input" value={(d.pages ?? []).map((p) => p.text).join('\n')} onChange={(e) => setD('pages', e.target.value.split('\n').map((text) => ({ text })))} />
              </label>
            )}
          </div>

          <div className="card stack">
            <h3><LIcon name="magic" size={28} />4. สี ฟอนต์ เอฟเฟกต์</h3>
            {meta.layout === 'envelope' && (
              <div className="stack" style={{ gap: 6 }}>
                <span className="small muted">แบบซองเริ่มต้น (ลูกค้าเปลี่ยนเองได้ถ้าติ๊ก "แบบซองจดหมาย" ในข้อ 5) · แบบอื่นที่ไม่ใช่ "ซองชมพูหวาน" ใช้พื้นหลังของซองเอง</span>
                <EnvelopePicker value={d.envelope} onChange={(id) => { setD('envelope', id); setPk((k) => k + 1) }} />
              </div>
            )}
            <div className="row">
              <label className="field">พื้นหลัง (CSS)<input className="input" value={config.theme?.bg ?? ''} onChange={(e) => setConfig({ ...config, theme: { ...config.theme, bg: e.target.value } })} /></label>
            </div>
            <div className="row">
              <label className="field">สีซอง<input type="color" value={config.theme?.envelope ?? '#ffd0e2'} onChange={(e) => setConfig({ ...config, theme: { ...config.theme, envelope: e.target.value } })} /></label>
              <label className="field">สีตราหัวใจ<input type="color" value={config.theme?.seal ?? '#ff4d8d'} onChange={(e) => setConfig({ ...config, theme: { ...config.theme, seal: e.target.value } })} /></label>
            </div>
            <span className="small muted">สีที่ลูกค้าเลือกได้ (คลิกเพื่อตั้งเป็นค่าเริ่มต้น)</span>
            <div className="swatches">
              {(config.colors ?? []).map((c, i) => (
                <span key={i} style={{ position: 'relative' }}>
                  <button className={`swatch ${d.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setD('color', c)} />
                  <button className="btn btn-ghost sm" style={{ position: 'absolute', top: -10, right: -12, padding: '0 5px' }} onClick={() => setConfig({ ...config, colors: (config.colors ?? []).filter((_, k) => k !== i) })}>×</button>
                </span>
              ))}
              <input type="color" title="เพิ่มสี" onChange={(e) => setConfig({ ...config, colors: [...(config.colors ?? []), e.target.value] })} />
            </div>
            <span className="small muted">ฟอนต์</span>
            <div className="chips">{ALL_FONTS.map((f) => (
              <button key={f} className={`chip ${(config.fonts ?? []).includes(f) ? 'on' : ''}`} style={{ fontFamily: f }} onClick={() => setConfig({ ...config, fonts: toggleIn(config.fonts, f) })}>{f}</button>
            ))}</div>
            <span className="small muted">เอฟเฟกต์</span>
            <div className="chips">{ALL_EFFECTS.map((f) => (
              <button key={f} className={`chip ${(config.effects ?? []).includes(f) ? 'on' : ''}`} onClick={() => setConfig({ ...config, effects: toggleIn(config.effects, f), defaults: { ...d, effect: d.effect ?? f } })}>{EFFECT_LABELS[f]}</button>
            ))}</div>
          </div>

          <div className="card stack">
            <h3><LIcon name="list" size={28} />5. ลูกค้าแก้ไขอะไรได้บ้าง</h3>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {fields.map((f) => (
                <label key={f} className="check">
                  <input type="checkbox" checked={(config.editable ?? []).includes(f)} onChange={() => setConfig({ ...config, editable: toggleIn(config.editable, f) })} />
                  {FIELD_LABELS[f]}
                </label>
              ))}
            </div>
            {plan && <p className="small muted" style={{ margin: 0 }}>แพ็กเกจ {plan.name}: รูปได้ {plan.max_images} · หน้าได้ {plan.max_pages} · เพลง {plan.allow_music ? 'ได้' : 'ไม่ได้'} · รหัสลับ {plan.allow_secret_code ? 'ได้' : 'ไม่ได้'} (ระบบบังคับตามแพ็กเกจให้อัตโนมัติ)</p>}
          </div>

          <div className="card stack">
            <button className="btn btn-ghost sm" onClick={() => { setShowJson(!showJson); setJson(JSON.stringify(config, null, 2)) }}>{showJson ? 'ซ่อน' : 'แสดง'} JSON ขั้นสูง</button>
            {showJson && <>
              <textarea className="input" style={{ minHeight: 260, fontFamily: 'monospace', fontSize: 12 }} value={json} onChange={(e) => setJson(e.target.value)} />
              <button className="btn btn-soft sm" onClick={() => { try { setConfig(JSON.parse(json)); setMsg(null) } catch { setMsg({ type: 'error', text: 'JSON ไม่ถูกต้อง' }) } }}>ใช้ JSON นี้</button>
            </>}
          </div>
        </div>

        <div>
          <div className="row between" style={{ maxWidth: 380, margin: '0 auto 10px' }}>
            <b className="h-icon"><LIcon name="eye" size={26} />ตัวอย่าง (ใส่รูปจำลองให้)</b>
            <button className="btn btn-ghost sm" onClick={() => setPk(pk + 1)}><LIcon name="rotate" size={20} target="button" />เล่นใหม่</button>
          </div>
          <div className="phone"><div className="phone-screen">
            <GiftRenderer key={pk + meta.layout} layout={meta.layout} config={config} content={{ images: SAMPLE_PHOTOS.slice(0, Math.max(1, Math.min(plan?.max_images ?? 3, 4))).map((url) => ({ url })) }} variant="compact" />
          </div></div>
        </div>
      </div>
    </div>
  )
}

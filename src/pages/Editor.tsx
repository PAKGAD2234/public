import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GiftRenderer from '../components/GiftRenderer'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { EnvelopePicker } from '../components/Envelopes'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { errMsg, fetchConfigForVersion, fetchTemplate } from '../lib/data'
import { baht, signPaths, uploadProjectImage } from '../lib/media'
import { EFFECT_LABELS, FIELD_LABELS, FROM_LABELS, NO_FROM_LABEL, type EffectName, type GiftContent, type Music, type Project, type Template, type TemplateConfig } from '../lib/types'

const DRAFT_KEY = (slug: string) => `thuengthoe:draft:${slug}`

export default function Editor() {
  const { slug, projectId } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()

  const [tpl, setTpl] = useState<Template | null>(null)
  const [config, setConfig] = useState<TemplateConfig>({})
  const [project, setProject] = useState<Project | null>(null)
  const [content, setContent] = useState<GiftContent>({})
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [music, setMusic] = useState<Music[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [previewKey, setPreviewKey] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)

  // ---- load ----
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      try {
        if (projectId) {
          const { data: p, error } = await supabase.from('projects').select('*').eq('id', projectId).maybeSingle()
          if (error || !p) throw new Error('ไม่พบผลงานนี้')
          const t = await fetchTemplate(p.template_id)
          const cfg = p.template_version_id ? await fetchConfigForVersion(p.template_version_id) : t?.version?.config ?? {}
          if (cancelled) return
          setProject(p as Project); setTpl(t); setConfig(cfg); setContent((p as Project).content ?? {})
        } else if (slug) {
          const t = await fetchTemplate(slug)
          if (!t) throw new Error('ไม่พบเทมเพลตนี้')
          const cfg = t.version?.config ?? {}
          const saved = sessionStorage.getItem(DRAFT_KEY(slug))
          if (cancelled) return
          setTpl(t); setConfig(cfg)
          setContent(saved ? JSON.parse(saved) : { ...(cfg.defaults ?? {}), images: [] })
        }
      } catch (e) {
        setMsg({ type: 'error', text: errMsg(e) })
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [slug, projectId])

  useEffect(() => {
    supabase.from('music').select('*').eq('is_active', true).order('sort_order').then(({ data }) => setMusic((data ?? []) as Music[]))
  }, [])

  // keep an unsaved copy so nothing is lost when the customer has to log in
  useEffect(() => {
    if (!projectId && slug && !loading) sessionStorage.setItem(DRAFT_KEY(slug), JSON.stringify(content))
  }, [content, slug, projectId, loading])

  // sign private image paths for the live preview
  const paths = useMemo(() => (content.images ?? []).map((i) => i.path).filter(Boolean) as string[], [content.images])
  useEffect(() => {
    const missing = paths.filter((p) => !urls[p])
    if (missing.length) signPaths(missing).then((m) => setUrls((u) => ({ ...u, ...m })))
  }, [paths, urls])

  const plan = tpl?.plan
  const locked = project && project.status !== 'draft'
  const editable = new Set((config.editable ?? []).filter((f) => {
    if (f === 'music') return plan?.allow_music
    if (f === 'secret_code') return plan?.allow_secret_code
    if (f === 'pages') return (plan?.max_pages ?? 1) > 1
    return true
  }))

  const set = <K extends keyof GiftContent>(k: K, v: GiftContent[K]) => setContent((c) => ({ ...c, [k]: v }))
  const previewContent: GiftContent = {
    ...content,
    images: (content.images ?? []).map((i) => ({ ...i, url: i.path ? urls[i.path] : i.url })),
    music: content.music ? { ...content.music, file_url: music.find((m) => m.id === content.music?.id)?.file_url } : null,
  }

  function needLogin(): boolean {
    if (user) return false
    nav(`/login?next=${encodeURIComponent(window.location.pathname)}`)
    return true
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length || needLogin()) return
    const room = (plan?.max_images ?? 0) - (content.images?.length ?? 0)
    if (room <= 0) { setMsg({ type: 'error', text: `แพ็กเกจนี้ใส่รูปได้สูงสุด ${plan?.max_images} รูป` }); return }
    setBusy(true); setMsg(null)
    try {
      const added: { path: string }[] = []
      for (const f of Array.from(files).slice(0, room)) added.push({ path: await uploadProjectImage(user!.id, f) })
      setContent((c) => ({ ...c, images: [...(c.images ?? []), ...added] }))
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setBusy(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function moveImage(i: number, d: -1 | 1) {
    const imgs = [...(content.images ?? [])]
    const j = i + d
    if (j < 0 || j >= imgs.length) return
    ;[imgs[i], imgs[j]] = [imgs[j], imgs[i]]
    set('images', imgs)
  }

  async function save(goCheckout = false) {
    if (!tpl || needLogin()) return
    setBusy(true); setMsg(null)
    const clean: GiftContent = { ...content, images: (content.images ?? []).map((i) => ({ path: i.path })) }
    if (clean.music) clean.music = { id: clean.music.id, title: clean.music.title }
    try {
      let id = project?.id
      if (!id) {
        const { data, error } = await supabase.from('projects').insert({ template_id: tpl.id, title: content.title, content: clean }).select().single()
        if (error) throw error
        id = data.id
        setProject(data as Project)
        if (slug) sessionStorage.removeItem(DRAFT_KEY(slug))
      } else {
        const { error } = await supabase.from('projects').update({ title: content.title, content: clean }).eq('id', id)
        if (error) throw error
      }
      if (goCheckout) nav(`/checkout/${id}`)
      else {
        setMsg({ type: 'success', text: 'บันทึกฉบับร่างแล้ว ♡' })
        if (!projectId) nav(`/edit/${id}`, { replace: true })
      }
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setBusy(false)
  }

  if (loading) return <Loading />
  if (!tpl) return <div className="container section"><div className="error">{msg?.text ?? 'ไม่พบเทมเพลต'}</div></div>

  const colors = config.colors ?? ['#ff4d8d']
  const fonts = config.fonts ?? ['Mali']
  const effects = (config.effects ?? ['hearts']) as EffectName[]

  return (
    <div className="container">
      <div className="row between editor-head" style={{ paddingTop: 20 }}>
        <div className="row">
          <Link to="/templates" className="btn btn-ghost sm"><LIcon name="left" size={20} target="a" />กลับ</Link>
          <h2 style={{ margin: 0 }}>ปรับแต่ง: {tpl.name}</h2>
          {plan && <span className="pill lav">{plan.name} · {baht(plan.price_thb)}</span>}
        </div>
        {!locked && (
          <div className="row editor-actions">
            <button type="button" className="btn btn-soft m-only" onClick={() => document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              <LIcon name="eye" size={22} target="button" />ดูตัวอย่าง
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}>บันทึกฉบับร่าง</button>
            <button className="btn" disabled={busy} onClick={() => save(true)}>ถัดไป (ชำระเงิน) →</button>
          </div>
        )}
      </div>
      {msg && <div className={msg.type} style={{ marginTop: 12 }}>{msg.text}</div>}
      {locked && (
        <div className="notice" style={{ marginTop: 12 }}>
          ผลงานนี้ส่งชำระเงินแล้ว จึงแก้ไขไม่ได้ · <Link to={`/checkout/${project!.id}`}>ดูสถานะ / ลิงก์ของขวัญ</Link>
        </div>
      )}

      <div className="editor">
        <div className="editor-side">
          <fieldset disabled={!!locked || busy} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 16 }}>
            {tpl.layout === 'envelope' && editable.has('envelope') && (
              <div className="card stack">
                <h3><LIcon name="mail" size={28} />เลือกแบบซองจดหมาย</h3>
                <p className="small muted" style={{ margin: 0 }}>แต่ละแบบมีกระดาษจดหมายเข้าชุดกัน กดเลือกแล้วดูในตัวอย่างได้เลย</p>
                <EnvelopePicker value={content.envelope} ids={config.envelopes} onChange={(id) => { set('envelope', id); setPreviewKey((k) => k + 1) }} />
              </div>
            )}

            <div className="card stack">
              <h3><LIcon name="pencil" size={28} />ข้อความ</h3>
              {(['to', 'title', 'from', 'button'] as const).filter((f) => editable.has(f)).map((f) => (
                <label className="field" key={f}>{FIELD_LABELS[f]}
                  <input className="input" maxLength={f === 'title' ? 60 : 40} value={content[f] ?? ''} onChange={(e) => set(f, e.target.value)} />
                  {f === 'from' && (
                    <span className="from-pick">
                      <span className="small muted">คำนำหน้าชื่อผู้ส่ง</span>
                      <span className="chips">
                        {FROM_LABELS.map((l) => (
                          <button type="button" key={l} className={`chip sm${(content.from_label || 'จาก') === l ? ' on' : ''}`} onClick={() => set('from_label', l)}>{l}</button>
                        ))}
                        <button type="button" className={`chip sm${content.from_label === NO_FROM_LABEL ? ' on' : ''}`} onClick={() => set('from_label', NO_FROM_LABEL)}>ไม่ใส่</button>
                      </span>
                    </span>
                  )}
                </label>
              ))}
              {editable.has('message') && (
                <label className="field">{FIELD_LABELS.message}
                  <textarea className="input" maxLength={1200} value={content.message ?? ''} onChange={(e) => set('message', e.target.value)} />
                </label>
              )}
            </div>

            {editable.has('pages') && (
              <div className="card stack">
                <div className="row between"><h3><LIcon name="book" size={28} />หลายหน้า</h3><span className="small muted">{content.pages?.length ?? 0}/{plan?.max_pages}</span></div>
                {(content.pages ?? []).map((p, i) => (
                  <div key={i} className="row" style={{ alignItems: 'flex-start' }}>
                    <textarea className="input" style={{ minHeight: 64, flex: 1 }} maxLength={240} value={p.text}
                      onChange={(e) => set('pages', (content.pages ?? []).map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} />
                    <button type="button" className="btn btn-danger sm" onClick={() => set('pages', (content.pages ?? []).filter((_, k) => k !== i))}>ลบ</button>
                  </div>
                ))}
                {(content.pages?.length ?? 0) < (plan?.max_pages ?? 1) && (
                  <button type="button" className="btn btn-soft sm" onClick={() => set('pages', [...(content.pages ?? []), { text: '' }])}>+ เพิ่มหน้า</button>
                )}
              </div>
            )}

            {editable.has('images') && (
              <div className="card stack">
                <div className="row between"><h3><LIcon name="image" size={28} />รูปภาพ</h3><span className="small muted">{content.images?.length ?? 0}/{plan?.max_images}</span></div>
                <div className="thumbs">
                  {(content.images ?? []).map((img, i) => (
                    <div className="thumb" key={img.path ?? i}>
                      {img.path && urls[img.path] && <img src={urls[img.path]} alt="" />}
                      <button type="button" className="x" onClick={() => set('images', (content.images ?? []).filter((_, k) => k !== i))}>✕</button>
                      <div className="mv">
                        <button type="button" onClick={() => moveImage(i, -1)}>‹</button>
                        <button type="button" onClick={() => moveImage(i, 1)}>›</button>
                      </div>
                    </div>
                  ))}
                  {(content.images?.length ?? 0) < (plan?.max_images ?? 0) && (
                    <label className="thumb add">+<input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} /></label>
                  )}
                </div>
                <p className="small muted" style={{ margin: 0 }}>รูปแรกจะเป็นภาพหน้าปก · ระบบย่อรูปให้อัตโนมัติ</p>
              </div>
            )}

            <div className="card stack">
              <h3><LIcon name="magic" size={28} />ตกแต่ง</h3>
              {editable.has('color') && (
                <div className="stack" style={{ gap: 6 }}><span className="small muted">สีหลัก</span>
                  <div className="swatches">{colors.map((c) => <button type="button" key={c} className={`swatch ${content.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set('color', c)} aria-label={c} />)}</div>
                </div>
              )}
              {editable.has('font') && fonts.length > 1 && (
                <div className="stack" style={{ gap: 6 }}><span className="small muted">ฟอนต์</span>
                  <div className="chips">{fonts.map((f) => <button type="button" key={f} className={`chip ${content.font === f ? 'on' : ''}`} style={{ fontFamily: f }} onClick={() => set('font', f)}>ถึงเธอ ({f})</button>)}</div>
                </div>
              )}
              {editable.has('effect') && effects.length > 1 && (
                <div className="stack" style={{ gap: 6 }}><span className="small muted">เอฟเฟกต์</span>
                  <div className="chips">{effects.map((f) => <button type="button" key={f} className={`chip ${content.effect === f ? 'on' : ''}`} onClick={() => set('effect', f)}>{EFFECT_LABELS[f]}</button>)}</div>
                </div>
              )}
              {editable.has('music') && (
                <label className="field"><span className="h-icon" style={{ gap: 6 }}><LIcon name="music" size={22} />เพลงประกอบ</span>
                  <select className="input" value={content.music?.id ?? ''} onChange={(e) => {
                    const m = music.find((x) => x.id === e.target.value)
                    set('music', m ? { id: m.id, title: m.title } : null)
                  }}>
                    <option value="">ไม่ใส่เพลง</option>
                    {music.map((m) => <option key={m.id} value={m.id}>{m.title}{m.artist ? ` — ${m.artist}` : ''}</option>)}
                  </select>
                  {music.length === 0 && <span className="small">ยังไม่มีเพลงในคลัง</span>}
                </label>
              )}
              {editable.has('secret_code') && (
                <label className="field"><span className="h-icon" style={{ gap: 6 }}><LIcon name="shield" size={22} />รหัสลับก่อนเปิด (ไม่บังคับ)</span>
                  <input className="input" maxLength={12} placeholder="เช่น วันเกิดของเธอ 1402" value={content.secret_code ?? ''} onChange={(e) => set('secret_code', e.target.value)} />
                </label>
              )}
            </div>
          </fieldset>
        </div>

        <div id="preview" className="editor-preview">
          <div className="row between" style={{ maxWidth: 380, margin: '0 auto 10px' }}>
            <b className="h-icon"><LIcon name="eye" size={26} />ตัวอย่าง (เหมือนที่ผู้รับเห็น)</b>
            <button className="btn btn-ghost sm" onClick={() => setPreviewKey((k) => k + 1)}><LIcon name="rotate" size={20} target="button" />เล่นใหม่</button>
          </div>
          <div className="phone">
            <div className="phone-screen">
              <GiftRenderer key={previewKey} layout={tpl.layout} config={config} content={previewContent} variant="compact" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

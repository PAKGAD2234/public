import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import GiftRenderer from '../components/GiftRenderer'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import PhotoBoard, { PHOTO_LAYOUTS } from '../components/PhotoBoard'
import { EnvelopePicker } from '../components/Envelopes'
import PlayFields from '../games/PlayFields'
import { applyPreset } from '../games/presets'
import { PLAY, cleanPlay, playId, playProblem } from '../games/play'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { errMsg, fetchConfigForVersion, fetchTemplate } from '../lib/data'
import { baht, deleteUnusedImages, newImagePath, signPaths, uploadProjectImage } from '../lib/media'
import { EFFECT_LABELS, FIELD_LABELS, FROM_LABELS, NO_FROM_LABEL, type EffectName, type GiftContent, type Music, type Project, type Template, type TemplateConfig } from '../lib/types'

/** photos picked in this tab, so they never have to be downloaded again (also after saving) */
const localPhotos = new Map<string, string>()

const DRAFT_KEY = (slug: string) => `thuengthoe:draft:${slug}`

export default function Editor() {
  const { slug, projectId } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()

  const [tpl, setTpl] = useState<Template | null>(null)
  const [config, setConfig] = useState<TemplateConfig>({})
  const [project, setProject] = useState<Project | null>(null)
  const [content, setContent] = useState<GiftContent>({})
  const [urls, setUrls] = useState<Record<string, string>>(() => Object.fromEntries(localPhotos))
  const [music, setMusic] = useState<Music[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  // photos show at once from the device; these are the ones still on their way to the server
  const [uploading, setUploading] = useState<Set<string>>(new Set())
  const removed = useRef<Set<string>>(new Set())
  const asked = useRef<Set<string>>(new Set())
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
    if (!projectId && slug && !loading) sessionStorage.setItem(DRAFT_KEY(slug), JSON.stringify({ ...content, images: (content.images ?? []).filter((i) => !i.path || !uploading.has(i.path)) }))
  }, [content, uploading, slug, projectId, loading])

  // sign private image paths for the live preview
  const paths = useMemo(() => (content.images ?? []).map((i) => i.path).filter(Boolean) as string[], [content.images])
  useEffect(() => {
    const missing = paths.filter((p) => !urls[p] && !asked.current.has(p))
    missing.forEach((p) => asked.current.add(p))
    if (missing.length) signPaths(missing).then((m) => setUrls((u) => ({ ...u, ...m })))
  }, [paths, urls])

  const plan = tpl?.plan
  const play = tpl ? playId(tpl.layout, config) : null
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
    setMsg(null)
    const picked = await Promise.all(Array.from(files).slice(0, room).map(async (file) => ({ file, path: await newImagePath(user!.id) })))
    if (fileRef.current) fileRef.current.value = ''
    const show = (path: string, blob: Blob) => {
      const url = URL.createObjectURL(blob)
      const old = localPhotos.get(path)
      if (old) setTimeout(() => URL.revokeObjectURL(old), 5000) // after the smaller copy has replaced it
      localPhotos.set(path, url)
      setUrls((u) => ({ ...u, [path]: url }))
    }
    picked.forEach(({ file, path }) => show(path, file))
    setUploading((u) => new Set([...u, ...picked.map((x) => x.path)]))
    setContent((c) => ({ ...c, images: [...(c.images ?? []), ...picked.map(({ path }) => ({ path }))] }))

    let failed = 0
    let reason = ''
    await Promise.all(picked.map(async ({ file, path }) => {
      try {
        await uploadProjectImage(path, file, (small) => show(path, small))
        if (removed.current.has(path)) deleteUnusedImages(user!.id, [path]).catch(() => {})
      } catch (e) {
        failed++; reason = errMsg(e)
        setContent((c) => ({ ...c, images: (c.images ?? []).filter((x) => x.path !== path) }))
      }
      setUploading((u) => { const n = new Set(u); n.delete(path); return n })
    }))
    if (failed) setMsg({ type: 'error', text: `อัปโหลดไม่สำเร็จ ${failed} รูป ลองเลือกใหม่อีกครั้งนะ (${reason})` })
  }

  function removeImage(i: number) {
    const path = content.images?.[i]?.path
    set('images', (content.images ?? []).filter((_, k) => k !== i))
    if (!path) return
    removed.current.add(path)
    // a photo the saved draft still uses is kept for now and cleaned up after the next save
    if (user && !uploading.has(path)) deleteUnusedImages(user.id, [path]).catch(() => {})
  }

  function moveImage(i: number, d: -1 | 1) {
    const imgs = [...(content.images ?? [])]
    const j = i + d
    if (j < 0 || j >= imgs.length) return
    ;[imgs[i], imgs[j]] = [imgs[j], imgs[i]]
    set('images', imgs)
  }

  async function save(goCheckout = false) {
    if (!tpl || uploading.size || needLogin()) return
    const problem = play && editable.has('play') ? playProblem(play, content.play) : null
    if (problem) { setMsg({ type: 'error', text: `ยังบันทึกไม่ได้: ${problem}` }); window.scrollTo({ top: 0 }); return }
    setBusy(true); setMsg(null)
    const clean: GiftContent = { ...content, images: (content.images ?? []).map(({ path, x, y, z }) => ({ path, x, y, z })) }
    if (play) clean.play = cleanPlay(play, clean.play)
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
      if (removed.current.size) { deleteUnusedImages(user!.id, [...removed.current]).catch(() => {}); removed.current.clear() }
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
            <button className="btn btn-ghost" disabled={busy || uploading.size > 0} onClick={() => save(false)}>บันทึกฉบับร่าง</button>
            <button className="btn" disabled={busy || uploading.size > 0} onClick={() => save(true)}>{uploading.size ? `กำลังอัปรูป… เหลือ ${uploading.size}` : 'ถัดไป (ชำระเงิน) →'}</button>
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

            {play && editable.has('play') && (
              <div className="card stack">
                <h3><LIcon name="star" size={28} />{PLAY[play].label}</h3>
                <PlayFields id={play} value={content.play} defaults={config.defaults?.play} images={previewContent.images} onChange={(v) => set('play', v)}
                  onPreset={(p) => { setContent((c) => applyPreset(play, p, c, config.defaults)); setPreviewKey((k) => k + 1) }} />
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

            {!play && editable.has('pages') && (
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
                      <button type="button" className="x" aria-label="ลบรูป" onClick={() => removeImage(i)}>✕</button>
                      {img.path && uploading.has(img.path) && <span className="up" role="status" aria-label="กำลังอัปโหลด" />}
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
                {(content.images?.length ?? 0) >= (tpl.layout === 'story' ? 2 : 1) && (
                  <div className="stack" style={{ gap: 8 }}>
                    <b>จัดเรียงรูปในจดหมาย</b>
                    <div className="chips">
                      {PHOTO_LAYOUTS.map((l) => (
                        <button type="button" key={l.id} className={`chip sm${(content.photo_layout ?? 'classic') === l.id ? ' on' : ''}`} aria-pressed={(content.photo_layout ?? 'classic') === l.id}
                          onClick={() => setContent((c) => ({ ...c, photo_layout: l.id, images: (c.images ?? []).map(({ path, url }) => ({ path, url })) }))}>{l.label}</button>
                      ))}
                    </div>
                    <PhotoBoard images={previewContent.images ?? []} layout={content.photo_layout} disabled={!!locked || busy}
                      onMove={(i, pos) => setContent((c) => ({ ...c, images: (c.images ?? []).map((x, k, all) => (k === i ? { ...x, ...pos, z: Math.max(0, ...all.map((a) => a.z ?? 0)) + 1 } : x)) }))} />
                    <p className="small muted" style={{ margin: 0 }}>ลากรูปไปวางตรงไหนก็ได้ · กดแบบเดิมซ้ำเพื่อจัดใหม่</p>
                  </div>
                )}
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

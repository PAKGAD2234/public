import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MiniCover } from '../components/TemplateCard'
import { supabase } from '../lib/supabase'
import { errMsg, fetchTemplates } from '../lib/data'
import { baht, uploadTemplateAsset } from '../lib/media'
import { CatIcon, LIcon } from '../components/Icon'
import type { Template } from '../lib/types'

const STATUS = { draft: 'ร่าง', published: 'ใช้งานอยู่', archived: 'ปิดแล้ว' }

export default function Templates() {
  const [rows, setRows] = useState<Template[]>([])
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'all' | Template['status']>('all')

  const load = () => fetchTemplates({ includeDrafts: true }).then(setRows)
  useEffect(() => { load() }, [])

  async function toggle(t: Template) {
    const status = t.status === 'published' ? 'draft' : 'published'
    if (status === 'published' && !t.current_version_id) return alert('ยังไม่มีการตั้งค่าเทมเพลต กดแก้ไขแล้วบันทึกก่อน')
    await supabase.from('templates').update({ status }).eq('id', t.id)
    load()
  }

  async function duplicate(t: Template) {
    try {
      const { data, error } = await supabase.from('templates').insert({
        slug: `${t.slug}-copy-${Date.now().toString(36)}`, name: `${t.name} (สำเนา)`, description: t.description,
        category_id: t.category_id, plan_id: t.plan_id, layout: t.layout, cover_url: t.cover_url,
        preview_video_url: t.preview_video_url, preview_images: t.preview_images ?? [], status: 'draft', sort_order: t.sort_order + 1,
      }).select().single()
      if (error) throw error
      await supabase.rpc('admin_publish_version', { p_template_id: data.id, p_config: t.version?.config ?? {} })
      load()
    } catch (e) { alert(errMsg(e)) }
  }

  async function archive(t: Template) {
    // Archive instead of hard-delete: customers who already bought this template keep working gifts.
    if (!confirm(`ปิดเทมเพลต "${t.name}"? ลูกค้าที่ซื้อไปแล้วยังใช้ลิงก์ได้ตามปกติ`)) return
    await supabase.from('templates').update({ status: 'archived' }).eq('id', t.id)
    load()
  }

  async function changeCover(t: Template, file?: File) {
    if (!file) return
    try {
      const url = await uploadTemplateAsset('covers', file)
      const { error } = await supabase.from('templates').update({ cover_url: url }).eq('id', t.id)
      if (error) throw error
      load()
    } catch (e) { alert(errMsg(e)) }
  }

  async function move(t: Template, d: number) {
    await supabase.from('templates').update({ sort_order: t.sort_order + d }).eq('id', t.id)
    load()
  }

  const shown = rows.filter((t) => (tab === 'all' || t.status === tab) && t.name.toLowerCase().includes(q.toLowerCase()))
  const count = (s: Template['status']) => rows.filter((t) => t.status === s).length

  return (
    <div className="stack">
      <div className="row between">
        <h1 className="h-icon" style={{ margin: 0 }}><LIcon name="mailImage" size={40} />จัดการการ์ด / เทมเพลต</h1>
        <Link to="/admin/templates/new" className="btn"><LIcon name="plus" size={22} target="a" colors="primary:#ffffff,secondary:#ffd0dc" />อัปโหลดการ์ดใหม่</Link>
      </div>
      <div className="row">
        <div className="tabs" style={{ padding: 0 }}>
          <button className={`tab ${tab === 'all' ? 'on' : ''}`} onClick={() => setTab('all')}>ทั้งหมด ({rows.length})</button>
          <button className={`tab ${tab === 'published' ? 'on' : ''}`} onClick={() => setTab('published')}>ใช้งานอยู่ ({count('published')})</button>
          <button className={`tab ${tab === 'draft' ? 'on' : ''}`} onClick={() => setTab('draft')}>ร่าง ({count('draft')})</button>
          <button className={`tab ${tab === 'archived' ? 'on' : ''}`} onClick={() => setTab('archived')}>ปิดแล้ว ({count('archived')})</button>
        </div>
        <span className="spacer" />
        <label className="search" style={{ width: 280 }}><LIcon name="search" size={24} /><input className="input" placeholder="ค้นหาการ์ด…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>รูปหน้าการ์ด</th><th>ชื่อ</th><th>หมวด</th><th>แพ็กเกจ</th><th>ลำดับ</th><th>แสดงหน้าร้าน</th><th>จัดการ</th></tr></thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.id}>
                <td>
                  <label className="tthumb-btn" title="คลิกเพื่อเปลี่ยนรูปหน้าการ์ด">
                    {t.cover_url ? <img className="tthumb" src={t.cover_url} alt="" /> : <div className="tthumb" style={{ position: 'relative', overflow: 'hidden' }}><MiniCover t={t} /></div>}
                    <span className="over"><LIcon name="camera" size={26} colors="primary:#ffffff,secondary:#ffd0dc" /></span>
                    <input type="file" accept="image/*" hidden onChange={(e) => changeCover(t, e.target.files?.[0])} />
                  </label>
                </td>
                <td><b>{t.name}</b><div className="small muted">{t.preview_video_url ? 'มีคลิปตัวอย่าง' : 'ยังไม่มีคลิป'} · ภาพตัวอย่าง {t.preview_images?.length ?? 0} รูป · v{t.version?.version ?? '-'}</div></td>
                <td><span className="row" style={{ gap: 4 }}><CatIcon icon={t.category?.icon} size={26} />{t.category?.name_th}</span></td>
                <td>{t.plan?.name}<div className="small muted">{t.plan && baht(t.plan.price_thb)}</div></td>
                <td><div className="row" style={{ gap: 4 }}><button className="btn btn-ghost sm" onClick={() => move(t, -1)} aria-label="เลื่อนขึ้น">↑</button><button className="btn btn-ghost sm" onClick={() => move(t, 1)} aria-label="เลื่อนลง">↓</button></div></td>
                <td>
                  {t.status === 'archived'
                    ? <span className="pill gray">{STATUS[t.status]}</span>
                    : <div className="row"><button className={`switch ${t.status === 'published' ? 'on' : ''}`} onClick={() => toggle(t)} aria-label="เปิด/ปิด" /><span className="small">{STATUS[t.status]}</span></div>}
                </td>
                <td><div className="row" style={{ gap: 6 }}>
                  <Link to={`/admin/templates/${t.id}`} className="btn btn-soft sm"><LIcon name="pencil" size={20} target="a" />แก้ไข</Link>
                  <button className="btn btn-ghost sm" onClick={() => duplicate(t)}><LIcon name="layers" size={20} target="button" />คัดลอก</button>
                  {t.status !== 'archived'
                    ? <button className="btn btn-danger sm" onClick={() => archive(t)} aria-label="ปิดการ์ด"><LIcon name="trash" size={20} target="button" /></button>
                    : <button className="btn btn-ghost sm" onClick={() => supabase.from('templates').update({ status: 'draft' }).eq('id', t.id).then(load)}>กู้คืน</button>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

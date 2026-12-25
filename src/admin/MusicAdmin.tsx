import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { LIcon } from '../components/Icon'
import { errMsg } from '../lib/data'
import { uploadTemplateAsset } from '../lib/media'
import type { Music } from '../lib/types'

export default function MusicAdmin() {
  const [rows, setRows] = useState<Music[]>([])
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [license, setLicense] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = () => supabase.from('music').select('*').order('sort_order').then(({ data }) => setRows((data ?? []) as Music[]))
  useEffect(() => { load() }, [])

  async function add() {
    if (!file || !title.trim()) return setErr('ใส่ชื่อเพลงและเลือกไฟล์ก่อน')
    if (!license.trim()) return setErr('กรุณาระบุที่มา/สิทธิ์การใช้งานของเพลง')
    setBusy(true); setErr('')
    try {
      const url = await uploadTemplateAsset('music', file)
      const { error } = await supabase.from('music').insert({ title, artist: artist || null, file_url: url, license_note: license, sort_order: rows.length })
      if (error) throw error
      setTitle(''); setArtist(''); setLicense(''); setFile(null)
      load()
    } catch (e) { setErr(errMsg(e)) }
    setBusy(false)
  }

  return (
    <div className="stack">
      <h1 className="h-icon"><LIcon name="music" size={40} trigger="loop" delay={2500} />คลังเพลง</h1>
      <div className="notice small">ใช้เฉพาะเพลงที่มีสิทธิ์ใช้งานเชิงพาณิชย์ (royalty-free ที่อนุญาตให้ใช้ในสินค้าที่ขาย) และจดที่มาของ license ไว้ทุกเพลง</div>
      <div className="card stack" style={{ maxWidth: 560 }}>
        <h3><LIcon name="plus" size={28} />เพิ่มเพลง</h3>
        <input className="input" placeholder="ชื่อเพลง" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="input" placeholder="ศิลปิน (ถ้ามี)" value={artist} onChange={(e) => setArtist(e.target.value)} />
        <input className="input" placeholder="ที่มา / license เช่น ลิงก์หน้า license" value={license} onChange={(e) => setLicense(e.target.value)} />
        <input className="input" type="file" accept="audio/mpeg,audio/mp4,audio/ogg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="btn" disabled={busy} onClick={add}>{busy ? 'กำลังอัปโหลด…' : 'อัปโหลดเพลง'}</button>
        {err && <div className="error">{err}</div>}
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>เพลง</th><th>ฟัง</th><th>License</th><th>เปิดใช้</th></tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}>
              <td><b>{m.title}</b><div className="small muted">{m.artist}</div></td>
              <td><audio src={m.file_url} controls preload="none" style={{ height: 32 }} /></td>
              <td className="small">{m.license_note}</td>
              <td><button className={`switch ${m.is_active ? 'on' : ''}`} onClick={() => supabase.from('music').update({ is_active: !m.is_active }).eq('id', m.id).then(load)} /></td>
            </tr>
          ))}</tbody>
        </table>
        <p className="small muted">เพลงใช้ได้กับแพ็กเกจที่เปิด "เพลง" ไว้ในหน้า ราคา</p>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import GiftRenderer from '../components/GiftRenderer'
import { Loading } from '../components/Layout'
import { LIcon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import type { GiftContent, Layout, TemplateConfig } from '../lib/types'

interface GiftData { layout: Layout; config: TemplateConfig; content: GiftContent; locked?: boolean; wrong?: boolean; error?: string }

/** Public page the recipient opens from the Gift QR / link. No login needed. */
export default function GiftView() {
  const { token } = useParams()
  const [data, setData] = useState<GiftData | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'locked' | 'missing' | 'expired'>('loading')
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState(false)

  const load = useCallback(async (c = '') => {
    const { data: res, error } = await supabase.functions.invoke<GiftData>('gift', { body: { token, code: c } })
    if (error) {
      const status = (error as { context?: Response }).context?.status
      setState(status === 410 ? 'expired' : 'missing')
      return
    }
    if (res?.locked) { setState('locked'); setWrong(Boolean(res.wrong)); return }
    setData(res); setState('ok')
  }, [token])

  useEffect(() => { load() }, [load])

  const unlock = (e: FormEvent) => { e.preventDefault(); load(code.trim()) }

  if (state === 'loading') return <div className="lock"><Loading text="กำลังเปิดของขวัญ…" /></div>
  if (state === 'missing' || state === 'expired') {
    return (
      <div className="lock"><div className="card center stack" style={{ maxWidth: 380 }}>
        <div><LIcon name="mail" size={72} trigger="loop" /></div>
        <h2>{state === 'expired' ? 'ลิงก์นี้หมดอายุแล้ว' : 'ไม่พบของขวัญนี้'}</h2>
        <p className="muted small">ลองเช็กลิงก์กับคนที่ส่งให้อีกครั้งนะ</p>
        <Link className="btn" to="/">สร้างของขวัญของคุณเอง</Link>
      </div></div>
    )
  }
  if (state === 'locked') {
    return (
      <div className="lock">
        <form className="card center stack" style={{ maxWidth: 380 }} onSubmit={unlock}>
          <div><LIcon name="love" size={72} trigger="loop" /></div>
          <h2>มีของขวัญรอเธออยู่</h2>
          <p className="muted small">กรอกรหัสลับที่คนส่งบอกไว้เพื่อเปิดดู</p>
          <input className="input center" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="รหัสลับ" />
          {wrong && <div className="error">รหัสยังไม่ถูกนะ ลองใหม่อีกครั้ง</div>}
          <button className="btn">เปิดของขวัญ</button>
        </form>
      </div>
    )
  }
  return (
    <>
      <GiftRenderer layout={data!.layout} config={data!.config} content={data!.content} variant="full" />
      <Link to="/" style={{ position: 'fixed', left: 12, bottom: 10, zIndex: 10, fontSize: 12, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.4)' }}>
        ♡ สร้างด้วย ถึงเธอ
      </Link>
    </>
  )
}

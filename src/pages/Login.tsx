import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { errMsg } from '../lib/data'

export default function Login() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/account'
  const { user } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { if (user) nav(next, { replace: true }) }, [user, next, nav])

  const redirectTo = `${window.location.origin}${next}`

  async function sendLink(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } })
    setBusy(false)
    if (error) setErr(errMsg(error)); else setSent(true)
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setErr('รหัสไม่ถูกต้องหรือหมดอายุ ลองใหม่อีกครั้งนะ')
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) setErr('ยังไม่ได้เปิดใช้ Google Login — ใช้อีเมลไปก่อนนะ')
  }

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 440 }}>
        <div className="card stack">
          <div className="center">
            <img src="/logo.png" alt="ถึงเธอ" style={{ height: 110, width: 'auto', margin: '0 auto 6px' }} />
            <h2>เข้าสู่ระบบ</h2>
            <p className="muted small">เพื่อบันทึกผลงานและกลับมาแก้ไขได้ทุกเมื่อ</p>
          </div>
          <button className="btn btn-ghost" onClick={google}>เข้าสู่ระบบด้วย Google</button>
          <div className="center small muted">หรือใช้อีเมล</div>
          {!sent ? (
            <form className="stack" onSubmit={sendLink}>
              <input className="input" type="email" required placeholder="อีเมลของคุณ" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button className="btn" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งลิงก์เข้าสู่ระบบ'}</button>
            </form>
          ) : (
            <form className="stack" onSubmit={verify}>
              <div className="success">ส่งอีเมลไปที่ {email} แล้ว กดลิงก์ในอีเมลได้เลย หรือกรอกรหัส 6 หลักด้านล่าง</div>
              <input className="input" inputMode="numeric" placeholder="รหัส 6 หลัก (ถ้ามี)" value={code} onChange={(e) => setCode(e.target.value)} />
              <button className="btn" disabled={busy || code.length < 6}>ยืนยันรหัส</button>
              <button type="button" className="btn btn-ghost sm" onClick={() => setSent(false)}>เปลี่ยนอีเมล</button>
            </form>
          )}
          {err && <div className="error">{err}</div>}
        </div>
      </div>
    </section>
  )
}

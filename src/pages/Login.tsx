import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { siteOrigin } from '../lib/media'

type Mode = 'signin' | 'signup' | 'forgot'

const REMEMBER = 'thuengthoe.login'

function friendlyError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ถ้าเคยเข้าด้วยลิงก์ในอีเมลมาก่อน กด "ลืมรหัสผ่าน?" เพื่อตั้งรหัสผ่านครั้งแรก'
  if (m.includes('already registered') || m.includes('already exists')) return 'อีเมลนี้มีบัญชีอยู่แล้ว ถ้ายังไม่เคยตั้งรหัสผ่าน กด "ลืมรหัสผ่าน?" เพื่อตั้งรหัสใหม่ได้เลย'
  if (m.includes('not confirmed')) return 'บัญชีนี้ยังไม่ได้ยืนยันอีเมล (ร้านกำลังปรับระบบ ลองใหม่อีกครั้งภายหลัง)'
  if (m.includes('password') && (m.includes('6') || m.includes('short') || m.includes('weak'))) return 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัว'
  if (m.includes('rate') || m.includes('seconds')) return 'ลองถี่ไปนิด รอสักครู่แล้วลองใหม่นะ'
  if (m.includes('valid email') || m.includes('invalid email')) return 'รูปแบบอีเมลไม่ถูกต้อง'
  return msg
}

function PasswordInput({ value, onChange, autoComplete, placeholder }: { value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="pw-input">
      <input className="input" type={show ? 'text' : 'password'} required minLength={6} autoComplete={autoComplete} placeholder={placeholder ?? 'อย่างน้อย 6 ตัว'} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="link-btn" onClick={() => setShow((s) => !s)}>{show ? 'ซ่อน' : 'แสดง'}</button>
    </div>
  )
}

export default function Login() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/account'
  const recovering = params.get('reset') === '1'
  const { user } = useAuth()
  const nav = useNavigate()

  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem(REMEMBER) ? 'signin' : 'signup'))
  const [name, setName] = useState('')
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER) ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  // signed in → continue (except while setting a new password from the reset email)
  useEffect(() => { if (user && !recovering) nav(next, { replace: true }) }, [user, next, nav, recovering])

  const go = (m: Mode) => { setMode(m); setErr(''); setInfo('') }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(''); setInfo('')
    const em = email.trim()
    localStorage.setItem(REMEMBER, em)
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email: em, password })
      if (error) setErr(friendlyError(error.message))
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email: em, password,
        options: { data: { full_name: name.trim() || em.split('@')[0] }, emailRedirectTo: `${siteOrigin()}${next}` },
      })
      if (error) {
        setErr(friendlyError(error.message))
        if (/already (registered|exists)/i.test(error.message)) setMode('signin')
      }
      // an email that already has an account comes back with no identities (and its password is NOT changed)
      else if (data.user && (data.user.identities?.length ?? 0) === 0) {
        setMode('signin')
        setErr('อีเมลนี้มีบัญชีอยู่แล้ว ถ้ายังไม่เคยตั้งรหัสผ่าน กด "ลืมรหัสผ่าน?" เพื่อตั้งรหัสใหม่ได้เลย')
      }
      // signUp returns no session when the project still requires email confirmation
      else if (!data.session) setInfo('สมัครเรียบร้อย! เปิดอีเมลแล้วกดยืนยันก่อนเข้าสู่ระบบนะ')
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(em, { redirectTo: `${siteOrigin()}/login?reset=1` })
      if (error) setErr(friendlyError(error.message))
      else setInfo(`ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่ ${em} แล้ว (ถ้าไม่เห็นลองดูในสแปม)`)
    }
    setBusy(false)
  }

  async function setNewPassword(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setErr(friendlyError(error.message))
    else nav('/account', { replace: true })
  }

  if (recovering) {
    return (
      <section className="section login">
        <div className="container" style={{ maxWidth: 440 }}>
          <form className="card login-card" onSubmit={setNewPassword}>
            <div className="center">
              <img src="/logo.png" alt="ถึงเธอ" className="login-logo" />
              <h2>ตั้งรหัสผ่านใหม่</h2>
            </div>
            {user ? (
              <>
                <label className="field">รหัสผ่านใหม่<PasswordInput value={password} onChange={setPassword} autoComplete="new-password" /></label>
                <button className="btn lg login-go" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่าน'}</button>
              </>
            ) : <p className="muted center">ลิงก์นี้หมดอายุแล้ว กลับไปกด "ลืมรหัสผ่าน" อีกครั้งนะ</p>}
            {err && <div className="error">{err}</div>}
          </form>
        </div>
      </section>
    )
  }

  return (
    <section className="section login">
      <div className="container" style={{ maxWidth: 440 }}>
        <form className="card login-card" onSubmit={submit}>
          <div className="center">
            <img src="/logo.png" alt="ถึงเธอ" className="login-logo" />
            <h2>{mode === 'signup' ? 'สมัครสมาชิก' : mode === 'signin' ? 'เข้าสู่ระบบ' : 'ลืมรหัสผ่าน'}</h2>
            <p className="muted small">
              {mode === 'forgot' ? 'กรอกอีเมล เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้' : 'เข้าครั้งเดียว ระบบจำไว้ให้ ครั้งหน้าไม่ต้องเข้าใหม่'}
            </p>
          </div>

          {mode !== 'forgot' && (
            <div className="seg login-seg" role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => go('signin')}>เข้าสู่ระบบ</button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => go('signup')}>สมัครใหม่</button>
            </div>
          )}

          {mode === 'signup' && (
            <label className="field">ชื่อผู้ใช้ (ชื่อที่ใช้ในระบบ)
              <input className="input" autoComplete="nickname" placeholder="เช่น มิ้นท์" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="field">อีเมล
            <input className="input" type="email" autoComplete="email" required placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {mode !== 'forgot' && (
            <label className="field">
              <span className="row between" style={{ width: '100%' }}>
                รหัสผ่าน
                {mode === 'signin' && <button type="button" className="link-btn small" onClick={() => go('forgot')}>ลืมรหัสผ่าน?</button>}
              </span>
              <PasswordInput value={password} onChange={setPassword} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
            </label>
          )}

          <button className="btn lg login-go" disabled={busy}>
            {busy ? 'กรุณารอสักครู่…' : mode === 'signup' ? 'สมัครและเข้าสู่ระบบ' : mode === 'signin' ? 'เข้าสู่ระบบ' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่'}
          </button>
          {mode === 'forgot' && <button type="button" className="link-btn" onClick={() => go('signin')}>← กลับไปเข้าสู่ระบบ</button>}

          {info && <div className="success">{info}</div>}
          {err && <div className="error">{err}</div>}
        </form>
      </div>
    </section>
  )
}

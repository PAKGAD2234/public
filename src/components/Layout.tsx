import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchSetting } from '../lib/data'
import { LIcon } from './Icon'

export function Brand({ height }: { height?: number }) {
  return (
    <Link to="/" className="brand" aria-label="ถึงเธอ · Made for You">
      <img className="logo" src="/logo.png" alt="ถึงเธอ Made for You" style={height ? { height } : undefined} />
    </Link>
  )
}

export function SiteLayout() {
  const { user, isAdmin } = useAuth()
  const [shop, setShop] = useState<Record<string, string> | null>(null)
  const { pathname } = useLocation()
  useEffect(() => { fetchSetting('shop').then(setShop) }, [])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [pathname])

  return (
    <>
      <div className="topbar">ของขวัญดิจิทัลเริ่มต้น 29 บาท · ส่งได้ทันทีหลังชำระเงิน ♡</div>
      <header className="header">
        <div className="container">
          <Brand />
          <nav className="nav">
            <NavLink to="/" end><LIcon name="home" size={22} target="a" />หน้าแรก</NavLink>
            <NavLink to="/templates"><LIcon name="mailImage" size={22} target="a" />การ์ดทั้งหมด</NavLink>
            <a href="/#pricing"><LIcon name="coins" size={22} target="a" />ราคา</a>
            <a href="/#how"><LIcon name="book" size={22} target="a" />วิธีใช้งาน</a>
          </nav>
          <span className="spacer" />
          <div className="head-actions">
            {isAdmin && <Link className="head-link" to="/admin"><LIcon name="wrench" size={30} /><span>แอดมิน</span></Link>}
            {user
              ? <Link className="head-link" to="/account"><LIcon name="user" size={30} /><span>ผลงานของฉัน</span></Link>
              : <Link className="btn sm" to="/login"><LIcon name="user" size={22} colors="primary:#ffffff,secondary:#ffd0dc" />เข้าสู่ระบบ</Link>}
          </div>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="footer">
        <div className="container">
          <div className="stack" style={{ gap: 8 }}>
            <img src="/logo.png" alt="" style={{ height: 84, width: 'auto' }} />
            <span>ทุกสิ่งที่สร้างขึ้น ล้วนตั้งใจทำเพื่อเธอ ♡</span>
          </div>
          <div>
            <h4>เมนู</h4>
            <Link to="/templates">การ์ดทั้งหมด</Link>
            <a href="/#pricing">ราคา</a>
            <a href="/#how">วิธีใช้งาน</a>
            <Link to="/privacy">นโยบายความเป็นส่วนตัว</Link>
            <Link to="/terms">เงื่อนไขการใช้งาน</Link>
          </div>
          <div>
            <h4>ติดตามเรา</h4>
            <div className="socials">
              {shop?.line && <a href={shop.line} target="_blank" rel="noreferrer" aria-label="LINE"><LIcon name="line" size={30} /></a>}
              {shop?.facebook && <a href={shop.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><LIcon name="facebook" size={30} /></a>}
              {shop?.tiktok && <a href={shop.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok"><LIcon name="tiktok" size={30} /></a>}
              {shop?.email && <a href={`mailto:${shop.email}`} aria-label="อีเมล"><LIcon name="email" size={30} /></a>}
              {!shop?.line && !shop?.facebook && !shop?.tiktok && !shop?.email && <span className="small">เร็ว ๆ นี้ ♡</span>}
            </div>
          </div>
        </div>
        <div className="copy">© ถึงเธอ · Made for You · Animated icons by <a href="https://lordicon.com/" target="_blank" rel="noreferrer">Lordicon.com</a></div>
      </footer>
      <nav className="mobile-nav">
        <NavLink to="/" end><LIcon name="home" size={26} />หน้าแรก</NavLink>
        <NavLink to="/templates"><LIcon name="mailImage" size={26} />การ์ด</NavLink>
        <a href="/#pricing"><LIcon name="coins" size={26} />ราคา</a>
        <NavLink to={user ? '/account' : '/login'}><LIcon name="user" size={26} />{user ? 'ของฉัน' : 'เข้าสู่ระบบ'}</NavLink>
      </nav>
    </>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <>{children}</>
}

export function Loading({ text = 'กำลังโหลด…' }: { text?: string }) {
  return <div className="loading"><div className="stack" style={{ justifyItems: 'center', gap: 6 }}><LIcon name="heart" size={56} trigger="loop" />{text}</div></div>
}

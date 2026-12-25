import { Link, NavLink, Outlet } from 'react-router-dom'
import { Brand, Loading } from '../components/Layout'
import { LIcon, type IconName } from '../components/Icon'
import { useAuth } from '../lib/auth'

const MENU: [string, IconName, string, boolean?][] = [
  ['/admin', 'chart', 'แดชบอร์ด', true],
  ['/admin/orders', 'file', 'คำสั่งซื้อ'],
  ['/admin/templates', 'mailImage', 'การ์ด / เทมเพลต'],
  ['/admin/customers', 'users', 'ลูกค้า'],
  ['/admin/music', 'music', 'เพลง'],
  ['/admin/settings', 'wrench', 'ราคา / หมวดหมู่ / ร้าน'],
]

export default function AdminLayout() {
  const { user, isAdmin, loading } = useAuth()
  if (loading) return <Loading />
  if (!user || !isAdmin) {
    return (
      <div className="container section center stack" style={{ maxWidth: 420, justifyItems: 'center' }}>
        <LIcon name="shield" size={80} trigger="loop" />
        <h2>หน้านี้สำหรับแอดมินเท่านั้น</h2>
        <p className="muted small">{user ? 'บัญชีนี้ยังไม่ได้รับสิทธิ์แอดมิน' : 'กรุณาเข้าสู่ระบบก่อน'}</p>
        <Link className="btn" to={user ? '/' : '/login?next=/admin'}>{user ? 'กลับหน้าแรก' : 'เข้าสู่ระบบ'}</Link>
      </div>
    )
  }
  return (
    <div className="admin">
      <aside className="admin-side">
        <div style={{ marginBottom: 6 }}><Brand /></div>
        <span className="side-label">หลังร้าน</span>
        {MENU.map(([to, ic, label, end]) => (
          <NavLink key={to} to={to} end={end}><LIcon name={ic} size={30} target="a" />{label}</NavLink>
        ))}
        <span className="side-label">หน้าร้าน</span>
        <Link to="/"><LIcon name="external" size={30} target="a" />ไปหน้าร้าน</Link>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  )
}
